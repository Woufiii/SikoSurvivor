// Vlny zákazníků
import { G } from './state.js';
import { spawnPoints } from './map.js';
import { createEnemy, aliveCount, findSpawnPosition, ENEMY_TYPES, BOSS_ORDER } from './enemies.js';
import { resetProps } from './combat.js';
import { playSound } from './audio.js';

function weightedPick(table) {
  const total = table.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [type, w] of table) { r -= w; if (r <= 0) return type; }
  return table[0][0];
}

export function buildWave(n) {
  const boss = n % 5 === 0;
  const count = boss ? 4 + n : 5 + Math.floor(n * 2.2);
  const table = [['zakaznik', 5]];
  if (n >= 2) table.push(['remeslnik', 3]);
  if (n >= 3) table.push(['karen', 2]);
  table.push(['duchodce', n >= 4 ? 2 : 1]);
  if (n >= 3) table.push(['chodik', 1.5]);
  if (n >= 4) table.push(['gangster', n >= 8 ? 2.5 : 1.5]);
  const queue = [];
  for (let i = 0; i < count; i++) queue.push(weightedPick(table));
  const bossType = boss ? bossForWave(n) : null;
  if (boss) queue.splice(2, 0, bossType);
  return {
    queue,
    total: queue.length,
    spawnTimer: 1.2,
    interval: Math.max(0.45, 1.6 - n * 0.09),
    maxAlive: Math.min(16, 4 + n),
    boss,
    bossType
  };
}

export function bossForWave(n) {
  const i = Math.floor(n / 5 - 1) % BOSS_ORDER.length;
  return BOSS_ORDER[i];
}

// `alreadySpawned` = kolik zákazníků z fronty už je na place (důchodce z intra)
export function startWave(n, alreadySpawned = 0) {
  G.wave = n;
  G.waveState = buildWave(n);
  G.waveState.queue.splice(0, alreadySpawned);
  if (n > 1) resetProps();
  G.mode = 'play';
  G.banner = { text: `VLNA ${n}`, sub: G.waveState.boss ? `Boss: ${ENEMY_TYPES[G.waveState.bossType].name}!` : 'Zákazníci se hrnou dovnitř', life: 2.2 };
  playSound('wave');
}

// Vrátí true, když je vlna vyčištěná
export function updateWave(dt) {
  const ws = G.waveState;
  if (!ws) return false;
  ws.spawnTimer -= dt;
  if (ws.queue.length > 0 && ws.spawnTimer <= 0 && aliveCount() < ws.maxAlive) {
    const pos = findSpawnPosition(spawnPoints, G.player);
    if (pos) {
      const type = ws.queue.shift();
      const en = createEnemy(type, pos.x, pos.y, G.wave);
      if (pos.name === 'wc' && !en.def.boss) {
        const lines = ['Pardon, bylo obsazeno!', 'Papír došel!', 'Já jen spláchnu…'];
        en.speech = lines[Math.floor(Math.random() * lines.length)];
        en.speechTimer = 2;
      }
      G.enemies.push(en);
      ws.spawnTimer = ws.interval * (0.6 + Math.random() * 0.8);
    } else {
      ws.spawnTimer = 0.3;
    }
  }
  return ws.queue.length === 0 && aliveCount() === 0;
}

export function remainingInWave() {
  const ws = G.waveState;
  return (ws ? ws.queue.length : 0) + aliveCount();
}
