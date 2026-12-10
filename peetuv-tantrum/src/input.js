// Klávesnice + myš
export const input = {
  keys: {},
  mouseX: 0,
  mouseY: 0,
  mouseActive: false,
  attackHeld: false,
  // dotykové ovládání
  touchMode: false,
  touchAttack: false,
  joy: { x: 0, y: 0, mag: 0 }
};

export function setupInput(canvas, handlers) {
  window.addEventListener('keydown', e => {
    // psaní do políčka (jméno do žebříčku) neovládá hru
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) { input.keys[e.code] = true; return; }
    input.keys[e.code] = true;
    handlers.onKey?.(e.code);
  });
  window.addEventListener('keyup', e => { input.keys[e.code] = false; });
  window.addEventListener('blur', () => {
    for (const k in input.keys) input.keys[k] = false;
    input.attackHeld = false;
    handlers.onBlur?.();
  });
  canvas.addEventListener('mousemove', e => {
    if (input.touchMode) return;
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', e => {
    if (input.touchMode) return;
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    input.mouseActive = true;
    if (e.button === 0) input.attackHeld = true;
    handlers.onMouseDown?.(e.button);
  });
  window.addEventListener('mouseup', e => { if (e.button === 0) input.attackHeld = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}

export function isDown(...codes) {
  return codes.some(c => input.keys[c]);
}
