// Dotykové ovládání: plovoucí joystick vlevo, tlačítka vpravo
import { input } from './input.js';
import { IS_TOUCH } from './device.js';

const $ = id => document.getElementById(id);
const R = 56; // poloměr joysticku v CSS px

export function setupTouch(canvas, handlers) {
  const base = $('joy-base'), knob = $('joy-knob');
  let joyId = null, ox = 0, oy = 0;
  const attackIds = new Set();

  function enable() {
    if (input.touchMode) return;
    input.touchMode = true;
    input.mouseActive = false;
    document.body.classList.add('touch');
    handlers.onEnable?.();
  }
  if (IS_TOUCH) enable();

  const setAttack = () => { input.touchAttack = attackIds.size > 0; $('t-attack').classList.toggle('on', input.touchAttack); };

  // dotyk na plátně: levá část = joystick, pravá část = máchání
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    enable();
    handlers.onTap?.();
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    if (e.clientX < window.innerWidth * 0.5 && joyId === null) {
      joyId = e.pointerId; ox = e.clientX; oy = e.clientY;
      base.style.left = ox + 'px'; base.style.top = oy + 'px';
      knob.style.transform = 'translate(-50%, -50%)';
      base.classList.add('on');
    } else {
      attackIds.add(e.pointerId); setAttack();
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const l = Math.hypot(dx, dy);
    // když palec ujede daleko, joystick se posune za ním
    if (l > R * 1.6) { ox += dx * (1 - R * 1.6 / l); oy += dy * (1 - R * 1.6 / l); base.style.left = ox + 'px'; base.style.top = oy + 'px'; dx = e.clientX - ox; dy = e.clientY - oy; }
    const ll = Math.hypot(dx, dy), k = ll > R ? R / ll : 1;
    knob.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`;
    input.joy.x = dx / R; input.joy.y = dy / R; input.joy.mag = Math.min(1, ll / R);
  });
  const end = e => {
    if (e.pointerId === joyId) {
      joyId = null; input.joy.x = input.joy.y = input.joy.mag = 0;
      base.classList.remove('on');
    }
    if (attackIds.delete(e.pointerId)) setAttack();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // tlačítka
  const btn = (id, down, up) => {
    const el = $(id);
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    el.addEventListener('pointerdown', e => { e.preventDefault(); enable(); handlers.onTap?.(); try { el.setPointerCapture(e.pointerId); } catch {} down(e); });
    if (up) { el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
  };
  btn('t-attack', e => { attackIds.add('b' + e.pointerId); setAttack(); }, e => { attackIds.delete('b' + e.pointerId); setAttack(); });
  btn('t-dash', () => handlers.dash());
  btn('t-laser', () => handlers.laser());
  btn('t-pause', () => handlers.pause());
  btn('t-full', () => toggleFullscreen());

  window.addEventListener('blur', () => { attackIds.clear(); setAttack(); joyId = null; input.joy.x = input.joy.y = input.joy.mag = 0; base.classList.remove('on'); });
}

export function toggleFullscreen() {
  const d = document, el = d.documentElement;
  const fs = d.fullscreenElement || d.webkitFullscreenElement;
  try {
    if (fs) (d.exitFullscreen || d.webkitExitFullscreen)?.call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el, { navigationUI: 'hide' })?.catch?.(() => {});
  } catch {}
}

export function enterFullscreen() {
  const d = document;
  if (!d.fullscreenElement && !d.webkitFullscreenElement) toggleFullscreen();
}

let last = '';
export function updateTouchUI(p, mode) {
  if (!input.touchMode || !p) return;
  const show = mode === 'play' || mode === 'cleared' || mode === 'intro';
  const laser = p.hasLaser ? (p.rage >= 100 ? 'ready' : 'wait') : 'off';
  const dash = p.dashCd > 0 ? 'cd' : 'ok';
  const key = `${show}|${laser}|${dash}`;
  if (key === last) return;
  last = key;
  $('touch-ui').classList.toggle('hidden', !show);
  const l = $('t-laser');
  l.classList.toggle('hidden', laser === 'off');
  l.classList.toggle('ready', laser === 'ready');
  $('t-dash').classList.toggle('cd', dash === 'cd');
}
