// Peet
import { G } from './state.js';
import { PLAYER_START } from './map.js';
import { moveEntity } from './physics.js';
import { input, isDown } from './input.js';
import { meleeAttack, fireLaser, spawnProjectile } from './combat.js';
import { playSound } from './audio.js';
import { spawnParticles } from './effects.js';

export function createPlayer() {
  return {
    x: PLAYER_START.x,
    y: PLAYER_START.y,
    r: 0.5,
    hp: 100,
    maxHp: 100,
    speed: 5.2,
    faceX: 0,
    faceY: 1,
    moving: false,
    walk: 0,
    kbx: 0,
    kby: 0,
    // útok
    dmg: 2,
    range: 1.7,
    attackRate: 0.34,
    attackCd: 0,
    swing: 0,
    throwCount: 1,
    // úskok
    dashCd: 0,
    dashTime: 0,
    dashX: 0,
    dashY: 0,
    dashRate: 0.9,
    // obrana
    invuln: 0,
    hurtFlash: 0,
    armor: 1,
    lifesteal: 0,
    // zuřivost a laser
    rage: 0,
    rageMul: 1,
    laserMul: 1,
    duckAngle: 0,
    // zbraně získané při vylepšení (na začátku jen štětka)
    hasWc: false,
    hasDuck: false,
    hasLaser: false,
    // skill: vrh záchodu
    wcCd: 1.5,
    wcRate: 3.2,
    wcDmg: 4,
    wcRadius: 1.5,
    wcCount: 1,
    // skill: obíhající kachnička
    duckCount: 1,
    duckDmg: 2,
    duckRadius: 1.7,
    duckSpeed: 3.2,
    // vzhled
    tantrum: false,
    scale: 1
  };
}

// Ruční máchnutí štětkou: úder zblízka + každé máchnutí zároveň vyhodí štětku
export function tryAttack(p) {
  if (p.attackCd > 0 || G.mode !== 'play') return;
  p.attackCd = p.attackRate;
  p.swing = 0.22;
  G.slashes.push({ x: p.x, y: p.y, fx: p.faceX, fy: p.faceY, r: p.range, life: 0.16, maxLife: 0.16 });
  playSound('swing');
  meleeAttack(p);
  const base = Math.atan2(p.faceY, p.faceX);
  for (let i = 0; i < p.throwCount; i++) {
    const a = base + (i - (p.throwCount - 1) / 2) * 0.2;
    spawnProjectile({
      x: p.x + Math.cos(a) * 0.5,
      y: p.y + Math.sin(a) * 0.5,
      vx: Math.cos(a) * 13,
      vy: Math.sin(a) * 13,
      life: 0.75,
      dmg: p.dmg,
      kind: 'stetka'
    });
  }
}

export function tryLaser(p) {
  if (G.mode !== 'play' || !p.hasLaser || p.rage < 100) return;
  p.rage = 0;
  fireLaser(p);
}

export function tryDash(p) {
  if (G.mode !== 'play' || p.dashCd > 0) return;
  let { x: dx, y: dy } = moveInput();
  if (dx === 0 && dy === 0) { dx = p.faceX; dy = p.faceY; }
  p.dashX = dx;
  p.dashY = dy;
  p.dashTime = 0.17;
  p.dashCd = p.dashRate;
  p.invuln = Math.max(p.invuln, 0.28);
  playSound('dash');
  spawnParticles(p.x, p.y, '#94a3b8', 8, 2);
}

// nejbližší živý nepřítel v dosahu (automatické míření na dotyk)
function nearestTarget(p, maxD = 8) {
  let best = null, bd = maxD * maxD;
  for (const e of G.enemies) {
    if (e.dead || e.hidden || e.scripted) continue;
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// WASD je vztažené k obrazovce (W = nahoru na obrazovce)
function moveInput() {
  // dotykový joystick: směr na obrazovce převedený do světa
  const j = input.joy;
  if (input.touchMode && j.mag > 0.18) {
    const wx = j.x + 2 * j.y, wy = 2 * j.y - j.x;
    const l = Math.hypot(wx, wy);
    if (l > 0) return { x: wx / l, y: wy / l };
  }
  let ix = 0, iy = 0;
  if (isDown('KeyW', 'ArrowUp')) { ix -= 1; iy -= 1; }
  if (isDown('KeyS', 'ArrowDown')) { ix += 1; iy += 1; }
  if (isDown('KeyA', 'ArrowLeft')) { ix -= 1; iy += 1; }
  if (isDown('KeyD', 'ArrowRight')) { ix += 1; iy -= 1; }
  const l = Math.hypot(ix, iy);
  return l > 0 ? { x: ix / l, y: iy / l } : { x: 0, y: 0 };
}

export function updatePlayer(p, dt, aim) {
  p.duckAngle += dt * 4.5;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);

  if (G.mode !== 'play') return;

  if (p.hasLaser) p.rage = Math.min(100, p.rage + dt * 2.5 * p.rageMul);

  // pohyb
  const mv = moveInput();
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.dashTime > 0) {
    p.dashTime -= dt;
    moveEntity(p, p.dashX * 17 * dt, p.dashY * 17 * dt, p.r);
  } else if (p.moving) {
    const js = input.touchMode && input.joy.mag > 0 ? Math.min(1, 0.4 + input.joy.mag) : 1;
    const sp = p.speed * (p.slowMul ?? 1) * js;
    moveEntity(p, mv.x * sp * dt, mv.y * sp * dt, p.r);
    p.walk += dt * 12;
  }
  // odhození po zásahu
  if (Math.abs(p.kbx) + Math.abs(p.kby) > 0.05) {
    moveEntity(p, p.kbx * dt, p.kby * dt, p.r);
    const decay = Math.max(0, 1 - dt * 10);
    p.kbx *= decay;
    p.kby *= decay;
  }

  // míření: myš, jinak směr pohybu
  if (input.mouseActive && aim) {
    const dx = aim.x - p.x, dy = aim.y - p.y;
    const l = Math.hypot(dx, dy);
    if (l > 0.2) { p.faceX = dx / l; p.faceY = dy / l; }
  } else if (input.touchMode && input.touchAttack && (p._tgt = nearestTarget(p))) {
    // na mobilu míří máchání samo na nejbližšího nepřítele
    const t = p._tgt;
    const dx = t.x - p.x, dy = t.y - p.y, l = Math.hypot(dx, dy) || 1;
    p.faceX = dx / l; p.faceY = dy / l;
  } else if (p.moving) {
    p.faceX = mv.x;
    p.faceY = mv.y;
  }

  // držené tlačítko = mlátí pořád dokola
  if (input.attackHeld || input.touchAttack || isDown('Space', 'KeyJ')) tryAttack(p);
}
