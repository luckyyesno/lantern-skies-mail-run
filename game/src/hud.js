// Flight instruments: artificial horizon, speed and altitude tapes, heading
// compass, fuel and hull gauges, mission panel, minimap and the objective
// arrow that keeps the next lantern ring or village in reach.
import { objectiveOf } from './flight.js';
import { bearingTo, angleDelta, RINGS, VILLAGES, terrainHeight } from './world.js';

const INK = '#f4ead8';
const GOLD = '#ffd873';
const PANEL = 'rgba(10,20,36,0.62)';
const EDGE = 'rgba(255,214,130,0.55)';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

export function drawHud(ctx, w, h, s, cam, objectivePos, time) {
  drawCompass(ctx, w, s);
  drawTapes(ctx, w, h, s);
  drawHorizon(ctx, w, h, s);
  drawMissionPanel(ctx, w, s, time);
  drawMinimap(ctx, w, h, s, time);
  drawObjectiveArrow(ctx, w, h, s, objectivePos, time);
  if (s.messageTime > 0 && s.message) {
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(s.message).width + 36;
    panel(ctx, w / 2 - tw / 2, h - 58, tw, 34, 17);
    ctx.fillStyle = INK;
    ctx.fillText(s.message, w / 2, h - 36);
  }
  if (s.warning) {
    const blink = Math.floor(time * 2.6) % 2 === 0;
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(s.warning).width + 40;
    ctx.fillStyle = blink ? 'rgba(160,32,22,0.88)' : 'rgba(120,24,18,0.75)';
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, h * 0.16, tw, 38, 8); ctx.fill();
    ctx.fillStyle = '#fff2e0';
    ctx.fillText(s.warning, w / 2, h * 0.16 + 26);
  }
}

function drawCompass(ctx, w, s) {
  const cw = 340, x = w / 2 - cw / 2, y = 14;
  panel(ctx, x, y, cw, 40);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, cw - 8, 32, 8); ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round((s.heading + d) / 5) * 5) % 360 + 360) % 360;
    const px = w / 2 + angleDelta(heading, s.heading) * 2.3;
    if (heading % 45 === 0) {
      ctx.fillStyle = heading === 0 ? GOLD : INK;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(names[heading], px, y + 26);
    } else if (heading % 15 === 0) {
      ctx.fillStyle = 'rgba(244,234,216,0.75)';
      ctx.fillRect(px - 1, y + 24, 2, 8);
    }
  }
  // Objective bug on the compass ribbon.
  const o = objectiveOf(s);
  const bug = angleDelta(bearingTo(s.x, s.z, o.x, o.z), s.heading);
  if (Math.abs(bug) <= 72) {
    const px = w / 2 + bug * 2.3;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(px, y + 36); ctx.lineTo(px - 6, y + 46); ctx.lineTo(px + 6, y + 46);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(w / 2, y + 2); ctx.lineTo(w / 2 - 7, y - 6); ctx.lineTo(w / 2 + 7, y - 6);
  ctx.closePath(); ctx.fill();
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(`${String(Math.round(s.heading)).padStart(3, '0')}°`, w / 2, y + 62);
}

function tape(ctx, x, y, w, h, value, step, format, title, colour) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8); ctx.clip();
  const midY = y + h / 2;
  const base = Math.round(value / step) * step;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = -6; i <= 6; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const py = midY - (v - value) * (h / (step * 7));
    ctx.fillStyle = 'rgba(244,234,216,0.8)';
    ctx.fillRect(x + 8, py, 12, 1.6);
    ctx.fillText(format(v), x + w / 2 + 8, py + 4);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + w - 2, y + h / 2 - 9);
  ctx.lineTo(x + w + 10, y + h / 2);
  ctx.lineTo(x + w - 2, y + h / 2 + 9);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0d1b2e';
  ctx.fillStyle = INK;
  ctx.fillText(format(Math.round(value)), x + w / 2, y + h + 24);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText(title, x + w / 2, y - 8);
}

function drawTapes(ctx, w, h, s) {
  const knots = s.speed * 1.944;
  const feet = Math.max(0, (s.y - 6) * 3.281);
  tape(ctx, 26, h * 0.3, 84, h * 0.4, knots, 20, (v) => `${v}`, 'AIRSPEED KT', GOLD);
  tape(ctx, w - 110, h * 0.3, 84, h * 0.4, feet, 200, (v) => `${v}`, 'ALTITUDE FT', GOLD);
  // Vertical speed readout under the altimeter.
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = s.vy < -6 ? '#ff9a7a' : INK;
  const fpm = Math.round(s.vy * 196.85 / 10) * 10;
  ctx.fillText(`VS ${fpm >= 0 ? '+' : ''}${fpm} fpm`, w - 68, h * 0.3 + h * 0.4 + 46);
  ctx.fillStyle = INK;
  ctx.fillText(`THR ${Math.round(s.throttle * 100)}%`, 68, h * 0.3 + h * 0.4 + 46);
}

function drawHorizon(ctx, w, h, s) {
  const cx = w / 2, cy = h - 118, r = 62;
  panel(ctx, cx - r - 14, cy - r - 14, (r + 14) * 2, (r + 14) * 2, 16);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll * Math.PI / 180);
  const pitchPx = s.pitch * 1.7;
  ctx.fillStyle = '#4d84b8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(-r * 1.6, pitchPx - 1.4, r * 3.2, 2.8);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const deg of [-20, -10, 10, 20]) {
    const py = pitchPx - deg * 1.7;
    ctx.fillRect(-22, py - 1, 44, 2);
    ctx.fillText(`${Math.abs(deg)}`, 34, py + 3);
    ctx.fillText(`${Math.abs(deg)}`, -34, py + 3);
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx - 12, cy + 8);
  ctx.moveTo(cx + 38, cy); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 12, cy + 8);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  // Roll pointer.
  const a = (-90 - s.roll) * Math.PI / 180;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
  ctx.lineTo(cx + Math.cos(a - 0.09) * (r - 15), cy + Math.sin(a - 0.09) * (r - 15));
  ctx.lineTo(cx + Math.cos(a + 0.09) * (r - 15), cy + Math.sin(a + 0.09) * (r - 15));
  ctx.closePath(); ctx.fill();
}

function gauge(ctx, x, y, w, label, value, colour) {
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.fillText(label, x, y);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y + 5, w, 9, 4); ctx.fill();
  ctx.fillStyle = value < 22 ? '#ff7a5c' : colour;
  ctx.beginPath(); ctx.roundRect(x, y + 5, w * Math.max(0, value) / 100, 9, 4); ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.max(0, Math.round(value))}%`, x + w, y);
}

function drawMissionPanel(ctx, w, s, time) {
  const x = 18, y = 16, pw = 292;
  panel(ctx, x, y, pw, 150);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('LANTERN SKIES · MAIL RUN', x + 14, y + 24);
  const legs = [
    `1 · Lantern rings  ${Math.min(s.ringIndex, RINGS.length)}/${RINGS.length}`,
    `2 · Village parcels  ${s.delivered.length}/${VILLAGES.length}`,
    '3 · Land back home',
  ];
  ctx.font = '600 14px system-ui, sans-serif';
  legs.forEach((text, i) => {
    ctx.fillStyle = i < s.leg ? '#9fd89a' : i === s.leg ? INK : 'rgba(244,234,216,0.5)';
    ctx.fillText(`${i < s.leg ? '✓' : i === s.leg ? '▸' : '·'} ${text}`, x + 14, y + 48 + i * 21);
  });
  gauge(ctx, x + 14, y + 118, 122, 'FUEL', s.fuel, '#e8a33d');
  gauge(ctx, x + 156, y + 118, 122, 'HULL', s.hull, '#7fc46a');
  // Score and clock, top right.
  panel(ctx, w - 196, 16, 178, 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = GOLD;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText('SCORE', w - 34, 38);
  ctx.fillStyle = INK;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(`${s.score}`, w - 34, 66);
  ctx.textAlign = 'left';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,234,216,0.85)';
  const mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, w - 182, 66);
  void time;
}

function drawMinimap(ctx, w, h, s, time) {
  const size = 150, x = w - size - 18, y = h - size - 18;
  panel(ctx, x, y, size, size, 14);
  const cx = x + size / 2, cy = y + size / 2, scale = size / 2 / 4600;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, size - 8, size - 8, 10); ctx.clip();
  ctx.fillStyle = '#2c5f86';
  ctx.fillRect(x, y, size, size);
  // Island blob from sampled terrain.
  for (let gx = -4400; gx <= 4400; gx += 400) {
    for (let gz = -4400; gz <= 4400; gz += 400) {
      const hgt = terrainHeight(gx, gz);
      if (hgt < 1) continue;
      ctx.fillStyle = hgt > 260 ? '#b9b4a4' : hgt > 110 ? '#4e7d52' : '#6da35e';
      ctx.fillRect(cx + gx * scale - 8, cy + gz * scale - 8, 16, 16);
    }
  }
  // Runway strip.
  ctx.fillStyle = '#e8e4d8';
  ctx.fillRect(cx - 2, cy - 450 * scale, 4, 900 * scale);
  if (s.leg === 0) {
    RINGS.forEach((r, i) => {
      if (i < s.ringIndex) return;
      ctx.strokeStyle = i === s.ringIndex ? GOLD : 'rgba(255,216,115,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + r.x * scale, cy + r.z * scale, i === s.ringIndex ? 6 : 4, 0, Math.PI * 2); ctx.stroke();
    });
  }
  for (const v of VILLAGES) {
    ctx.fillStyle = s.delivered.includes(v.name) ? '#9fd89a' : '#ffb35c';
    ctx.beginPath(); ctx.arc(cx + v.x * scale, cy + v.z * scale, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Objective pulse.
  const o = objectiveOf(s);
  const pulse = 7 + Math.sin(time * 4) * 2.4;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx + o.x * scale, cy + o.z * scale, pulse, 0, Math.PI * 2); ctx.stroke();
  // The plane, rotated to heading.
  ctx.save();
  ctx.translate(cx + s.x * scale, cy + s.z * scale);
  ctx.rotate(s.heading * Math.PI / 180);
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('N ↑', x + 10, y + 18);
}

function drawObjectiveArrow(ctx, w, h, s, objectivePos, time) {
  const o = objectiveOf(s);
  const dist = Math.hypot(s.x - o.x, s.z - o.z);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = `${o.label} · ${dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`}`;
  const tw = ctx.measureText(label).width + 34;
  panel(ctx, w / 2 - tw / 2, 86, tw, 30, 15);
  ctx.fillStyle = INK;
  ctx.fillText(label, w / 2, 106);
  // Edge arrow when the objective is off-screen or behind.
  const p = objectivePos;
  const onScreen = p && p.x > 70 && p.x < w - 70 && p.y > 130 && p.y < h - 90;
  if (onScreen) {
    const bob = Math.sin(time * 4) * 4;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 34 + bob);
    ctx.lineTo(p.x - 10, p.y - 52 + bob);
    ctx.lineTo(p.x + 10, p.y - 52 + bob);
    ctx.closePath(); ctx.fill();
    return;
  }
  const rel = angleDelta(bearingTo(s.x, s.z, o.x, o.z), s.heading) * Math.PI / 180;
  const ax = w / 2 + Math.sin(rel) * w * 0.36;
  const ay = h * 0.42 - Math.cos(rel) * h * 0.26;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = 'rgba(10,20,36,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -22); ctx.lineTo(13, 12); ctx.lineTo(0, 5); ctx.lineTo(-13, 12);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
