// Automatické skilly Peeta: vrh záchodu a obíhající kachnička
import { G } from './state.js';
import { damageEnemy, damageProp } from './combat.js';
import { spawnParticles, shake } from './effects.js';
import { playSound } from './audio.js';

// ---------- Vrh záchodu ----------
// Jednou za čas vyhodí záchod na nejbližšího zákazníka. Letí obloukem, na zemi se rozbije,
// šplouchne voda a všem v okruhu dá poškození.

const WC_RANGE = 8.5;
const WC_FLIGHT = 0.75;

function pickTargets(p, count) {
  const list = [];
  for (const e of G.enemies) {
    if (e.dead || e.scripted) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < WC_RANGE) list.push({ e, d });
  }
  list.sort((a, b) => a.d - b.d);
  return list.slice(0, count).map(t => t.e);
}

function throwToilets(p) {
  const targets = pickTargets(p, p.wcCount);
  if (targets.length === 0) return false;
  for (let i = 0; i < p.wcCount; i++) {
    const t = targets[i % targets.length];
    // míří tam, kam zákazník dojde (jednoduchý odhad), u dalších záchodů trochu vedle
    const spread = i >= targets.length ? 1.2 : 0;
    const a = Math.random() * Math.PI * 2;
    G.toilets.push({
      x0: p.x, y0: p.y,
      x1: t.x + Math.cos(a) * spread,
      y1: t.y + Math.sin(a) * spread,
      t: 0,
      dur: WC_FLIGHT + i * 0.08,
      spin: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 4)
    });
  }
  playSound('throw');
  return true;
}

function toiletLands(p, w) {
  const r = p.wcRadius;
  for (const e of G.enemies) {
    if (e.dead || e.scripted) continue;
    const dx = e.x - w.x1, dy = e.y - w.y1;
    const d = Math.hypot(dx, dy);
    if (d < r + e.r) damageEnemy(e, p.wcDmg, dx / (d || 1), dy / (d || 1), 7);
  }
  for (const pr of G.props) {
    if (!pr.broken && Math.hypot(pr.x - w.x1, pr.y - w.y1) < r + 0.3) damageProp(pr, 2);
  }
  // střepy keramiky + voda
  spawnParticles(w.x1, w.y1, '#f8fafc', 16, 5);
  spawnParticles(w.x1, w.y1, '#7dd3fc', 22, 6);
  spawnParticles(w.x1, w.y1, '#38bdf8', 12, 4);
  G.splashes.push({ x: w.x1, y: w.y1, r, life: 0.45, maxLife: 0.45 });
  G.puddles.push({ x: w.x1, y: w.y1, r: r * 0.8, life: 3, maxLife: 3, seed: Math.random() * 10 });
  playSound('splash');
  shake(7);
}

// ---------- Kachnička ----------
export function duckPositions(p) {
  const out = [];
  for (let i = 0; i < p.duckCount; i++) {
    const a = G.time * p.duckSpeed + (i * Math.PI * 2) / p.duckCount;
    out.push({ x: p.x + Math.cos(a) * p.duckRadius, y: p.y + Math.sin(a) * p.duckRadius, a });
  }
  return out;
}

export function updateSkills(dt) {
  const p = G.player;

  // lety záchodů
  for (let i = G.toilets.length - 1; i >= 0; i--) {
    const w = G.toilets[i];
    w.t += dt;
    if (w.t >= w.dur) {
      if (G.mode === 'play') toiletLands(p, w);
      G.toilets.splice(i, 1);
    }
  }
  for (let i = G.splashes.length - 1; i >= 0; i--) {
    G.splashes[i].life -= dt;
    if (G.splashes[i].life <= 0) G.splashes.splice(i, 1);
  }
  for (let i = G.puddles.length - 1; i >= 0; i--) {
    G.puddles[i].life -= dt;
    if (G.puddles[i].life <= 0) G.puddles.splice(i, 1);
  }

  if (G.mode !== 'play' || !p.tantrum) return;

  // vrh záchodu
  p.wcCd -= dt;
  if (p.hasWc && p.wcCd <= 0) {
    p.wcCd = throwToilets(p) ? p.wcRate : 0.25;
  }

  // kachnička: zásah při dotyku, každého zákazníka nejvýš jednou za 0,45 s
  for (const e of G.enemies) if (e.duckHitT > 0) e.duckHitT -= dt;
  for (const d of p.hasDuck ? duckPositions(p) : []) {
    for (const e of G.enemies) {
      if (e.dead || e.scripted || e.duckHitT > 0) continue;
      const dx = e.x - d.x, dy = e.y - d.y;
      if (Math.hypot(dx, dy) < 0.45 + e.r) {
        // odhodí ve směru oběhu a trochu od Peeta
        const ox = e.x - p.x, oy = e.y - p.y;
        const ol = Math.hypot(ox, oy) || 1;
        const tx = -Math.sin(d.a), ty = Math.cos(d.a);
        damageEnemy(e, p.duckDmg, (ox / ol + tx) / 2, (oy / ol + ty) / 2, 4);
        e.duckHitT = 0.45;
        playSound('quack');
      }
    }
  }
}

export function toiletPosition(w) {
  const k = Math.min(1, w.t / w.dur);
  return {
    x: w.x0 + (w.x1 - w.x0) * k,
    y: w.y0 + (w.y1 - w.y0) * k,
    z: 30 + Math.sin(k * Math.PI) * 110 - k * 30,
    rot: w.t * w.spin,
    k
  };
}
