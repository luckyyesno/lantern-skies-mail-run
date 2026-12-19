// Flight model and sortie rules: throttle, pitch, banked turns, stall,
// fuel, hull, parcel drops and the landing judgement.
import { terrainHeight, onRunway, RINGS, RING_RADIUS, VILLAGES, angleDelta } from './world.js';

export const STALL_SPEED = 26; // m/s, about 50 knots

export function newSortie() {
  return {
    // Aircraft state. Starts on the runway, engine idling, facing north.
    x: 0, y: 9, z: 380, heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vy: 0, airborne: false,
    fuel: 100, hull: 100, score: 0, time: 0,
    leg: 0, // 0 rings, 1 parcels, 2 return and land
    ringIndex: 0, parcelsLeft: VILLAGES.length, delivered: [],
    crates: [], message: 'Throttle up with W, rotate at 55 knots.',
    messageTime: 6, warning: '', shake: 0, over: null,
    wind: 0, gustPhase: 0, landed: false, bestRingCombo: 0, combo: 0,
  };
}

export function objectiveOf(s) {
  if (s.leg === 0) {
    const r = RINGS[s.ringIndex];
    return { x: r.x, y: r.y, z: r.z, label: `Lantern ring ${s.ringIndex + 1} of ${RINGS.length}` };
  }
  if (s.leg === 1) {
    const v = VILLAGES.find((village) => !s.delivered.includes(village.name));
    return { x: v.x, y: terrainHeight(v.x, v.z) + 40, z: v.z, label: `Drop a parcel over ${v.name}` };
  }
  return { x: 0, y: 40, z: 0, label: 'Land on the runway, heading north' };
}

function say(s, text, seconds = 4) {
  s.message = text;
  s.messageTime = seconds;
}

// input: { pitch: -1..1 (pull positive), roll: -1..1, throttleDelta, drop }
export function stepFlight(s, input, dt, events) {
  if (s.over) return;
  s.time += dt;
  s.messageTime = Math.max(0, s.messageTime - dt);
  s.shake = Math.max(0, s.shake - dt * 2.2);
  s.gustPhase += dt;

  // The storm leg pushes the plane sideways in slow gusts.
  s.wind = s.leg === 2 ? Math.sin(s.gustPhase * 0.55) * 7 + Math.sin(s.gustPhase * 1.7) * 3 : Math.sin(s.gustPhase * 0.4) * 1.6;

  s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const thrust = s.throttle * 16.5;
  const drag = 0.0038 * s.speed * s.speed + (s.airborne ? 0 : 1.2);
  const gravityAlongPath = s.airborne ? Math.sin(s.pitch * Math.PI / 180) * 9.8 : 0;
  s.speed = Math.max(0, s.speed + (thrust - drag - gravityAlongPath) * dt);
  s.fuel = Math.max(0, s.fuel - dt * (0.25 + s.throttle * 1.05));
  if (s.fuel <= 0 && s.airborne) s.warning = 'FUEL EMPTY — glide her home';
  else if (s.airborne && s.speed < STALL_SPEED) s.warning = 'STALL — nose down, add power';
  else if (s.fuel < 18) s.warning = 'LOW FUEL';
  else s.warning = '';
  if (s.fuel <= 0) s.throttle = Math.max(0, s.throttle - dt * 0.4);

  // Controls bite harder with airspeed; on the ground only the rudder works.
  const authority = clamp(s.speed / 45, 0, 1);
  const targetRoll = input.roll * 52 * authority;
  s.roll += (targetRoll - s.roll) * Math.min(1, dt * 3.2);
  if (s.airborne) {
    s.pitch = clamp(s.pitch + input.pitch * 34 * authority * dt, -38, 34);
    if (Math.abs(input.pitch) < 0.05) s.pitch += (0 - s.pitch) * dt * 0.35;
    // Banked turn: heading rate grows with tan(roll) and falls with speed.
    s.heading = (s.heading + Math.tan(s.roll * Math.PI / 180) * 9.8 / Math.max(24, s.speed) * 57.3 * dt + 360) % 360;
    if (s.speed < STALL_SPEED) s.pitch = Math.max(-30, s.pitch - dt * 26);
  } else {
    s.pitch = 0;
    s.heading = (s.heading + input.roll * clamp(s.speed, 0, 30) * 0.55 * dt + 360) % 360;
    if (s.speed > 29 && input.pitch > 0.25) {
      s.airborne = true;
      s.pitch = 9;
      say(s, 'Airborne. Follow the gold arrow to the first ring.');
      events.push('takeoff');
    }
  }

  const rad = s.heading * Math.PI / 180;
  const pitchRad = s.pitch * Math.PI / 180;
  const groundSpeed = s.speed * Math.cos(pitchRad);
  s.x += Math.sin(rad) * groundSpeed * dt + s.wind * dt * 0.35;
  s.z += -Math.cos(rad) * groundSpeed * dt;
  // Slow flight sinks: below about 82 knots the wing stops paying for
  // level flight, which is what makes a throttled-back approach descend.
  const sink = Math.max(0, 42 - s.speed) * 0.14;
  s.vy = s.airborne ? Math.sin(pitchRad) * s.speed - sink - (s.speed < STALL_SPEED ? (STALL_SPEED - s.speed) * 0.55 : 0) : 0;
  s.y += s.vy * dt;

  // Keep the sortie over the island chart.
  const distHome = Math.hypot(s.x, s.z);
  if (distHome > 5600) {
    s.x *= 5600 / distHome;
    s.z *= 5600 / distHome;
    say(s, 'Edge of the chart — turn back toward the lanterns.', 2.5);
  }

  stepCrates(s, dt, events);
  if (input.drop) dropParcel(s, events);
  checkRing(s, events);
  checkGround(s, dt, events);
}

function dropParcel(s, events) {
  if (s.leg !== 1 || !s.airborne || s.parcelsLeft <= 0) return;
  const rad = s.heading * Math.PI / 180;
  s.parcelsLeft -= 1;
  s.crates.push({
    x: s.x, y: s.y - 3, z: s.z,
    vx: Math.sin(rad) * s.speed, vz: -Math.cos(rad) * s.speed, vy: 0,
    chute: false, landed: false,
  });
  say(s, `Parcel away! ${s.parcelsLeft} still in the hold.`);
  events.push('drop');
}

function stepCrates(s, dt, events) {
  for (const c of s.crates) {
    if (c.landed) continue;
    c.vy -= (c.chute ? 3.4 : 9.8) * dt;
    if (c.chute) c.vy = Math.max(c.vy, -11);
    if (!c.chute && c.vy < -16) c.chute = true;
    c.vx *= 1 - dt * (c.chute ? 0.9 : 0.08);
    c.vz *= 1 - dt * (c.chute ? 0.9 : 0.08);
    c.x += c.vx * dt + s.wind * dt * (c.chute ? 0.8 : 0.1);
    c.z += c.vz * dt;
    c.y += c.vy * dt;
    const ground = Math.max(terrainHeight(c.x, c.z), 0);
    if (c.y <= ground + 2) {
      c.y = ground + 2;
      c.landed = true;
      judgeDelivery(s, c, events);
    }
  }
}

function judgeDelivery(s, crate, events) {
  let best = null;
  for (const v of VILLAGES) {
    if (s.delivered.includes(v.name)) continue;
    const d = Math.hypot(crate.x - v.x, crate.z - v.z);
    if (!best || d < best.d) best = { v, d };
  }
  if (best && best.d <= 190) {
    s.delivered.push(best.v.name);
    const points = Math.round(420 - best.d);
    s.score += points;
    say(s, `${best.v.name} got its mail! +${points}`, 5);
    events.push('delivered');
    if (s.delivered.length === VILLAGES.length) {
      s.leg = 2;
      say(s, 'All mail delivered. Storm rising — bring her home and land.', 6);
      events.push('leg');
    }
  } else {
    say(s, 'That parcel missed the village lights. Circle back and try again.', 5);
    s.parcelsLeft += 1; // the post office always packs a spare
    events.push('missed');
  }
}

function checkRing(s, events) {
  if (s.leg !== 0 || !s.airborne) return;
  const r = RINGS[s.ringIndex];
  const d = Math.hypot(s.x - r.x, s.y - r.y, s.z - r.z);
  if (d < RING_RADIUS) {
    s.combo += 1;
    s.bestRingCombo = Math.max(s.bestRingCombo, s.combo);
    const points = 150 + s.combo * 25;
    s.score += points;
    s.ringIndex += 1;
    events.push('ring');
    if (s.ringIndex >= RINGS.length) {
      s.leg = 1;
      s.combo = 0;
      say(s, 'Every lantern lit. Now drop parcels over the three villages — SPACE or click.', 6);
      events.push('leg');
    } else {
      say(s, `Ring ${s.ringIndex} lit! +${points}`, 2.6);
    }
  }
}

function checkGround(s, dt, events) {
  const ground = Math.max(terrainHeight(s.x, s.z), 0);
  if (!s.airborne) {
    s.y = Math.max(s.y, ground + 3);
    return;
  }
  if (s.y > ground + 3) return;
  s.y = ground + 3;
  const gentle = s.vy > -6.5;
  const aligned = Math.abs(angleDelta(s.heading, 0)) < 26 || Math.abs(angleDelta(s.heading, 180)) < 26;
  if (onRunway(s.x, s.z) && gentle && Math.abs(s.roll) < 18) {
    s.airborne = false;
    s.pitch = 0;
    s.roll = 0;
    if (s.leg === 2) {
      s.landed = true;
      if (s.speed < 4) finishSortie(s, true, events);
      else say(s, 'Touchdown! Brake with S and roll to a stop.', 5);
    } else {
      say(s, 'Back on the strip. Throttle up and finish the route.', 4);
    }
    events.push('touchdown');
    return;
  }
  if (gentle && ground > 2 && Math.abs(s.roll) < 22 && s.speed < 44) {
    // A rough field landing: bent gear, lost time, but she can climb out.
    s.hull -= 16;
    s.shake = 1;
    s.speed *= 0.55;
    s.y = ground + 14;
    s.pitch = 8;
    say(s, `Rough landing in the fields — hull ${Math.max(0, Math.round(s.hull))}%.`, 4);
    events.push('bump');
  } else {
    s.hull -= 55;
    s.shake = 1.6;
    s.speed *= 0.4;
    s.y = ground + 26;
    s.pitch = 10;
    s.roll *= 0.4;
    say(s, ground <= 2 ? 'You ditched in the bay and were fished out, mail soggy.' : 'Hard impact! The little plane groans but flies on.', 5);
    events.push('crash');
  }
  if (s.hull <= 0) finishSortie(s, false, events);
}

export function brake(s, dt) {
  if (!s.airborne && s.speed > 0) s.speed = Math.max(0, s.speed - dt * 16);
}

export function finishSortie(s, won, events) {
  if (s.over) return;
  if (won) {
    const fuelBonus = Math.round(s.fuel * 4);
    const hullBonus = Math.round(s.hull * 3);
    const timeBonus = Math.max(0, Math.round(900 - s.time * 1.6));
    s.score += fuelBonus + hullBonus + timeBonus;
    s.breakdown = { fuelBonus, hullBonus, timeBonus };
  }
  s.over = won ? 'won' : 'lost';
  events.push(won ? 'win' : 'lose');
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
