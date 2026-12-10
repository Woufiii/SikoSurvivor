import { solids, MAP_W, MAP_H } from './map.js';

// Kruh vs. obdélníkové překážky + hranice mapy
export function collides(nx, ny, radius = 0.44) {
  if (nx < 0.45 || nx > MAP_W - 0.55 || ny < 0.45 || ny > MAP_H - 0.55) return true;
  for (const s of solids) {
    const cx = Math.max(s.x, Math.min(nx, s.x + s.w));
    const cy = Math.max(s.y, Math.min(ny, s.y + s.h));
    const dx = nx - cx;
    const dy = ny - cy;
    if (dx * dx + dy * dy < radius * radius) return true;
  }
  return false;
}

// Pohyb po podkrocích, aby nikdo neproskočil tenkou zdí. Klouže podél zdí.
export function moveEntity(ent, dx, dy, radius = 0.44) {
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return { movedX: false, movedY: false };
  const steps = Math.max(1, Math.ceil(dist / 0.1));
  const sx = dx / steps;
  const sy = dy / steps;
  let movedX = false;
  let movedY = false;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0 && !collides(ent.x + sx, ent.y, radius)) { ent.x += sx; movedX = true; }
    if (sy !== 0 && !collides(ent.x, ent.y + sy, radius)) { ent.y += sy; movedY = true; }
  }
  return { movedX, movedY };
}

// Vrátí vzdálenost, na které paprsek narazí do zdi (nebo maxLen)
export function raycast(x, y, dirX, dirY, maxLen, step = 0.1) {
  for (let t = step; t <= maxLen; t += step) {
    if (collides(x + dirX * t, y + dirY * t, 0.06)) return t - step;
  }
  return maxLen;
}

export function hasLineOfSight(x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  if (d < 0.01) return true;
  return raycast(x1, y1, (x2 - x1) / d, (y2 - y1) / d, d, 0.15) >= d - 0.16;
}

// Vzdálenost bodu od úsečky
export function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / len2));
  return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
}
