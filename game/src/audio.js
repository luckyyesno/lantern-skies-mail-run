// Synthesised sound: propeller engine that follows the throttle, wind that
// follows airspeed, and little chimes for rings, parcels and touchdown.
// No audio files; everything is WebAudio oscillators and filtered noise.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;
let muted = false;

export function startAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  const noiseLength = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
  const wind = ctx.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 700;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter).connect(windGain).connect(ctx.destination);
  wind.start();
}

export function updateAudio(s) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + s.throttle * 96 + s.speed * 0.22, t, 0.08);
  engineGain.gain.setTargetAtTime(0.015 + s.throttle * 0.05, t, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.07, s.speed * 0.0009), t, 0.15);
}

export function toggleMute() {
  muted = !muted;
  if (ctx && muted) {
    engineGain.gain.value = 0;
    windGain.gain.value = 0;
  }
  return muted;
}

function tone(freq, start, length, type = 'sine', volume = 0.14) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export function playEvent(name) {
  if (!ctx || muted) return;
  if (name === 'ring') { tone(880, 0, 0.35); tone(1318, 0.09, 0.45); }
  else if (name === 'delivered') { tone(659, 0, 0.3); tone(880, 0.1, 0.3); tone(1174, 0.2, 0.5); }
  else if (name === 'missed') { tone(330, 0, 0.3, 'triangle'); tone(262, 0.14, 0.4, 'triangle'); }
  else if (name === 'drop') { tone(520, 0, 0.25, 'triangle', 0.08); }
  else if (name === 'touchdown') { tone(196, 0, 0.25, 'triangle', 0.16); }
  else if (name === 'bump' || name === 'crash') { tone(90, 0, 0.5, 'square', 0.16); tone(64, 0.05, 0.6, 'square', 0.14); }
  else if (name === 'leg') { tone(587, 0, 0.3); tone(880, 0.12, 0.45); }
  else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.6)); }
  else if (name === 'lose') { [392, 330, 262].forEach((f, i) => tone(f, i * 0.2, 0.6, 'triangle')); }
  else if (name === 'takeoff') { tone(440, 0, 0.3, 'triangle', 0.08); }
}
