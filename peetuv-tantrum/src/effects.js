import { G } from './state.js';
import { LOW_FX } from './device.js';

export function spawnParticles(x, y, color, count = 12, power = 4) {
  if (LOW_FX) count = Math.ceil(count / 2);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1 + Math.random() * power;
    G.particles.push({
      x, y,
      z: 10 + Math.random() * 20,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      vz: 30 + Math.random() * 60,
      color,
      size: 2.5 + Math.random() * 2.5,
      life: 0.45 + Math.random() * 0.4
    });
  }
}

export function addText(x, y, text, color = '#ffd230', size = 14) {
  G.texts.push({ x, y, z: 50, text, color, size, life: 1.2 });
}

export function shake(amount) {
  G.shake = Math.max(G.shake, amount);
}

export function updateEffects(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vz -= 220 * dt;
    if (p.z < 0) { p.z = 0; p.vx *= 0.8; p.vy *= 0.8; p.vz = 0; }
    p.life -= dt;
    if (p.life <= 0) G.particles.splice(i, 1);
  }
  for (let i = G.texts.length - 1; i >= 0; i--) {
    const t = G.texts[i];
    t.z += 28 * dt;
    t.life -= dt;
    if (t.life <= 0) G.texts.splice(i, 1);
  }
  for (let i = G.beams.length - 1; i >= 0; i--) {
    G.beams[i].life -= dt;
    if (G.beams[i].life <= 0) G.beams.splice(i, 1);
  }
  for (let i = G.slashes.length - 1; i >= 0; i--) {
    G.slashes[i].life -= dt;
    if (G.slashes[i].life <= 0) G.slashes.splice(i, 1);
  }
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 40);
  if (G.particles.length > 400) G.particles.splice(0, G.particles.length - 400);
}
