// Software 3D renderer: golden-hour sky, heightfield island with flat
// shading and fog, runway, villages, lantern rings and drifting clouds.
// Everything is drawn with canvas paths; no images, no network.
import { terrainHeight, DECOR, CLOUDS, RINGS, RING_RADIUS, VILLAGES, RUNWAY } from './world.js';
import { objectiveOf } from './flight.js';

export function makeCamera(s, mode, w, h, time) {
  const rad = s.heading * Math.PI / 180;
  const back = mode === 'cockpit' ? 2 : 34;
  const up = mode === 'cockpit' ? 3.4 : 11;
  const shakeX = s.shake > 0 ? Math.sin(time * 47) * s.shake * 1.4 : 0;
  const shakeY = s.shake > 0 ? Math.cos(time * 53) * s.shake * 1.1 : 0;
  return {
    x: s.x - Math.sin(rad) * back + shakeX,
    y: s.y + up + shakeY,
    z: s.z + Math.cos(rad) * back,
    heading: s.heading,
    pitch: mode === 'cockpit' ? s.pitch : s.pitch * 0.55 - 4,
    roll: mode === 'cockpit' ? s.roll : s.roll * 0.62,
    focal: h * 1.05,
    cx: w / 2,
    cy: h / 2,
  };
}

// World point -> camera space. Returns null behind the camera, unless
// clamp is set (terrain corners), where the depth is floored so near
// ground stretches to the screen edge instead of leaving a hole.
export function project(cam, x, y, z, clamp = false) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const hr = cam.heading * Math.PI / 180;
  const sinH = Math.sin(hr), cosH = Math.cos(hr);
  // Forward is -z rotated by heading; right is +x rotated by heading.
  let fwd = dx * sinH - dz * cosH;
  let right = dx * cosH + dz * sinH;
  let up = dy;
  const pr = cam.pitch * Math.PI / 180;
  const f2 = fwd * Math.cos(pr) + up * Math.sin(pr);
  const u2 = up * Math.cos(pr) - fwd * Math.sin(pr);
  fwd = f2; up = u2;
  if (fwd < 4) {
    if (!clamp) return null;
    fwd = 4;
  }
  const rr = cam.roll * Math.PI / 180;
  const r2 = right * Math.cos(rr) - up * Math.sin(rr);
  const u3 = right * Math.sin(rr) + up * Math.cos(rr);
  return {
    x: cam.cx + (r2 / fwd) * cam.focal,
    y: cam.cy - (u3 / fwd) * cam.focal,
    depth: fwd,
    scale: cam.focal / fwd,
  };
}

export function drawSky(ctx, w, h, cam, time) {
  const horizon = cam.cy + Math.tan(cam.pitch * Math.PI / 180) * cam.focal * 0.9;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#274b7a');
  grad.addColorStop(0.42, '#5d8fc0');
  grad.addColorStop(0.68, '#e8b07d');
  grad.addColorStop(0.82, '#f7c489');
  grad.addColorStop(1, '#3d6e8f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun low in the west, with a soft halo.
  const sun = project(cam, cam.x - 6000, 620, cam.z - 2600);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    halo.addColorStop(0, 'rgba(255,236,190,0.95)');
    halo.addColorStop(0.25, 'rgba(255,205,140,0.55)');
    halo.addColorStop(1, 'rgba(255,205,140,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Distant sea shimmer band under the horizon line.
  ctx.fillStyle = 'rgba(70,130,170,0.35)';
  ctx.fillRect(0, Math.max(horizon, 0), w, h);
  return horizon;
}

function terrainColour(hgt, slope, depth) {
  let r, g, b;
  if (hgt < 1.5) { r = 46; g = 110; b = 150; }            // sea
  else if (hgt < 7) { r = 222; g = 199; b = 143; }        // sand
  else if (hgt < 120) { r = 92; g = 156; b = 84; }        // meadow
  else if (hgt < 305) { r = 64; g = 122; b = 74; }        // pine hills
  else if (hgt < 440) { r = 126; g = 112; b = 92; }       // rock
  else { r = 232; g = 236; b = 240; }                     // snow cap
  const shade = 1 - Math.min(0.42, slope * 0.55);
  const fog = Math.min(0.78, Math.max(0, (depth - 1100) / 4600));
  const fr = 240, fg = 196, fb = 150;
  r = (r * shade) * (1 - fog) + fr * fog;
  g = (g * shade) * (1 - fog) + fg * fog;
  b = (b * shade) * (1 - fog) + fb * fog;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawTerrain(ctx, cam, s) {
  // Sea fills everything below the horizon first, so clipped near quads
  // never leave sky showing through the ground.
  ctx.fillStyle = '#35688f';
  ctx.fillRect(0, cam.cy, cam.cx * 2, cam.cy * 2);
  const step = 105, range = 3300;
  const cx = Math.round(s.x / step) * step;
  const cz = Math.round(s.z / step) * step;
  const quads = [];
  for (let gx = cx - range; gx < cx + range; gx += step) {
    for (let gz = cz - range; gz < cz + range; gz += step) {
      const mx = gx + step / 2, mz = gz + step / 2;
      const dist = Math.hypot(mx - cam.x, mz - cam.z);
      if (dist > 4600) continue;
      // Skip quads centred behind the camera; clamp only their corners.
      if (!project(cam, mx, Math.max(terrainHeight(mx, mz), 0), mz)) continue;
      const corners = [
        [gx, gz], [gx + step, gz], [gx + step, gz + step], [gx, gz + step],
      ].map(([x, z]) => {
        const y = Math.max(terrainHeight(x, z), 0);
        return { x, y, z, p: project(cam, x, y, z, true) };
      });
      if (corners.some((c) => !c.p)) continue;
      const hAvg = corners.reduce((a, c) => a + c.y, 0) / 4;
      const slope = Math.abs(corners[0].y - corners[2].y) / step;
      quads.push({ corners, depth: dist, colour: terrainColour(hAvg, slope, dist) });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    ctx.fillStyle = q.colour;
    ctx.beginPath();
    ctx.moveTo(q.corners[0].p.x, q.corners[0].p.y);
    for (let i = 1; i < 4; i++) ctx.lineTo(q.corners[i].p.x, q.corners[i].p.y);
    ctx.closePath();
    ctx.fill();
  }
}

function poly(ctx, cam, points, fill) {
  const projected = points.map(([x, y, z]) => project(cam, x, y, z));
  if (projected.some((p) => !p)) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(projected[0].x, projected[0].y);
  for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
  ctx.closePath();
  ctx.fill();
}

export function drawRunway(ctx, cam, time) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2, y = 6.4;
  poly(ctx, cam, [[-hw - 16, y - 0.2, -hl - 60], [hw + 16, y - 0.2, -hl - 60], [hw + 16, y - 0.2, hl + 60], [-hw - 16, y - 0.2, hl + 60]], '#8a8f7a');
  poly(ctx, cam, [[-hw, y, -hl], [hw, y, -hl], [hw, y, hl], [-hw, y, hl]], '#3c4148');
  // Threshold stripes and centreline dashes.
  for (let i = -3; i <= 3; i++) {
    poly(ctx, cam, [[i * 6 - 1.6, y + 0.15, -hl + 8], [i * 6 + 1.6, y + 0.15, -hl + 8], [i * 6 + 1.6, y + 0.15, -hl + 52], [i * 6 - 1.6, y + 0.15, -hl + 52]], '#e8e4d8');
    poly(ctx, cam, [[i * 6 - 1.6, y + 0.15, hl - 52], [i * 6 + 1.6, y + 0.15, hl - 52], [i * 6 + 1.6, y + 0.15, hl - 8], [i * 6 - 1.6, y + 0.15, hl - 8]], '#e8e4d8');
  }
  for (let z = -hl + 90; z < hl - 60; z += 90) {
    poly(ctx, cam, [[-1.4, y + 0.15, z], [1.4, y + 0.15, z], [1.4, y + 0.15, z + 42], [-1.4, y + 0.15, z + 42]], '#f2d492');
  }
  // Approach lanterns blink in sequence toward the threshold.
  for (let i = 0; i < 6; i++) {
    const p = project(cam, 0, y + 2, hl + 90 + i * 70);
    if (!p) continue;
    const on = Math.floor(time * 2.4 - i) % 6 === 0;
    ctx.fillStyle = on ? '#ffe9a8' : 'rgba(255,220,150,0.55)';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.2 * p.scale * 0.12), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawDecor(ctx, cam, s, time) {
  const items = [];
  for (const d of DECOR) {
    const dist = Math.hypot(d.x - cam.x, d.z - cam.z);
    if (dist > 3800) continue;
    const p = project(cam, d.x, d.y, d.z);
    if (p) items.push({ d, p, dist });
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const { d, p } of items) {
    const k = p.scale;
    if (d.kind === 'pine') {
      const hgt = d.s * k, wid = d.s * 0.42 * k;
      if (hgt < 2) continue;
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(p.x - wid * 0.08, p.y - hgt * 0.22, wid * 0.16, hgt * 0.22);
      ctx.fillStyle = `hsl(${d.hue},42%,${26 + (d.s % 7)}%)`;
      for (let tier = 0; tier < 3; tier++) {
        const ty = p.y - hgt * (0.18 + tier * 0.27);
        const tw = wid * (1 - tier * 0.26);
        ctx.beginPath();
        ctx.moveTo(p.x - tw / 2, ty);
        ctx.lineTo(p.x + tw / 2, ty);
        ctx.lineTo(p.x, ty - hgt * 0.42);
        ctx.closePath(); ctx.fill();
      }
    } else if (d.kind === 'house') {
      const wdt = d.s * 1.5 * k, hgt = d.s * k;
      if (wdt < 3) continue;
      ctx.fillStyle = `hsl(${d.hue},38%,72%)`;
      ctx.fillRect(p.x - wdt / 2, p.y - hgt * 0.62, wdt, hgt * 0.62);
      ctx.fillStyle = `hsl(${d.hue + 160},45%,34%)`;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt * 0.58, p.y - hgt * 0.62);
      ctx.lineTo(p.x + wdt * 0.58, p.y - hgt * 0.62);
      ctx.lineTo(p.x, p.y - hgt * 1.08);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,130,0.95)';
      ctx.fillRect(p.x - wdt * 0.22, p.y - hgt * 0.42, Math.max(1.5, wdt * 0.16), Math.max(1.5, hgt * 0.2));
      ctx.fillRect(p.x + wdt * 0.1, p.y - hgt * 0.42, Math.max(1.5, wdt * 0.16), Math.max(1.5, hgt * 0.2));
    } else if (d.kind === 'rock') {
      const wdt = d.s * k;
      if (wdt < 2) continue;
      ctx.fillStyle = '#7d7a72';
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2, p.y);
      ctx.lineTo(p.x - wdt * 0.18, p.y - wdt * 0.62);
      ctx.lineTo(p.x + wdt * 0.3, p.y - wdt * 0.44);
      ctx.lineTo(p.x + wdt / 2, p.y);
      ctx.closePath(); ctx.fill();
    } else if (d.kind === 'lantern') {
      const glow = 0.75 + 0.25 * Math.sin(time * 3 + d.z * 0.05);
      ctx.fillStyle = `rgba(255,205,110,${glow})`;
      ctx.beginPath(); ctx.arc(p.x, p.y - 4 * k, Math.max(1.4, 2.6 * k * 0.14), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4a4238';
      ctx.lineWidth = Math.max(1, k * 0.05);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 4 * k); ctx.stroke();
    } else if (d.kind === 'tower') {
      const wdt = 13 * k, hgt = d.s * k;
      ctx.fillStyle = '#d8d2c4';
      ctx.fillRect(p.x - wdt / 2, p.y - hgt, wdt, hgt);
      ctx.fillStyle = '#2c4a66';
      ctx.fillRect(p.x - wdt * 0.72, p.y - hgt - 7 * k, wdt * 1.44, 8 * k);
      ctx.fillStyle = 'rgba(255,220,150,0.95)';
      ctx.fillRect(p.x - wdt * 0.55, p.y - hgt - 5.4 * k, wdt * 1.1, 4.6 * k);
      ctx.fillStyle = '#b8452e';
      ctx.beginPath();
      ctx.moveTo(p.x - wdt * 0.8, p.y - hgt - 7 * k);
      ctx.lineTo(p.x + wdt * 0.8, p.y - hgt - 7 * k);
      ctx.lineTo(p.x, p.y - hgt - 14 * k);
      ctx.closePath(); ctx.fill();
    } else if (d.kind === 'hangar') {
      const wdt = d.s * k, hgt = d.s * 0.42 * k;
      ctx.fillStyle = `hsl(${d.hue},34%,46%)`;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2, p.y);
      ctx.quadraticCurveTo(p.x, p.y - hgt * 1.7, p.x + wdt / 2, p.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(20,26,34,0.75)';
      ctx.fillRect(p.x - wdt * 0.3, p.y - hgt * 0.72, wdt * 0.6, hgt * 0.72);
    }
  }
}

export function drawRingsAndTargets(ctx, cam, s, time) {
  if (s.leg === 0) {
    RINGS.forEach((r, i) => {
      if (i < s.ringIndex) return;
      const active = i === s.ringIndex;
      const p = project(cam, r.x, r.y, r.z);
      if (!p) return;
      const radius = RING_RADIUS * p.scale;
      if (radius < 3) return;
      const pulse = active ? 1 + Math.sin(time * 4) * 0.045 : 1;
      ctx.strokeStyle = active ? 'rgba(255,196,64,0.95)' : 'rgba(255,220,160,0.4)';
      ctx.lineWidth = Math.max(2, radius * 0.07);
      ctx.beginPath(); ctx.arc(p.x, p.y, radius * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = active ? 'rgba(255,240,200,0.9)' : 'rgba(255,240,200,0.3)';
      ctx.lineWidth = Math.max(1, radius * 0.025);
      ctx.beginPath(); ctx.arc(p.x, p.y, radius * pulse * 0.88, 0, Math.PI * 2); ctx.stroke();
      // Lanterns strung around the hoop.
      for (let j = 0; j < 10; j++) {
        const a = (j / 10) * Math.PI * 2 + time * (active ? 0.7 : 0.15);
        const lx = p.x + Math.cos(a) * radius * pulse;
        const ly = p.y + Math.sin(a) * radius * pulse;
        ctx.fillStyle = active ? '#ffd873' : 'rgba(255,216,115,0.55)';
        ctx.beginPath(); ctx.arc(lx, ly, Math.max(1.6, radius * 0.045), 0, Math.PI * 2); ctx.fill();
      }
      if (active) label(ctx, p.x, p.y - radius - 14, `RING ${i + 1}`, '#ffd873');
    });
  }
  if (s.leg === 1) {
    for (const v of VILLAGES) {
      if (s.delivered.includes(v.name)) continue;
      const gy = terrainHeight(v.x, v.z);
      const p = project(cam, v.x, gy + 3, v.z);
      if (!p) continue;
      const radius = 150 * p.scale;
      ctx.strokeStyle = 'rgba(255,196,64,0.9)';
      ctx.lineWidth = Math.max(2, radius * 0.03);
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, radius, radius * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const top = project(cam, v.x, gy + 190, v.z);
      if (top) {
        ctx.strokeStyle = 'rgba(255,214,130,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
        label(ctx, top.x, top.y - 8, v.name.toUpperCase(), '#ffd873');
      }
    }
  }
  // Falling parcels with little striped parachutes.
  for (const c of s.crates) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p) continue;
    const k = p.scale;
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(p.x - 2.2 * k, p.y - 1.6 * k, 4.4 * k, 3.2 * k);
    if (c.chute && !c.landed) {
      ctx.fillStyle = '#e4573d';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 6 * k, 6.5 * k, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4ead8';
      ctx.beginPath();
      ctx.arc(p.x, p.y - 6 * k, 3.4 * k, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,36,30,0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x - 6 * k, p.y - 6 * k); ctx.lineTo(p.x, p.y - 1.6 * k);
      ctx.moveTo(p.x + 6 * k, p.y - 6 * k); ctx.lineTo(p.x, p.y - 1.6 * k);
      ctx.stroke();
    }
  }
}

export function drawClouds(ctx, cam, time) {
  const drift = (time * 9) % 9000;
  const clouds = [];
  for (const c of CLOUDS) {
    let x = c.x + drift;
    if (x > 4500) x -= 9000;
    const dist = Math.hypot(x - cam.x, c.z - cam.z);
    if (dist > 5200) continue;
    const p = project(cam, x, c.y, c.z);
    if (p) clouds.push({ c, p, dist });
  }
  clouds.sort((a, b) => b.dist - a.dist);
  for (const { c, p } of clouds) {
    const wdt = c.s * p.scale;
    if (wdt < 8) continue;
    ctx.fillStyle = 'rgba(255,244,228,0.78)';
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * wdt * 0.24;
      const oy = Math.sin(i * 2.1 + c.puff * 5) * wdt * 0.045;
      const r = wdt * (0.2 + 0.07 * Math.cos(i * 1.7)) * c.puff;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(233,180,140,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + wdt * 0.07, wdt * 0.52, wdt * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function label(ctx, x, y, text, colour) {
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,18,30,0.55)';
  const wdt = ctx.measureText(text).width + 14;
  ctx.beginPath(); ctx.roundRect(x - wdt / 2, y - 11, wdt, 20, 6); ctx.fill();
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y + 3);
}

export function objectiveScreenPos(cam, s) {
  const o = objectiveOf(s);
  return { ...o, p: project(cam, o.x, o.y, o.z) };
}
