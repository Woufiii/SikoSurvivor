// Nebezpečí na zemi od bossů: lepidlo, pěna, gejzíry, tlaková vlna, dopad ředitele
import { G } from './state.js';
import { hurtPlayer } from './combat.js';
import { spawnParticles, shake } from './effects.js';
import { playSound } from './audio.js';

// type: 'glue' | 'foam' | 'geyser' | 'wave' | 'slam'
export function addHazard(h) {
  G.hazards.push({ delay: 0, life: 1, age: 0, done: false, ...h, maxLife: h.life ?? 1 });
}

export function updateHazards(dt) {
  const p = G.player;
  p.slowMul = 1;
  for (let i = G.hazards.length - 1; i >= 0; i--) {
    const h = G.hazards[i];
    h.age += dt;
    if (h.delay > 0) {
      h.delay -= dt;
      if (h.delay <= 0) trigger(h, p);
      continue;
    }
    h.life -= dt;
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if ((h.type === 'glue' || h.type === 'foam') && d < h.r) {
      p.slowMul = Math.min(p.slowMul, h.type === 'glue' ? 0.45 : 0.7);
    }
    if (h.type === 'wave') {
      h.r += h.speed * dt;
      if (!h.hit && Math.abs(d - h.r) < 0.45) {
        h.hit = true;
        hurtPlayer(h.dmg, h.x, h.y);
      }
      if (h.r > h.maxR) h.life = 0;
    }
    if (h.life <= 0) G.hazards.splice(i, 1);
  }
}

function trigger(h, p) {
  const d = Math.hypot(p.x - h.x, p.y - h.y);
  if (h.type === 'geyser') {
    if (d < h.r + p.r * 0.5) hurtPlayer(h.dmg, h.x, h.y);
    spawnParticles(h.x, h.y, '#7dd3fc', 18, 4);
    playSound('splash');
    shake(4);
  } else if (h.type === 'slam') {
    const e = h.owner;
    if (e && !e.dead) {
      e.x = h.x;
      e.y = h.y;
      e.hidden = false;
    }
    if (d < h.r + p.r * 0.5) hurtPlayer(h.dmg, h.x, h.y);
    spawnParticles(h.x, h.y, '#facc15', 26, 6);
    playSound('kill');
    shake(14);
  } else if (h.type === 'glue') {
    spawnParticles(h.x, h.y, '#d6b26e', 12, 3);
  }
}

// ---------- kreslení (volá render.js v rovině podlahy) ----------
export function drawHazards(ctx, worldToIso, ISO_RADIUS, time) {
  for (const h of G.hazards) {
    const pos = worldToIso(h.x, h.y);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(1, 0.5);
    const R = h.r * ISO_RADIUS;
    if (h.delay > 0) {
      // varování: blikající kruh
      const k = 1 - h.delay / (h.delayMax || 1);
      ctx.strokeStyle = `rgba(239,68,68,${0.5 + Math.sin(time * 25) * 0.3})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(239,68,68,0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, R * Math.min(1, k), 0, Math.PI * 2);
      ctx.fill();
    } else if (h.type === 'glue' || h.type === 'foam') {
      const fade = Math.min(1, h.life / 0.8);
      ctx.fillStyle = h.type === 'glue' ? `rgba(214,178,110,${0.7 * fade})` : `rgba(248,250,252,${0.75 * fade})`;
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const rr = R * (0.85 + 0.15 * Math.sin(a * 4 + h.x));
        i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      if (h.type === 'foam') {
        ctx.fillStyle = `rgba(186,230,253,${0.8 * fade})`;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.arc(Math.cos(i * 2.3 + h.y) * R * 0.5, Math.sin(i * 1.7 + h.x) * R * 0.5, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (h.type === 'wave') {
      ctx.strokeStyle = 'rgba(244,114,182,0.85)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (h.type === 'slam') {
      const t = h.life / h.maxLife;
      ctx.strokeStyle = `rgba(250,204,21,${t})`;
      ctx.lineWidth = 8 * t;
      ctx.beginPath();
      ctx.arc(0, 0, R * (1.2 - t * 0.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // vodní sloup gejzíru
    if (h.type === 'geyser' && h.delay <= 0) {
      const t = h.life / h.maxLife;
      ctx.fillStyle = `rgba(125,211,252,${0.85 * t})`;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 45 * t, 14 * t + 4, 50 * t, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(240,249,255,${0.9 * t})`;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 45 * t, 6 * t + 2, 40 * t, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
