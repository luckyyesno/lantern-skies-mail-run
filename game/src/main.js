// Lantern Skies: Mail Run — a golden-hour flight game. Thread eight lantern
// rings over the ridge, drop parcels to three villages, then land home
// through the rising storm before the fuel runs dry.
import { newSortie, stepFlight, brake, finishSortie, objectiveOf } from './flight.js';
import { makeCamera, drawSky, drawTerrain, drawRunway, drawDecor, drawRingsAndTargets, drawClouds, objectiveScreenPos } from './render.js';
import { drawPlane, drawCockpitFrame } from './aircraft.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import { startAudio, updateAudio, playEvent, toggleMute } from './audio.js';
import { terrainHeight } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let W = 0, H = 0, dpr = 1;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let screen = 'title'; // title | flying | paused | over
let cameraMode = 'chase';
let muted = false;
let sortie = newSortie();
let titlePlane = backdropPlane();
let buttons = [];
const shotMode = new URLSearchParams(location.search).get('shot');

function backdropPlane() {
  const s = newSortie();
  s.x = -900; s.y = 330; s.z = 500; s.heading = 118; s.speed = 52;
  s.throttle = 0.72; s.airborne = true; s.roll = 14; s.pitch = 2;
  return s;
}

function startSortie() {
  sortie = newSortie();
  screen = 'flying';
  startAudio();
  announce('Sortie started. Throttle up with W and rotate at 55 knots.');
}

function announce(text) {
  status.textContent = text;
}

const input = makeInput(canvas, {
  onCamera() {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    announce(cameraMode === 'cockpit' ? 'Cockpit camera' : 'Chase camera');
  },
  onPause() {
    if (screen === 'flying') screen = 'paused';
    else if (screen === 'paused') screen = 'flying';
  },
  onMute() {
    muted = toggleMute();
    announce(muted ? 'Sound muted' : 'Sound on');
  },
  onRestart() {
    if (screen === 'flying' || screen === 'paused' || screen === 'over') startSortie();
  },
  onStart() {
    if (screen === 'title' || screen === 'over') startSortie();
    else if (screen === 'paused') screen = 'flying';
  },
  onMission() {},
  onWheel(delta) {
    if (screen === 'flying') sortie.throttle = Math.min(1, Math.max(0, sortie.throttle + delta));
  },
  onPointer(x, y) {
    startAudio();
    for (const b of buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        b.action();
        return;
      }
    }
    if (screen === 'flying' && sortie.leg === 1) input.queueDrop();
  },
});

function drawScene(s, time, withHud, planeYFrac) {
  const cam = makeCamera(s, cameraMode, W, H, time);
  drawSky(ctx, W, H, cam, time);
  drawTerrain(ctx, cam, s);
  drawRunway(ctx, cam, time);
  drawDecor(ctx, cam, s, time);
  drawRingsAndTargets(ctx, cam, s, time);
  drawClouds(ctx, cam, time);
  if (cameraMode === 'chase') drawPlane(ctx, W, H, s, time, planeYFrac);
  else drawCockpitFrame(ctx, W, H, s, time);
  if (withHud) {
    const objective = objectiveScreenPos(cam, s);
    drawHud(ctx, W, H, s, cam, objective.p, time);
  }
}

function button(x, y, w, h, label, action, primary = false) {
  buttons.push({ x, y, w, h, action });
  ctx.fillStyle = primary ? '#b8452e' : 'rgba(10,20,36,0.72)';
  ctx.strokeStyle = 'rgba(255,214,130,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
}

function drawTitle(time) {
  // The island drifts past behind the title, plane banking gently.
  titlePlane.heading = (titlePlane.heading + 4.2 * 0.016) % 360;
  const rad = titlePlane.heading * Math.PI / 180;
  titlePlane.x += Math.sin(rad) * 30 * 0.016;
  titlePlane.z += -Math.cos(rad) * 30 * 0.016;
  titlePlane.y = 330 + Math.sin(time * 0.4) * 26;
  titlePlane.roll = 15 + Math.sin(time * 0.5) * 6;
  titlePlane.ringIndex = 2;
  drawScene(titlePlane, time, false, 0.82);

  const panelW = Math.min(680, W - 48);
  const x = W / 2 - panelW / 2;
  const y = H * 0.09;
  ctx.fillStyle = 'rgba(8,17,31,0.66)';
  ctx.strokeStyle = 'rgba(255,214,130,0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, panelW, 392, 20); ctx.fill(); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd873';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('✦  THE EVENING POST FLIES AT GOLDEN HOUR  ✦', W / 2, y + 40);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 58px Georgia, serif';
  ctx.fillText('Lantern Skies', W / 2, y + 102);
  ctx.fillStyle = '#ffb35c';
  ctx.font = 'italic 700 27px Georgia, serif';
  ctx.fillText('— Mail Run —', W / 2, y + 140);
  ctx.fillStyle = 'rgba(244,234,216,0.92)';
  ctx.font = '500 16.5px system-ui, sans-serif';
  const lines = [
    'Thread 8 lantern rings over the ridge, drop parcels to',
    'Emberwick, Tidehollow and Pinefall, then land home',
    'through the storm — before the fuel gauge empties.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 178 + i * 24));

  buttons = [];
  button(W / 2 - 150, y + 262, 300, 54, '✈  FLY THE MAIL RUN', startSortie, true);
  ctx.fillStyle = 'rgba(244,234,216,0.85)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('W/S throttle · ←/→ or A/D roll · ↓ pull up, ↑ push down · hold mouse to steer', W / 2, y + 348);
  ctx.fillText('SPACE / click drop parcel · C camera · P pause · M mute · R restart', W / 2, y + 372);
}

function drawPaused() {
  drawScene(sortie, performance.now() / 1000, true);
  ctx.fillStyle = 'rgba(6,12,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 46px Georgia, serif';
  ctx.fillText('Paused', W / 2, H * 0.42);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244,234,216,0.9)';
  ctx.fillText('Press P or Enter to keep flying · R to restart the sortie', W / 2, H * 0.42 + 40);
  buttons = [];
  button(W / 2 - 110, H * 0.42 + 66, 220, 48, 'Resume', () => { screen = 'flying'; }, true);
}

function drawOver(time) {
  drawScene(sortie, time, false);
  const won = sortie.over === 'won';
  ctx.fillStyle = won ? 'rgba(20,40,24,0.45)' : 'rgba(40,14,10,0.5)';
  ctx.fillRect(0, 0, W, H);
  const panelW = Math.min(560, W - 48);
  const x = W / 2 - panelW / 2, y = H * 0.16;
  ctx.fillStyle = 'rgba(8,17,31,0.78)';
  ctx.strokeStyle = 'rgba(255,214,130,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, panelW, won ? 430 : 360, 20); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd873' : '#ff9a7a';
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText(won ? 'Mail Delivered!' : 'The Post Is Late', W / 2, y + 66);
  ctx.fillStyle = 'rgba(244,234,216,0.94)';
  ctx.font = '500 16.5px system-ui, sans-serif';
  const story = won
    ? ['Every lantern lit, every village fed with letters,', 'and the little plane home before dark. The tower', 'keeper hangs your scarf on the wall of honour.']
    : ['The little plane will fly again after repairs.', 'The villages light their lanterns and wait', 'for tomorrow evening\'s post.'];
  story.forEach((line, i) => ctx.fillText(line, W / 2, y + 102 + i * 24));
  const mins = Math.floor(sortie.time / 60), secs = Math.floor(sortie.time % 60);
  const rows = [
    ['Rings lit', `${Math.min(sortie.ringIndex, 8)} / 8`],
    ['Parcels delivered', `${sortie.delivered.length} / 3`],
    ['Flight time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Fuel remaining', `${Math.round(sortie.fuel)}%`],
    ['Hull remaining', `${Math.max(0, Math.round(sortie.hull))}%`],
  ];
  if (won && sortie.breakdown) {
    rows.push(['Fuel bonus', `+${sortie.breakdown.fuelBonus}`]);
    rows.push(['Hull bonus', `+${sortie.breakdown.hullBonus}`]);
    rows.push(['Swift post bonus', `+${sortie.breakdown.timeBonus}`]);
  }
  ctx.font = '600 15.5px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const ry = y + 196 + i * 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(244,234,216,0.8)';
    ctx.fillText(label, x + 70, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(value, x + panelW - 70, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd873';
  ctx.font = '900 30px system-ui, sans-serif';
  const scoreY = y + 206 + rows.length * 24;
  ctx.fillText(`SCORE  ${sortie.score}`, W / 2, scoreY);
  buttons = [];
  button(W / 2 - 140, scoreY + 22, 280, 50, '✈  FLY AGAIN', startSortie, true);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (screen === 'title') {
    drawTitle(time);
  } else if (screen === 'paused') {
    drawPaused();
  } else if (screen === 'over') {
    drawOver(time);
  } else {
    buttons = [];
    const controls = input.read(dt);
    const events = [];
    // Screenshot poses hold still so the arranged moment is what renders.
    if (!shotMode) stepFlight(sortie, controls, dt, events);
    if (controls.braking) brake(sortie, dt);
    if (sortie.landed && !sortie.airborne && sortie.speed < 3 && !sortie.over) {
      finishSortie(sortie, true, events);
    }
    for (const event of events) {
      playEvent(event);
      if (event === 'win' || event === 'lose') {
        screen = 'over';
        announce(event === 'win' ? `Mail delivered. Score ${sortie.score}.` : 'The sortie is over.');
      }
    }
    if (sortie.over && screen === 'flying') screen = 'over';
    updateAudio(sortie);
    drawScene(sortie, time, true);
    if (sortie.messageTime > 0) announce(sortie.message);
  }
  requestAnimationFrame(frame);
}

// Deterministic poses for the entry screenshots: the same renderer, the
// same island, arranged at the moments that show the game best.
function applyShot(name) {
  if (name === 'title') return;
  sortie = newSortie();
  screen = 'flying';
  if (name === 'flight') {
    Object.assign(sortie, {
      x: 700, y: 385, z: -1450, heading: 52, pitch: 4, roll: -18,
      speed: 54, throttle: 0.78, airborne: true, ringIndex: 2,
      score: 425, fuel: 86, hull: 100, time: 74,
      message: 'Ring 3 ahead — climb over the ridge.', messageTime: 9,
    });
  } else if (name === 'village') {
    const gy = terrainHeight(-1450, -900);
    Object.assign(sortie, {
      x: -1010, y: gy + 195, z: -545, heading: 309, pitch: -3, roll: 16,
      speed: 47, throttle: 0.62, airborne: true, leg: 1, ringIndex: 8,
      score: 1650, fuel: 61, hull: 92, time: 236, parcelsLeft: 2,
      message: 'Emberwick below — SPACE to drop the parcel.', messageTime: 9,
    });
    sortie.crates.push({ x: -1240, y: gy + 105, z: -730, vx: -18, vz: 14, vy: -7, chute: true, landed: false });
  } else if (name === 'landing') {
    Object.assign(sortie, {
      x: 18, y: 74, z: 820, heading: 357, pitch: -4, roll: 5,
      speed: 38, throttle: 0.34, airborne: true, leg: 2, ringIndex: 8,
      delivered: ['Emberwick', 'Tidehollow', 'Pinefall'],
      score: 2980, fuel: 24, hull: 88, time: 412, wind: 6,
      message: 'Final approach — keep her gentle, under 650 fpm down.', messageTime: 9,
    });
  } else if (name === 'win') {
    Object.assign(sortie, {
      x: 0, y: 9, z: -60, heading: 0, pitch: 0, roll: 0, speed: 0,
      throttle: 0, airborne: false, leg: 2, ringIndex: 8,
      delivered: ['Emberwick', 'Tidehollow', 'Pinefall'],
      score: 3415, fuel: 21, hull: 88, time: 438, landed: true,
      breakdown: { fuelBonus: 84, hullBonus: 264, timeBonus: 199 },
    });
    sortie.over = 'won';
    screen = 'over';
  }
}

if (shotMode) applyShot(shotMode);
requestAnimationFrame(frame);

// A small handle for automated play-testing in a headless browser.
window.__lanternSkies = {
  get screen() { return screen; },
  get sortie() { return sortie; },
  start: startSortie,
  objective: () => objectiveOf(sortie),
};
