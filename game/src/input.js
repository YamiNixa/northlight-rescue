// Northlight Rescue — keyboard, mouse and touch, folded into one stick.
// Stick convention: pull back (Down arrow) to climb, push (Up) to descend,
// A/D or Left/Right to bank. W/S work the throttle like a lever.

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false };

  addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    down.add(e.code);
  });
  addEventListener('keyup', e => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  canvas.addEventListener('pointermove', e => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => { mouse.down = true; });
  addEventListener('pointerup', () => { mouse.down = false; });

  const has = (...codes) => codes.some(c => down.has(c));
  const clamp = v => Math.max(-1, Math.min(1, v));

  return {
    // Continuous flight controls for this frame.
    poll() {
      let pitchIn = 0, bankIn = 0, throttleDelta = 0;
      if (has('ArrowDown')) pitchIn += 1;        // pull back = climb
      if (has('ArrowUp')) pitchIn -= 1;          // push forward = descend
      if (has('ArrowLeft', 'KeyA')) bankIn -= 1;
      if (has('ArrowRight', 'KeyD')) bankIn += 1;
      if (has('KeyW', 'ShiftLeft', 'ShiftRight')) throttleDelta += 1;
      if (has('KeyS', 'ControlLeft', 'ControlRight')) throttleDelta -= 1;
      // Mouse steer: hold the button and lean the pointer off centre.
      if (mouse.down && mouse.active) {
        bankIn += clamp(mouse.x * 1.6);
        pitchIn += clamp(-mouse.y * 1.6);
      }
      return { pitchIn: clamp(pitchIn), bankIn: clamp(bankIn), throttleDelta };
    },
    // One-shot key presses, consumed exactly once.
    consume(code) {
      if (pressed.has(code)) { pressed.delete(code); return true; }
      return false;
    },
    clearPressed() { pressed.clear(); },
  };
}
