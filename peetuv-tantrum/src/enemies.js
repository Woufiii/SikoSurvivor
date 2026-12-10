// Zákazníci (nepřátelé) a jejich chování
import { G } from './state.js';
import { moveEntity, collides, hasLineOfSight } from './physics.js';
import { flowDirection, sizeClass } from './pathfinding.js';
import { hurtPlayer, spawnProjectile } from './combat.js';
import { playSound } from './audio.js';
import { spawnParticles } from './effects.js';
import { updateBoss } from './bosses.js';

export const ENEMY_TYPES = {
  zakaznik: {
    name: 'Reklamující zákazník',
    hp: 4, speed: 2.5, r: 0.4, dmg: 25, reach: 0.75, windup: 0.5, cooldown: 1.1, score: 100,
    colors: ['#38bdf8', '#a78bfa', '#34d399', '#fb7185', '#60a5fa', '#2dd4bf'],
    lines: ['Chci reklamovat!', 'Tohle mi teče!', 'Máte to skladem?', 'Kde je pokladna?'],
    deathLines: ['Už jdu pryč!', 'Au!', 'Nakoupím jinde!']
  },
  remeslnik: {
    name: 'Řemeslník',
    hp: 3, speed: 3.7, r: 0.38, dmg: 25, reach: 0.7, windup: 0.32, cooldown: 0.8, score: 120,
    colors: ['#f97316'],
    lines: ['Mám to na fakturu!', 'Dělám to třicet let!', 'Sleva pro firmy?'],
    deathLines: ['Zavolám šéfovi!', 'Au, fuj!']
  },
  karen: {
    name: 'Chci mluvit s vedoucím',
    hp: 4, speed: 2.2, r: 0.4, dmg: 25, ranged: true, keep: 4.5, windup: 0.65, cooldown: 2.0, score: 180,
    projectile: 'katalog', projSpeed: 7.5,
    colors: ['#e879f9', '#f472b6'],
    lines: ['Chci mluvit s vedoucím!', 'Napíšu recenzi!', 'To je skandál!'],
    deathLines: ['Jedna hvězdička!', 'Stěžovat si budu!']
  },
  duchodce: {
    name: 'Důchodce se sedátkem',
    hp: 8, speed: 1.6, r: 0.42, dmg: 27, reach: 0.8, windup: 0.7, cooldown: 1.4, score: 200,
    projectile: 'sedatko', projSpeed: 6, throwChance: 0.35, kbResist: 0.6,
    colors: ['#78716c'],
    lines: ['Máte tohle sedátko?', 'Za mých časů...', 'Já tu byl první!'],
    deathLines: ['Moje sedátko!', 'Mladej, počkej!']
  },
  inspektor: {
    name: 'Inspektor z centrály',
    hp: 50, speed: 2.1, r: 0.6, dmg: 30, reach: 1.0, windup: 0.75, cooldown: 1.0, score: 2000,
    boss: true, scale: 1.55, kbResist: 0.25, charge: true, chargeSpeed: 10, chargeMin: 3, chargeMax: 8,
    colors: ['#1e293b'],
    lines: ['Kontrola z centrály!', 'Kde máte výkazy?!'],
    deathLines: ['Tohle bude v reportu!']
  },

  // ---------- další běžní nepřátelé ----------
  gangster: {
    name: 'Týpek se zlatým řetězem',
    hp: 10, speed: 1.9, r: 0.5, dmg: 28, reach: 0.8, windup: 0.55, cooldown: 1.2, score: 250,
    kbResist: 0.45, charge: true, chargeSpeed: 8.5, chargeMin: 2.5, chargeMax: 5.5, chargeShout: 'Uhni, kámo!',
    colors: ['#111827'],
    lines: ['Co čumíš?', 'Máš problém, kámo?', 'Tohle je moje prodejna!'],
    deathLines: ['Řetěz mi nesahej!', 'Ty vole…']
  },
  chodik: {
    name: 'Důchodce s chodítkem',
    hp: 7, speed: 1.0, r: 0.45, dmg: 28, reach: 0.9, windup: 0.6, cooldown: 1.4, score: 180,
    kbResist: 0.15, sprinter: true,
    colors: ['#a8a29e'],
    lines: ['Uhni, mladej!', 'Já mám přednost!', 'Kde jsou tu lavičky?'],
    deathLines: ['Moje kyčel!', 'Zavolám vnukovi!']
  },
  parta: {
    name: 'Parta v teplákovkách',
    hp: 12, speed: 2.1, r: 0.5, dmg: 25, reach: 0.8, windup: 0.5, cooldown: 1.2, score: 220,
    kbResist: 0.5, group: true,
    colors: ['#7c3aed', '#0f766e', '#b91c1c', '#1d4ed8', '#15803d'],
    lines: ['More, to proč není zadarmo?', 'Na něj!'],
    deathLines: ['Au, more!', 'Moje tepláky!']
  },
  ochranka: {
    name: 'Ochranka',
    hp: 6, speed: 2.9, r: 0.42, dmg: 25, reach: 0.75, windup: 0.4, cooldown: 0.9, score: 150,
    colors: ['#0f172a'],
    lines: ['Pane, pojďte s námi.', 'Ochranka!'],
    deathLines: ['Potřebuju posily…']
  },

  // ---------- bossové (střídají se každou 5. vlnu) ----------
  obkladac: {
    name: 'Mistr obkladač',
    hp: 110, speed: 1.8, r: 0.65, dmg: 32, reach: 1.0, windup: 0.6, cooldown: 0.8, score: 3000,
    boss: true, bossAi: true, scale: 1.6, kbResist: 0.2, atkCd: 2.2,
    attacks: ['tileFan', 'tileFan', 'glue'],
    colors: ['#1d4ed8'],
    lines: ['Tohle je špatně vyspárované!', 'Lepidlo do každé spáry!'],
    deathLines: ['Spáry… nedodělaný…']
  },
  reklamace: {
    name: 'Paní Reklamace',
    hp: 120, speed: 2.0, r: 0.6, dmg: 32, reach: 1.4, windup: 0.5, cooldown: 0.8, score: 3500,
    boss: true, bossAi: true, scale: 1.55, kbResist: 0.25, atkCd: 2.0,
    attacks: ['shockwave', 'summon', 'shockwave'],
    colors: ['#be185d'],
    lines: ['Já si to reklamuju CELÉ!', 'VEDOUCÍHO!!!'],
    deathLines: ['Ještě si na vás stěžovat budu!']
  },
  instalater: {
    name: 'Havarijní instalatér',
    hp: 140, speed: 2.2, r: 0.62, dmg: 35, reach: 1.1, windup: 0.55, cooldown: 0.8, score: 4000,
    boss: true, bossAi: true, scale: 1.6, kbResist: 0.2, atkCd: 2.0,
    attacks: ['spin', 'geysers', 'geysers'],
    colors: ['#dc2626'],
    lines: ['Kdo tu zase ucpal odpad?!', 'Prasklá trubka!'],
    deathLines: ['Zavřete hlavní ventil…']
  },
  robovana: {
    name: 'Robo-vana 3000',
    hp: 160, speed: 2.0, r: 0.8, dmg: 36, reach: 1.0, windup: 0.5, cooldown: 0.8, score: 5000,
    boss: true, bossAi: true, scale: 1, kbResist: 0.1, atkCd: 1.8, foam: true, custom: 'robovana',
    attacks: ['ram', 'spray', 'ram'],
    colors: ['#f8fafc'],
    lines: ['SYSTÉM: NAPOUŠTÍM.', 'CHYBA 404: TRPĚLIVOST.'],
    deathLines: ['VYPOUŠTÍM… VODU…']
  },
  reditel: {
    name: 'Generální ředitel',
    hp: 200, speed: 2.3, r: 0.62, dmg: 40, reach: 1.0, windup: 0.5, cooldown: 0.8, score: 8000,
    boss: true, bossAi: true, scale: 1.65, kbResist: 0.15, atkCd: 2.0, phase2: true,
    attacks: ['burst', 'security', 'burst'],
    attacks2: ['burst', 'teleport', 'teleport', 'security'],
    colors: ['#ca8a04'],
    lines: ['Kdo tady vede tenhle chaos?!', 'Jste propuštěn!'],
    deathLines: ['Zlatý padák… prosím…']
  }
};

export const BOSS_ORDER = ['inspektor', 'obkladac', 'reklamace', 'instalater', 'robovana', 'reditel'];

export function createEnemy(type, x, y, wave) {
  const def = ENEMY_TYPES[type];
  let hpScale = 1 + (wave - 1) * 0.12;
  if (def.boss) {
    // bossové: mírný růst s vlnou + silnější v každém dalším kole střídání
    const cycle = Math.floor((wave / 5 - 1) / BOSS_ORDER.length);
    hpScale = (1 + (wave - 1) * 0.08) * (1 + Math.max(0, cycle) * 0.6);
  }
  const hp = Math.ceil(def.hp * hpScale);
  const e = {
    type, def, x, y,
    r: def.r,
    hp, maxHp: hp,
    speed: def.speed * (1 + Math.min(0.35, (wave - 1) * 0.025)) * (0.9 + Math.random() * 0.2),
    color: def.colors[Math.floor(Math.random() * def.colors.length)],
    state: 'chase',
    timer: 0,
    attackKind: 'melee',
    chargeCd: 3,
    chargeX: 0, chargeY: 0, chargeHit: false,
    kbx: 0, kby: 0,
    flash: 0,
    swing: 0,
    walk: Math.random() * 6,
    moving: false,
    faceX: 0, faceY: 1,
    strafe: Math.random() < 0.5 ? 1 : -1,
    dead: false,
    deadTimer: 0,
    speech: '',
    speechTimer: 0,
    scripted: false
  };
  if (Math.random() < 0.45 || def.boss) {
    e.speech = def.lines[Math.floor(Math.random() * def.lines.length)];
    e.speechTimer = 2;
  }
  return e;
}

export function startWindup(e, kind, time) {
  e.state = 'windup';
  e.attackKind = kind;
  e.timer = time;
  playSound('windup');
}

export function walkToward(e, dirX, dirY, speed, dt) {
  // zaseknutý nepřítel chvíli uhýbá bokem, aby se vymotal ze dveří / z davu
  if (e.sideT > 0) {
    e.sideT -= dt;
    let sx = dirX * 0.35 - dirY * e.sideS, sy = dirY * 0.35 + dirX * e.sideS;
    const l = Math.hypot(sx, sy) || 1;
    dirX = sx / l; dirY = sy / l;
  }
  if (e.ghostT > 0) e.ghostT -= dt;
  const ox = e.x, oy = e.y;
  const res = moveEntity(e, dirX * speed * dt, dirY * speed * dt, e.r * 0.95);
  const moved = Math.hypot(e.x - ox, e.y - oy);
  if (speed > 0.3 && moved < speed * dt * 0.3) {
    e.blockT = (e.blockT || 0) + dt;
    if (e.blockT > 0.45) { e.blockT = 0; e.sideT = 0.5; e.sideS = e.sideS === 1 ? -1 : 1; e.ghostT = 1.2; }
  } else {
    e.blockT = Math.max(0, (e.blockT || 0) - dt * 0.5);
  }
  // přešlapování na místě (směr se střídá tam a zpět): kontrola posunu za 0,9 s
  e.chkT = (e.chkT || 0) + dt;
  if (e.chkX === undefined) { e.chkX = e.x; e.chkY = e.y; }
  if (e.chkT > 0.9) {
    if (speed > 0.3 && Math.hypot(e.x - e.chkX, e.y - e.chkY) < speed * e.chkT * 0.2 && !(e.sideT > 0)) {
      e.sideT = 0.6; e.sideS = e.sideS === 1 ? -1 : 1; e.ghostT = 1.2;
    }
    e.chkT = 0; e.chkX = e.x; e.chkY = e.y;
  }
  e.moving = res.movedX || res.movedY;
  if (e.moving) e.walk += dt * 10;
}

export function chaseDir(e, p, d) {
  if (d < 3.5 && hasLineOfSight(e.x, e.y, p.x, p.y)) {
    return { x: (p.x - e.x) / d, y: (p.y - e.y) / d };
  }
  return flowDirection(e.x, e.y, sizeClass(e.r * 0.95)) || { x: (p.x - e.x) / (d || 1), y: (p.y - e.y) / (d || 1) };
}

export function updateEnemies(dt) {
  const p = G.player;
  for (const e of G.enemies) {
    e.flash = Math.max(0, e.flash - dt);
    e.swing = Math.max(0, e.swing - dt);
    if (e.speechTimer > 0) { e.speechTimer -= dt; if (e.speechTimer <= 0) e.speech = ''; }

    // odhození
    if (Math.abs(e.kbx) + Math.abs(e.kby) > 0.05) {
      moveEntity(e, e.kbx * dt, e.kby * dt, e.r * 0.95);
      const decay = Math.max(0, 1 - dt * 9);
      e.kbx *= decay;
      e.kby *= decay;
    }

    if (e.dead) { e.deadTimer += dt; continue; }
    // parta na sebe pořád pokřikuje
    if (e.def.group && G.mode === 'play' && !e.speech && Math.random() < dt * 0.18) {
      e.speech = e.def.lines[Math.floor(Math.random() * e.def.lines.length)];
      e.speechTimer = 1.6;
    }
    if (e.scripted || G.mode !== 'play') { e.moving = false; continue; }

    const dx = p.x - e.x, dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const def = e.def;
    if (def.bossAi) { updateBoss(e, p, d, dt); continue; }
    // důchodce s chodítkem občas nečekaně zrychlí
    if (def.sprinter) {
      if (e.sprint > 0) e.sprint -= dt;
      else if (e.state === 'chase' && d < 8 && Math.random() < dt * 0.3) {
        e.sprint = 1.3;
        e.speech = 'Uhni, mladej!';
        e.speechTimer = 1.2;
      }
    }
    const spd = e.speed * (e.sprint > 0 ? 3.2 : 1);
    e.chargeCd -= dt;

    if (e.state === 'chase') {
      e.moving = false;
      if (def.ranged) {
        const los = d < def.keep + 2 && hasLineOfSight(e.x, e.y, p.x, p.y);
        if (los && d > def.keep - 1.5 && Math.random() < dt * 1.5) {
          startWindup(e, 'throw', def.windup);
        } else if (los && d < def.keep - 1) {
          walkToward(e, -dx / d, -dy / d, e.speed * 0.8, dt);
        } else if (los && d <= def.keep + 0.5) {
          walkToward(e, (-dy / d) * e.strafe, (dx / d) * e.strafe, e.speed * 0.6, dt);
          if (!e.moving) e.strafe *= -1;
        } else {
          const dir = chaseDir(e, p, d);
          walkToward(e, dir.x, dir.y, e.speed, dt);
        }
      } else {
        if (d < def.reach + e.r + p.r) {
          startWindup(e, 'melee', def.windup);
        } else if (def.charge && e.chargeCd <= 0 && d > def.chargeMin && d < def.chargeMax && hasLineOfSight(e.x, e.y, p.x, p.y)) {
          startWindup(e, 'charge', 0.8);
          e.speech = def.chargeShout || 'Z cesty!';
          e.speechTimer = 1;
        } else if (def.throwChance && d > 3 && d < 6.5 && Math.random() < dt * def.throwChance &&
                   hasLineOfSight(e.x, e.y, p.x, p.y)) {
          startWindup(e, 'throw', 0.6);
        } else {
          const dir = chaseDir(e, p, d);
          walkToward(e, dir.x, dir.y, spd, dt);
        }
      }
      e.faceX = dx / d; e.faceY = dy / d;
    } else if (e.state === 'windup') {
      e.moving = false;
      e.faceX = dx / d; e.faceY = dy / d;
      e.timer -= dt;
      if (e.timer <= 0) executeAttack(e, p, d);
    } else if (e.state === 'charge') {
      e.timer -= dt;
      const res = moveEntity(e, e.chargeX * def.chargeSpeed * dt, e.chargeY * def.chargeSpeed * dt, e.r * 0.95);
      e.moving = true;
      e.walk += dt * 20;
      if (Math.random() < 0.5) spawnParticles(e.x, e.y, '#94a3b8', 1, 1);
      if (!e.chargeHit && Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r + 0.2) {
        hurtPlayer(def.dmg, e.x, e.y);
        e.chargeHit = true;
      }
      if (e.timer <= 0 || (!res.movedX && !res.movedY)) {
        e.state = 'recover';
        e.timer = 1.0;
        e.chargeCd = 4 + Math.random() * 2;
      }
    } else if (e.state === 'recover') {
      e.moving = false;
      e.timer -= dt;
      if (e.timer <= 0) e.state = 'chase';
    }
  }

  // rozestupy mezi zákazníky a od hráče
  const alive = G.enemies.filter(e => !e.dead && !e.hidden);
  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    for (let j = i + 1; j < alive.length; j++) {
      const b = alive[j];
      // zaseknutí se mohou chvíli protáhnout davem (jinak se ucpou dveře)
      if (a.ghostT > 0 || b.ghostT > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + b.r;
      if (d < min && d > 0.0001) {
        const push = (min - d) / 2;
        moveEntity(a, (-dx / d) * push, (-dy / d) * push, a.r * 0.95);
        moveEntity(b, (dx / d) * push, (dy / d) * push, b.r * 0.95);
      }
    }
    if (G.mode === 'play' && !a.scripted) {
      const dx = a.x - p.x, dy = a.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = a.r + p.r;
      if (d < min && d > 0.0001) moveEntity(a, (dx / d) * (min - d), (dy / d) * (min - d), a.r * 0.95);
    }
  }

  // uklidit mrtvé po chvíli
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    if (G.enemies[i].dead && G.enemies[i].deadTimer > 2.5) G.enemies.splice(i, 1);
  }
}

function executeAttack(e, p, d) {
  const def = e.def;
  e.swing = 0.2;
  if (e.attackKind === 'melee') {
    if (d < def.reach + e.r + p.r + 0.4) hurtPlayer(def.dmg, e.x, e.y);
    e.state = 'recover';
    e.timer = def.cooldown;
  } else if (e.attackKind === 'throw') {
    const dirX = (p.x - e.x) / d, dirY = (p.y - e.y) / d;
    spawnProjectile({
      x: e.x + dirX * 0.4, y: e.y + dirY * 0.4,
      vx: dirX * def.projSpeed, vy: dirY * def.projSpeed,
      life: 1.6, dmg: def.dmg, kind: def.projectile, enemy: true, radius: 0.28
    });
    playSound('throw');
    e.state = 'recover';
    e.timer = def.ranged ? def.cooldown : 1.0;
  } else if (e.attackKind === 'charge') {
    e.state = 'charge';
    e.timer = 0.7;
    e.chargeX = (p.x - e.x) / d;
    e.chargeY = (p.y - e.y) / d;
    e.chargeHit = false;
  }
}

export function aliveCount() {
  let n = 0;
  for (const e of G.enemies) if (!e.dead) n++;
  return n;
}

export function findSpawnPosition(points, player) {
  const total = points.reduce((s, p) => s + p.weight, 0);
  for (let attempt = 0; attempt < 10; attempt++) {
    let r = Math.random() * total;
    let pick = points[0];
    for (const sp of points) { r -= sp.weight; if (r <= 0) { pick = sp; break; } }
    const x = pick.x + (Math.random() - 0.5) * 1.2;
    const y = pick.y + (Math.random() - 0.5) * 0.6;
    if (collides(x, y, 0.42)) continue;
    if (Math.hypot(x - player.x, y - player.y) < 4) continue;
    return { x, y, name: pick.name };
  }
  return null;
}
