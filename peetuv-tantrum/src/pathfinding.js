// Mřížka pro hledání cesty: BFS "flow field" od hráče, každý nepřítel jde po klesající vzdálenosti.
import { MAP_W, MAP_H } from './map.js';
import { collides } from './physics.js';

const CELL = 0.25;
const GW = Math.ceil(MAP_W / CELL);
const GH = Math.ceil(MAP_H / CELL);
const N = GW * GH;

let walkable = null;
const dist = new Int32Array(N);
const queue = new Int32Array(N);

const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1]
];

function cellX(x) { return Math.max(0, Math.min(GW - 1, Math.floor(x / CELL))); }
function cellY(y) { return Math.max(0, Math.min(GH - 1, Math.floor(y / CELL))); }

export function initGrid() {
  walkable = new Uint8Array(N);
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const cx = (gx + 0.5) * CELL;
      const cy = (gy + 0.5) * CELL;
      walkable[gy * GW + gx] = collides(cx, cy, 0.37) ? 0 : 1;
    }
  }
}

function canStep(gx, gy, dx, dy) {
  const nx = gx + dx, ny = gy + dy;
  if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) return false;
  if (!walkable[ny * GW + nx]) return false;
  // u diagonály nesmí řezat roh
  if (dx !== 0 && dy !== 0) {
    if (!walkable[gy * GW + nx] || !walkable[ny * GW + gx]) return false;
  }
  return true;
}

export function updateField(tx, ty) {
  dist.fill(-1);
  let sx = cellX(tx), sy = cellY(ty);
  if (!walkable[sy * GW + sx]) {
    // hráč stojí u zdi – najdi nejbližší průchozí buňku
    let found = false;
    for (let r = 1; r <= 4 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          const nx = sx + dx, ny = sy + dy;
          if (nx >= 0 && ny >= 0 && nx < GW && ny < GH && walkable[ny * GW + nx]) {
            sx = nx; sy = ny; found = true;
          }
        }
      }
    }
    if (!found) return;
  }
  let head = 0, tail = 0;
  const start = sy * GW + sx;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const c = queue[head++];
    const gx = c % GW, gy = (c / GW) | 0;
    for (const [dx, dy] of DIRS) {
      if (!canStep(gx, gy, dx, dy)) continue;
      const n = (gy + dy) * GW + gx + dx;
      if (dist[n] !== -1) continue;
      dist[n] = dist[c] + 1;
      queue[tail++] = n;
    }
  }
}

// Směr, kterým má nepřítel jít k hráči (nebo null, když je v cílové buňce / mimo mapu)
export function flowDirection(x, y) {
  const gx = cellX(x), gy = cellY(y);
  const c = gy * GW + gx;
  let best = -1;
  let bestD = dist[c] >= 0 ? dist[c] : Infinity;
  if (bestD === 0) return null;
  for (const [dx, dy] of DIRS) {
    if (!canStep(gx, gy, dx, dy)) continue;
    const n = (gy + dy) * GW + gx + dx;
    if (dist[n] >= 0 && dist[n] < bestD) { bestD = dist[n]; best = n; }
  }
  if (best < 0) return null;
  const tx = ((best % GW) + 0.5) * CELL;
  const ty = (((best / GW) | 0) + 0.5) * CELL;
  const vx = tx - x, vy = ty - y;
  const l = Math.hypot(vx, vy) || 1;
  return { x: vx / l, y: vy / l };
}
