// Zásahy, projektily, rozbitné zboží a sbíratelné předměty
import { G, addScore } from './state.js';
import { spawnParticles, addText, shake } from './effects.js';
import { playSound } from './audio.js';
import { collides, distToSegment, raycast } from './physics.js';
import { propSpawns } from './map.js';

const PROP_HP = { vana: 3, wc: 2, paleta: 2, stul: 3, umyvadlo: 2 };

export function resetProps() {
  G.props = propSpawns.map(p => ({ ...p, hp: PROP_HP[p.type] || 2, broken: false, flash: 0 }));
}

function gainRage(amount) {
  const p = G.player;
  if (!p.hasLaser) return;
  p.rage = Math.min(100, p.rage + amount * p.rageMul);
}

// ---------- Hráč ----------
// minDmg: rány od nepřátel jsou aspoň za 25 (vozík si nese vlastní hodnotu)
export function hurtPlayer(dmg, fromX, fromY, minDmg = 25) {
  const p = G.player;
  if (!p || p.invuln > 0 || G.mode !== 'play') return;
  dmg = Math.max(minDmg, dmg);
  const real = Math.max(1, Math.round(dmg * p.armor));
  p.hp -= real;
  p.invuln = 0.55;
  p.hurtFlash = 0.35;
  gainRage(6);
  shake(10);
  playSound('hurt');
  addText(p.x, p.y, `-${real}`, '#ff4d4d', 16);
  spawnParticles(p.x, p.y, '#dc2626', 10);
  if (fromX !== undefined) {
    const dx = p.x - fromX, dy = p.y - fromY;
    const l = Math.hypot(dx, dy) || 1;
    p.kbx += (dx / l) * 6;
    p.kby += (dy / l) * 6;
  }
}

// ---------- Nepřátelé ----------
export function damageEnemy(e, dmg, dirX, dirY, knockback = 5) {
  if (e.dead || e.scripted || e.hidden) return false;
  e.hp -= dmg;
  e.flash = 0.12;
  const kb = knockback * (e.def.kbResist ?? 1);
  e.kbx += dirX * kb;
  e.kby += dirY * kb;
  // zásah přeruší nápřah (kromě bosse)
  if (e.state === 'windup' && !e.def.boss) { e.state = 'recover'; e.timer = 0.35; }
  spawnParticles(e.x, e.y, '#ffd230', 6, 3);
  addText(e.x + (Math.random() - 0.5) * 0.4, e.y, String(dmg), '#ffffff', 13);
  gainRage(3);
  playSound('hit');
  shake(3);
  if (e.hp <= 0) killEnemy(e, dirX, dirY);
  return true;
}

function killEnemy(e, dirX, dirY) {
  const p = G.player;
  e.dead = true;
  e.deadTimer = 0;
  e.kbx = dirX * 9;
  e.kby = dirY * 9;
  G.kills++;
  G.combo++;
  G.comboTimer = 2.6;
  const gained = addScore(e.def.score);
  addText(e.x, e.y - 0.3, `+${gained}`, '#ffd230', e.def.boss ? 22 : 15);
  spawnParticles(e.x, e.y, e.color, 18, 5);
  gainRage(e.def.boss ? 60 : 10);
  G.hitstop = e.def.boss ? 0.25 : 0.045;
  shake(e.def.boss ? 22 : 6);
  playSound('kill');
  e.speech = e.def.deathLines[Math.floor(Math.random() * e.def.deathLines.length)];
  e.speechTimer = 1.2;
  // zbytek party se naštve
  if (e.groupId) {
    for (const o of G.enemies) {
      if (o !== e && !o.dead && o.groupId === e.groupId) { o.speech = 'Sejměte ho!'; o.speechTimer = 1.6; }
    }
  }
  if (e.def.boss && !p.hasLaser) {
    // po prvním bossovi se odemkne kachní laser
    p.hasLaser = true;
    p.rage = 100;
    G.banner = { text: 'KACHNÍ LASER ODEMČEN!', sub: 'Plná zuřivost = E nebo pravé tlačítko', life: 3 };
    addText(p.x, p.y - 0.5, '🔴 KACHNÍ LASER!', '#ff3b3b', 20);
  }
  if (e.def.boss) {
    dropPickup(e.x + 0.6, e.y, 'kafe');
    dropPickup(e.x - 0.6, e.y, 'energie');
  } else {
    const r = Math.random();
    if (r < 0.07) dropPickup(e.x, e.y, 'kafe');
    else if (r < 0.11) dropPickup(e.x, e.y, 'energie');
  }
}

// ---------- Rozbitné zboží ----------
export function damageProp(pr, dmg) {
  if (pr.broken) return false;
  pr.hp -= dmg;
  pr.flash = 0.1;
  spawnParticles(pr.x, pr.y, '#e2e8f0', 6);
  if (pr.hp <= 0) {
    pr.broken = true;
    const gained = addScore(40);
    gainRage(10);
    addText(pr.x, pr.y, `KERAMIKA NA CUCKY! +${gained}`, '#38bdf8', 13);
    spawnParticles(pr.x, pr.y, '#f8fafc', 20, 5);
    playSound('break');
    shake(5);
    if (Math.random() < 0.3) dropPickup(pr.x, pr.y, Math.random() < 0.6 ? 'kafe' : 'energie');
  }
  return true;
}

// ---------- Útoky hráče ----------
// Úder štětkou do výseče před hráčem
export function meleeAttack(p) {
  const cosArc = Math.cos(1.25);
  let hit = false;
  for (const e of G.enemies) {
    if (e.dead || e.scripted) continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > p.range + e.r) continue;
    const dot = d > 0.01 ? (dx * p.faceX + dy * p.faceY) / d : 1;
    if (dot < cosArc && d > e.r + 0.3) continue;
    damageEnemy(e, p.dmg, dx / (d || 1), dy / (d || 1), 6);
    hit = true;
  }
  for (const pr of G.props) {
    if (pr.broken) continue;
    const dx = pr.x - p.x, dy = pr.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > p.range + 0.4) continue;
    const dot = d > 0.01 ? (dx * p.faceX + dy * p.faceY) / d : 1;
    if (dot < cosArc) continue;
    damageProp(pr, 1);
    hit = true;
  }
  return hit;
}

export function fireLaser(p) {
  const maxLen = 11;
  const len = raycast(p.x, p.y, p.faceX, p.faceY, maxLen, 0.1);
  const x2 = p.x + p.faceX * len;
  const y2 = p.y + p.faceY * len;
  const width = 0.9 * p.laserMul;
  G.beams.push({ x1: p.x, y1: p.y, x2, y2, life: 0.4, maxLife: 0.4, width });
  const dmg = Math.round(8 * p.laserMul);
  for (const e of G.enemies) {
    if (e.dead || e.scripted) continue;
    if (distToSegment(e.x, e.y, p.x, p.y, x2, y2) < width + e.r) {
      damageEnemy(e, dmg, p.faceX, p.faceY, 12);
    }
  }
  for (const pr of G.props) {
    if (!pr.broken && distToSegment(pr.x, pr.y, p.x, p.y, x2, y2) < width + 0.4) damageProp(pr, 99);
  }
  shake(16);
  playSound('laser');
  addText(p.x, p.y - 0.5, 'KACHNÍ APOKALYPSA!', '#ff3b3b', 18);
}

// ---------- Projektily ----------
export function spawnProjectile(o) {
  G.projectiles.push({ rot: 0, life: 1.5, radius: 0.3, ...o });
}

export function updateProjectiles(dt) {
  const p = G.player;
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const pr = G.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.rot += dt * 14;
    pr.life -= dt;
    let remove = pr.life <= 0;

    if (!remove && collides(pr.x, pr.y, 0.08)) {
      remove = true;
      spawnParticles(pr.x, pr.y, pr.enemy ? '#a8a29e' : '#38bdf8', 5, 2);
    }

    if (!remove && pr.enemy) {
      if (p && Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + pr.radius) {
        hurtPlayer(pr.dmg, pr.x - pr.vx * 0.05, pr.y - pr.vy * 0.05);
        remove = true;
      }
    } else if (!remove) {
      for (const e of G.enemies) {
        if (e.dead || e.scripted || e.hidden) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.r + pr.radius) {
          const l = Math.hypot(pr.vx, pr.vy) || 1;
          damageEnemy(e, pr.dmg, pr.vx / l, pr.vy / l, pr.kind === 'fireball' ? 2 : 4);
          remove = true;
          break;
        }
      }
      if (!remove && pr.kind === 'stetka') {
        for (const prop of G.props) {
          if (!prop.broken && Math.hypot(prop.x - pr.x, prop.y - pr.y) < 0.45 + pr.radius) {
            damageProp(prop, 1);
            remove = true;
            break;
          }
        }
      }
    }
    if (remove) G.projectiles.splice(i, 1);
  }
}

// ---------- Sbíratelné předměty ----------
export function dropPickup(x, y, type) {
  if (type === 'energie' && !G.player.hasLaser) type = 'kafe';
  if (collides(x, y, 0.2)) { x = G.player.x; y = G.player.y; }
  G.pickups.push({ x, y, type, life: 14, bob: Math.random() * 6 });
}

export function updatePickups(dt) {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const k = G.pickups[i];
    k.life -= dt;
    k.bob += dt * 4;
    if (k.life <= 0) { G.pickups.splice(i, 1); continue; }
    if (Math.hypot(p.x - k.x, p.y - k.y) < 0.9) {
      if (k.type === 'kafe') {
        const heal = Math.min(25, p.maxHp - p.hp);
        p.hp += heal;
        addText(p.x, p.y, `KAFE +${Math.round(heal)}`, '#34d399', 15);
      } else {
        gainRage(40);
        addText(p.x, p.y, 'ENERGIŤÁK! +ZUŘIVOST', '#f472b6', 15);
      }
      playSound('pickup');
      G.pickups.splice(i, 1);
    }
  }
}
