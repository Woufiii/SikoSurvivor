// Chování bossů. Každý boss střídá své útoky; před každým útokem je varování
// (vykřičník nad hlavou, u plošných útoků červený kruh na zemi).
import { G } from './state.js';
import { moveEntity, collides, hasLineOfSight } from './physics.js';
import { hurtPlayer, spawnProjectile } from './combat.js';
import { spawnParticles, addText, shake } from './effects.js';
import { playSound } from './audio.js';
import { addHazard } from './hazards.js';
import { walkToward, chaseDir, createEnemy } from './enemies.js';

function say(e, text, t = 1.4) {
  e.speech = text;
  e.speechTimer = t;
}

function aliveCount() {
  let n = 0;
  for (const e of G.enemies) if (!e.dead) n++;
  return n;
}

function spawnNear(e, type, count) {
  for (let i = 0; i < count; i++) {
    if (aliveCount() >= 16) return;
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2;
      const x = e.x + Math.cos(a) * 1.6, y = e.y + Math.sin(a) * 1.6;
      if (!collides(x, y, 0.45)) {
        const m = createEnemy(type, x, y, G.wave);
        m.speech = '';
        G.enemies.push(m);
        spawnParticles(x, y, '#e2e8f0', 10, 3);
        break;
      }
    }
  }
}

function randomFloorNear(x, y, radius) {
  for (let k = 0; k < 12; k++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
    if (!collides(nx, ny, 0.5)) return { x: nx, y: ny };
  }
  return { x, y };
}

// ---------- útoky ----------
// windup = varování před útokem, start = provedení, tick + duration = trvající útok
const ATTACKS = {
  melee: {
    windup: 0.6,
    start(e, p, d) {
      e.swing = 0.25;
      if (d < e.def.reach + e.r + p.r + 0.45) hurtPlayer(e.def.dmg, e.x, e.y);
      return 0;
    }
  },

  // Mistr obkladač
  tileFan: {
    windup: 0.7, shout: 'Na, chytej!',
    start(e, p) {
      const base = Math.atan2(p.y - e.y, p.x - e.x);
      const n = e.phase2 ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * 0.22;
        spawnProjectile({ x: e.x, y: e.y, vx: Math.cos(a) * 8, vy: Math.sin(a) * 8, life: 1.6, dmg: 10, kind: 'dlazdice', enemy: true, radius: 0.3 });
      }
      playSound('throw');
      return 0;
    }
  },
  glue: {
    windup: 0.5, shout: 'Lepidlo!',
    start(e, p) {
      addHazard({ type: 'glue', x: p.x, y: p.y, r: 1.8, delay: 0.8, delayMax: 0.8, life: 6 });
      const o = randomFloorNear(p.x, p.y, 3.5);
      addHazard({ type: 'glue', x: o.x, y: o.y, r: 1.5, delay: 1.0, delayMax: 1.0, life: 6 });
      playSound('throw');
      return 0;
    }
  },

  // Paní Reklamace
  shockwave: {
    windup: 1.0, shout: 'VEDOUCÍHO!!!',
    start(e) {
      addHazard({ type: 'wave', x: e.x, y: e.y, r: 0.5, speed: 6, maxR: 11, dmg: 14, life: 3 });
      shake(10);
      playSound('tantrum');
      return 0;
    }
  },
  summon: {
    windup: 0.8, shout: 'Paní, pojďte mi to dosvědčit!',
    start(e) {
      spawnNear(e, 'zakaznik', 2 + Math.floor(Math.random() * 2));
      return 0;
    }
  },

  // Havarijní instalatér
  spin: {
    windup: 0.7, shout: 'Hasák jde do akce!', duration: 2.6,
    tick(e, p, d, dt) {
      const dir = chaseDir(e, p, d);
      walkToward(e, dir.x, dir.y, 4.6, dt);
      e.spinAngle = (e.spinAngle || 0) + dt * 18;
      e.hitT = (e.hitT || 0) - dt;
      if (e.hitT <= 0 && d < e.r + p.r + 0.6) {
        hurtPlayer(12, e.x, e.y);
        e.hitT = 0.6;
      }
      if (Math.random() < dt * 20) spawnParticles(e.x, e.y, '#94a3b8', 1, 3);
    }
  },
  geysers: {
    windup: 0.5, shout: 'Prasklo potrubí!',
    start(e, p) {
      const n = e.phase2 ? 6 : 4;
      addHazard({ type: 'geyser', x: p.x, y: p.y, r: 1.1, delay: 1.1, delayMax: 1.1, life: 0.6, dmg: 14 });
      for (let i = 1; i < n; i++) {
        const o = randomFloorNear(p.x, p.y, 4);
        addHazard({ type: 'geyser', x: o.x, y: o.y, r: 1.1, delay: 1.1 + i * 0.15, delayMax: 1.1 + i * 0.15, life: 0.6, dmg: 14 });
      }
      return 0;
    }
  },

  // Robo-vana 3000
  ram: {
    windup: 0.8, shout: 'CÍL ZAMĚŘEN.', duration: 0.9,
    begin(e, p, d) {
      e.chargeX = (p.x - e.x) / d;
      e.chargeY = (p.y - e.y) / d;
      e.rammed = false;
    },
    tick(e, p, d, dt) {
      const res = moveEntity(e, e.chargeX * 11 * dt, e.chargeY * 11 * dt, e.r * 0.95);
      e.moving = true;
      if (!e.rammed && d < e.r + p.r + 0.2) {
        hurtPlayer(e.def.dmg, e.x, e.y);
        e.rammed = true;
      }
      if (!res.movedX && !res.movedY) {
        e.timer = 0;
        shake(8);
        spawnParticles(e.x, e.y, '#f8fafc', 12, 4);
      }
    }
  },
  spray: {
    windup: 0.6, shout: 'REŽIM: KROPENÍ.', duration: 2.6,
    begin(e) { e.sprayAngle = Math.random() * Math.PI * 2; e.sprayT = 0; },
    tick(e, p, d, dt) {
      e.sprayAngle += dt * 2.6;
      e.sprayT -= dt;
      if (e.sprayT <= 0) {
        e.sprayT = 0.08;
        for (const off of [0, Math.PI]) {
          const a = e.sprayAngle + off;
          spawnProjectile({ x: e.x, y: e.y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, life: 1.3, dmg: 7, kind: 'voda', enemy: true, radius: 0.22 });
        }
      }
    }
  },

  // Generální ředitel
  burst: {
    windup: 0.8, shout: 'Podepište to!',
    start(e) {
      const rings = e.phase2 ? 2 : 1;
      for (let r = 0; r < rings; r++) {
        const n = 16;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + r * (Math.PI / n);
          spawnProjectile({ x: e.x, y: e.y, vx: Math.cos(a) * (6.5 - r * 1.5), vy: Math.sin(a) * (6.5 - r * 1.5), life: 2, dmg: 10, kind: 'smlouva', enemy: true, radius: 0.28 });
        }
      }
      playSound('throw');
      return 0;
    }
  },
  security: {
    windup: 0.7, shout: 'OCHRANKA!',
    start(e) {
      spawnNear(e, 'ochranka', 2);
      return 0;
    }
  },
  teleport: {
    windup: 0.5, shout: 'Jdu na poradu!', duration: 0.9,
    begin(e, p) {
      e.hidden = true;
      spawnParticles(e.x, e.y, '#facc15', 20, 4);
      addHazard({ type: 'slam', x: p.x, y: p.y, r: 1.7, delay: 0.85, delayMax: 0.85, life: 0.35, dmg: 20, owner: e });
    },
    tick() {}
  }
};

// ---------- hlavní smyčka bosse ----------
export function updateBoss(e, p, d, dt) {
  const def = e.def;
  const dx = p.x - e.x, dy = p.y - e.y;

  if (def.phase2 && !e.phase2 && e.hp < e.maxHp / 2) {
    e.phase2 = true;
    say(e, 'TO SI ODNESETE!', 1.6);
    addText(e.x, e.y - 0.5, 'ZUŘIVÁ FÁZE!', '#ef4444', 18);
    shake(12);
  }
  const speedMul = e.phase2 ? 1.4 : 1;
  const cdMul = e.phase2 ? 0.6 : 1;

  // Robo-vana nechává za sebou pěnu
  if (def.foam && e.moving) {
    e.foamT = (e.foamT || 0) - dt;
    if (e.foamT <= 0) {
      e.foamT = 0.35;
      G.hazards.push({ type: 'foam', x: e.x, y: e.y, r: 0.9, delay: 0, life: 4, maxLife: 4, age: 0 });
    }
  }

  if (e.atkT === undefined) e.atkT = 1.5;

  switch (e.state) {
    case 'chase': {
      e.faceX = dx / d; e.faceY = dy / d;
      e.atkT -= dt;
      if (e.atkT <= 0 && hasLineOfSight(e.x, e.y, p.x, p.y)) {
        const list = e.phase2 && def.attacks2 ? def.attacks2 : def.attacks;
        e.atkIndex = ((e.atkIndex ?? -1) + 1) % list.length;
        begin(e, list[e.atkIndex]);
      } else if (d < def.reach + e.r + p.r) {
        begin(e, 'melee');
      } else {
        const dir = chaseDir(e, p, d);
        walkToward(e, dir.x, dir.y, e.speed * speedMul, dt);
      }
      break;
    }
    case 'windup': {
      e.moving = false;
      e.faceX = dx / d; e.faceY = dy / d;
      e.timer -= dt;
      if (e.timer <= 0) {
        const a = ATTACKS[e.attack];
        if (a.begin) a.begin(e, p, d);
        if (a.duration) {
          e.state = 'active';
          e.timer = a.duration;
        } else {
          if (a.start) a.start(e, p, d);
          finish(e, cdMul);
        }
      }
      break;
    }
    case 'active': {
      const a = ATTACKS[e.attack];
      e.timer -= dt;
      a.tick(e, p, d, dt);
      if (e.timer <= 0) {
        if (e.attack === 'teleport' && e.hidden) e.hidden = false;
        finish(e, cdMul);
      }
      break;
    }
    case 'recover': {
      e.moving = false;
      e.timer -= dt;
      e.atkT -= dt;
      if (e.timer <= 0) e.state = 'chase';
      break;
    }
    default:
      e.state = 'chase';
  }
}

function begin(e, attack) {
  const a = ATTACKS[attack];
  e.state = 'windup';
  e.attack = attack;
  e.timer = a.windup;
  e.moving = false;
  if (a.shout) say(e, a.shout);
  playSound('windup');
}

function finish(e, cdMul) {
  e.state = 'recover';
  e.timer = e.attack === 'melee' ? e.def.cooldown : 0.6;
  if (e.attack !== 'melee') e.atkT = e.def.atkCd * cdMul;
}
