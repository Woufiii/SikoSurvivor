// Vysokozdvižný vozík, který projíždí skladem tam a zpět
import { G } from './state.js';
import { FORKLIFT_PATH } from './map.js';
import { hurtPlayer, damageEnemy } from './combat.js';
import { playSound } from './audio.js';
import { shake, addText } from './effects.js';

export const FORKLIFT_RULES = {
  hurtPlayer: true,
  hurtEnemies: true,
  dmgPlayer: 15,
  dmgEnemy: 6
};

// skladník ráčkuje (ʁ = ráčkované R)
const DRIVER_LINES = [
  'Pozoʁ, jedu s paletou!',
  'Uhni, ty kʁávo!',
  'Tʁi sta kilo dlažby, bacha!',
  'Kdo mi zase zapaʁkoval u ʁampy?',
  'ʁychle, ʁychle, mám ʁozvoz!',
  'Vʁʁʁ… to je motoʁ, ne já!',
  'Kde je zase ta žlutá paleta, sakʁa?'
];
const HIT_LINES = ['Bʁzdy nefungujou!', 'Pʁomiň, kámo!', 'Já tʁoubil!'];

export function createForklift() {
  const s = FORKLIFT_PATH[0];
  return { x: s.x, y: s.y, idx: 1, dirSign: 1, wait: 2, speed: 4.2, faceX: 0, faceY: -1, beep: 0, r: 0.8, speech: '', speechT: 0, talkCd: 3 };
}

function say(f, text, t = 2.4) { f.speech = text; f.speechT = t; }

export function updateForklift(dt) {
  const f = G.forklift;
  if (!f) return;
  f.beep -= dt;
  if (f.speechT > 0) { f.speechT -= dt; if (f.speechT <= 0) f.speech = ''; }
  f.talkCd -= dt;
  if (f.talkCd <= 0 && !f.speech) {
    say(f, DRIVER_LINES[Math.floor(Math.random() * DRIVER_LINES.length)]);
    f.talkCd = 5 + Math.random() * 5;
  }
  if (f.wait > 0) { f.wait -= dt; return; }
  const t = FORKLIFT_PATH[f.idx];
  const dx = t.x - f.x, dy = t.y - f.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.1) {
    const next = f.idx + f.dirSign;
    if (next < 0 || next >= FORKLIFT_PATH.length) {
      f.dirSign *= -1;
      f.wait = 1.5;
    }
    f.idx += f.dirSign;
    return;
  }
  const step = Math.min(d, f.speed * dt);
  f.faceX = dx / d;
  f.faceY = dy / d;
  f.x += f.faceX * step;
  f.y += f.faceY * step;
  if (f.beep <= 0) { f.beep = 0.6; if (G.mode === 'play' && nearPlayer(f, 9)) playSound('windup'); }

  if (G.mode !== 'play') return;
  // srážky – vidle jsou vpředu, takže zásahová oblast je posunutá dopředu
  const hx = f.x + f.faceX * 0.5, hy = f.y + f.faceY * 0.5;
  const p = G.player;
  if (FORKLIFT_RULES.hurtPlayer && Math.hypot(p.x - hx, p.y - hy) < 0.9 + p.r && p.invuln <= 0) {
    hurtPlayer(FORKLIFT_RULES.dmgPlayer, f.x, f.y, 0);
    p.kbx += f.faceX * 10;
    p.kby += f.faceY * 10;
    addText(p.x, p.y, 'PÍÍÍP!', '#facc15', 16);
    say(f, HIT_LINES[Math.floor(Math.random() * HIT_LINES.length)], 1.8);
    shake(10);
  }
  for (const e of G.enemies) {
    if (e.dead || e.scripted || e.hidden || e.def.boss) continue;
    if ((e.forkT = (e.forkT || 0) - dt) > 0) continue;
    if (Math.hypot(e.x - hx, e.y - hy) < 0.9 + e.r) {
      e.forkT = 0.8;
      // odhodí do strany od vozíku
      const sx = -f.faceY, sy = f.faceX;
      const side = (e.x - f.x) * sx + (e.y - f.y) * sy >= 0 ? 1 : -1;
      if (FORKLIFT_RULES.hurtEnemies) damageEnemy(e, FORKLIFT_RULES.dmgEnemy, sx * side, sy * side, 12);
      else { e.kbx += sx * side * 10; e.kby += sy * side * 10; }
    }
  }
}

function nearPlayer(f, r) {
  const p = G.player;
  return Math.hypot(p.x - f.x, p.y - f.y) < r;
}
