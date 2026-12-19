// Keyboard and mouse controls. Arrows or A/D roll, Up/Down pitch (pull
// Down to climb, like a real stick, or hold Shift for arcade pitch),
// W/S throttle, SPACE or click drops a parcel, C camera, P pause,
// M mute, R restart, Enter starts.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, active: false, down: false };
  let dropQueued = false;

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(key);
    if (key === ' ') dropQueued = true;
    if (key === 'c') hooks.onCamera();
    if (key === 'p' || key === 'escape') hooks.onPause();
    if (key === 'm') hooks.onMute();
    if (key === 'r') hooks.onRestart();
    if (key === 'enter') hooks.onStart();
    if (key === '1') hooks.onMission(0);
    if (key === '2') hooks.onMission(1);
    if (key === '3') hooks.onMission(2);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX / window.innerWidth;
    mouse.y = e.clientY / window.innerHeight;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    mouse.x = e.clientX / window.innerWidth;
    mouse.y = e.clientY / window.innerHeight;
    mouse.active = true;
    hooks.onPointer(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    hooks.onWheel(e.deltaY < 0 ? 0.08 : -0.08);
  }, { passive: false });

  // Smooth stick values, eased toward the keys or the mouse position.
  const stick = { pitch: 0, roll: 0 };
  return {
    read(dt) {
      let roll = 0, pitch = 0;
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      const arcade = keys.has('shift');
      if (keys.has('arrowdown')) pitch += arcade ? -1 : 1;
      if (keys.has('arrowup')) pitch += arcade ? 1 : -1;
      if (roll === 0 && mouse.active && mouse.down) roll = clamp((mouse.x - 0.5) * 2.6, -1, 1);
      if (pitch === 0 && mouse.active && mouse.down) pitch = clamp((mouse.y - 0.5) * 2.6, -1, 1);
      const ease = Math.min(1, dt * 7);
      stick.roll += (roll - stick.roll) * ease;
      stick.pitch += (pitch - stick.pitch) * ease;
      let throttleDelta = 0;
      if (keys.has('w')) throttleDelta += 1;
      if (keys.has('s')) throttleDelta -= 1;
      const drop = dropQueued;
      dropQueued = false;
      return {
        pitch: stick.pitch,
        roll: stick.roll,
        throttleDelta,
        braking: keys.has('s'),
        drop,
      };
    },
    queueDrop() { dropQueued = true; },
    mouse,
  };
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
