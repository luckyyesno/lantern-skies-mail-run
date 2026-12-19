// The mail plane herself: a cream-and-crimson high-wing monoplane drawn as
// layered vector shapes in chase view, plus the cockpit frame and gunsight
// furniture for the first-person camera. Banking, pitch and the spinning
// propeller all follow the flight state.

export function drawPlane(ctx, w, h, s, time, yFrac = 0.56) {
  const cx = w / 2;
  const cy = h * yFrac + Math.sin(time * 2.1) * 2;
  const size = Math.min(w, h) * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll * Math.PI / 180 * 0.85);
  const pitchSquash = 1 - Math.abs(s.pitch) / 160;
  ctx.scale(1, pitchSquash);

  // Soft shadow of the wings on the airframe glow.
  ctx.fillStyle = 'rgba(20,30,50,0.18)';
  ctx.beginPath(); ctx.ellipse(0, size * 0.16, size * 0.62, size * 0.1, 0, 0, Math.PI * 2); ctx.fill();

  // Tailplane and fin, behind the fuselage.
  wing(ctx, size, 0.34, 0.085, size * 0.13, '#b8452e', '#8f3120');
  ctx.fillStyle = '#b8452e';
  ctx.beginPath();
  ctx.moveTo(-size * 0.035, size * 0.1);
  ctx.lineTo(size * 0.035, size * 0.1);
  ctx.lineTo(size * 0.02, -size * 0.16);
  ctx.quadraticCurveTo(0, -size * 0.2, -size * 0.02, -size * 0.16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4ead8';
  ctx.beginPath(); ctx.arc(0, -size * 0.1, size * 0.026, 0, Math.PI * 2); ctx.fill();

  // Main wing: long, slightly tapered, crimson tips.
  wing(ctx, size, 1.0, 0.13, -size * 0.045, '#e8dcc2', '#c9b992');
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#b8452e';
    ctx.beginPath();
    ctx.moveTo(side * size * 0.4, -size * 0.045 - size * 0.055);
    ctx.lineTo(side * size * 0.5, -size * 0.045 - size * 0.04);
    ctx.lineTo(side * size * 0.5, -size * 0.045 + size * 0.045);
    ctx.lineTo(side * size * 0.4, -size * 0.045 + size * 0.06);
    ctx.closePath(); ctx.fill();
    // Navigation lanterns: red port, green starboard, gently pulsing.
    const pulse = 0.7 + 0.3 * Math.sin(time * 5 + (side > 0 ? 2 : 0));
    ctx.fillStyle = side < 0 ? `rgba(255,80,70,${pulse})` : `rgba(90,255,150,${pulse})`;
    ctx.beginPath(); ctx.arc(side * size * 0.5, -size * 0.045, size * 0.016, 0, Math.PI * 2); ctx.fill();
    // Wing struts down to the fuselage.
    ctx.strokeStyle = 'rgba(90,70,50,0.85)';
    ctx.lineWidth = Math.max(1.5, size * 0.008);
    ctx.beginPath();
    ctx.moveTo(side * size * 0.26, size * 0.015);
    ctx.lineTo(side * size * 0.055, size * 0.13);
    ctx.stroke();
  }

  // Fuselage: rounded cream body tapering to the tail.
  const body = ctx.createLinearGradient(-size * 0.09, 0, size * 0.09, 0);
  body.addColorStop(0, '#c9b992');
  body.addColorStop(0.5, '#f7efdb');
  body.addColorStop(1, '#bfae8c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.21);
  ctx.quadraticCurveTo(size * 0.085, -size * 0.18, size * 0.075, -size * 0.02);
  ctx.quadraticCurveTo(size * 0.06, size * 0.12, size * 0.028, size * 0.2);
  ctx.lineTo(-size * 0.028, size * 0.2);
  ctx.quadraticCurveTo(-size * 0.06, size * 0.12, -size * 0.075, -size * 0.02);
  ctx.quadraticCurveTo(-size * 0.085, -size * 0.18, 0, -size * 0.21);
  ctx.closePath(); ctx.fill();
  // Crimson cheatline along the body.
  ctx.strokeStyle = '#b8452e';
  ctx.lineWidth = size * 0.018;
  ctx.beginPath();
  ctx.moveTo(-size * 0.072, size * 0.02);
  ctx.quadraticCurveTo(0, size * 0.045, size * 0.072, size * 0.02);
  ctx.stroke();

  // Glass canopy with the pilot's scarf visible inside.
  const glass = ctx.createLinearGradient(0, -size * 0.16, 0, -size * 0.02);
  glass.addColorStop(0, 'rgba(190,225,245,0.95)');
  glass.addColorStop(1, 'rgba(70,120,160,0.9)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.085, size * 0.052, size * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b07d';
  ctx.beginPath(); ctx.arc(0, -size * 0.085, size * 0.024, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.arc(0, -size * 0.098, size * 0.025, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = '#e4573d';
  ctx.lineWidth = size * 0.014;
  ctx.beginPath();
  ctx.moveTo(size * 0.02, -size * 0.06);
  ctx.quadraticCurveTo(size * 0.09, -size * 0.03 + Math.sin(time * 9) * size * 0.012, size * 0.13, -size * 0.005);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.moveTo(-size * 0.032, -size * 0.14);
  ctx.quadraticCurveTo(-size * 0.045, -size * 0.08, -size * 0.03, -size * 0.035);
  ctx.stroke();

  // Fixed landing gear with spatted wheels.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#5a4a38';
    ctx.lineWidth = size * 0.014;
    ctx.beginPath();
    ctx.moveTo(side * size * 0.04, size * 0.1);
    ctx.lineTo(side * size * 0.11, size * 0.21);
    ctx.stroke();
    ctx.fillStyle = '#2e2a26';
    ctx.beginPath(); ctx.ellipse(side * size * 0.115, size * 0.225, size * 0.026, size * 0.04, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8dcc2';
    ctx.beginPath(); ctx.arc(side * size * 0.115, size * 0.225, size * 0.012, 0, Math.PI * 2); ctx.fill();
  }

  // Propeller disc at the nose, blurred by speed.
  const propY = -size * 0.215;
  const blur = 0.1 + s.throttle * 0.16;
  ctx.fillStyle = `rgba(60,50,40,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, propY, size * 0.17, size * 0.045, 0, 0, Math.PI * 2); ctx.fill();
  const bladeAngle = time * (6 + s.throttle * 46);
  ctx.strokeStyle = 'rgba(70,52,34,0.9)';
  ctx.lineWidth = size * 0.02;
  ctx.lineCap = 'round';
  for (const flip of [0, Math.PI]) {
    const a = bladeAngle + flip;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * size * 0.02, propY + Math.sin(a) * size * 0.012);
    ctx.lineTo(Math.cos(a) * size * 0.165, propY + Math.sin(a) * size * 0.04);
    ctx.stroke();
  }
  ctx.fillStyle = '#b8452e';
  ctx.beginPath(); ctx.arc(0, propY, size * 0.026, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function wing(ctx, size, span, chord, y, top, under) {
  const half = size * span / 2;
  const c = size * chord;
  ctx.fillStyle = under;
  ctx.beginPath();
  ctx.moveTo(-half, y - c * 0.28);
  ctx.lineTo(half, y - c * 0.28);
  ctx.lineTo(half * 0.96, y + c * 0.52);
  ctx.lineTo(-half * 0.96, y + c * 0.52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(-half, y - c * 0.42);
  ctx.lineTo(half, y - c * 0.42);
  ctx.lineTo(half * 0.97, y + c * 0.3);
  ctx.lineTo(-half * 0.97, y + c * 0.3);
  ctx.closePath(); ctx.fill();
}

export function drawCockpitFrame(ctx, w, h, s, time) {
  // Nose cowling and windscreen pillars.
  ctx.fillStyle = '#8f3120';
  ctx.beginPath();
  ctx.moveTo(w * 0.32, h);
  ctx.quadraticCurveTo(w * 0.5, h * 0.8, w * 0.68, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(w * 0.44, h);
  ctx.quadraticCurveTo(w * 0.5, h * 0.85, w * 0.56, h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(38,34,30,0.92)';
  ctx.lineWidth = Math.max(8, w * 0.014);
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h);
  ctx.quadraticCurveTo(w * 0.14, h * 0.4, w * 0.3, 0);
  ctx.moveTo(w * 0.94, h);
  ctx.quadraticCurveTo(w * 0.86, h * 0.4, w * 0.7, 0);
  ctx.stroke();
  // Propeller arc across the windscreen.
  const a = time * (6 + s.throttle * 46);
  ctx.strokeStyle = `rgba(50,40,30,${0.16 + s.throttle * 0.2})`;
  ctx.lineWidth = Math.max(5, w * 0.008);
  ctx.beginPath();
  ctx.moveTo(w / 2 + Math.cos(a) * w * 0.2, h * 0.62 + Math.sin(a) * h * 0.2);
  ctx.lineTo(w / 2 - Math.cos(a) * w * 0.2, h * 0.62 - Math.sin(a) * h * 0.2);
  ctx.stroke();
  // Centre sight ring.
  ctx.strokeStyle = 'rgba(255,214,130,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.47, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 30, h * 0.47); ctx.lineTo(w / 2 - 10, h * 0.47);
  ctx.moveTo(w / 2 + 10, h * 0.47); ctx.lineTo(w / 2 + 30, h * 0.47);
  ctx.stroke();
}
