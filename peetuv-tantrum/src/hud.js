// HUD a překryvná okna (DOM)
import { G } from './state.js';
import { remainingInWave } from './waves.js';
import { input } from './input.js';

const $ = id => document.getElementById(id);
const cache = {};

function set(id, value, prop = 'textContent') {
  const key = id + prop;
  if (cache[key] === value) return;
  cache[key] = value;
  if (prop === 'width') $(id).style.width = value;
  else $(id)[prop] = value;
}

export function updateHUD() {
  const p = G.player;
  if (!p) return;
  set('wave-val', G.wave > 0 ? String(G.wave) : '–');
  set('left-val', G.mode === 'play' ? String(remainingInWave()) : '–');
  set('score-val', G.score.toLocaleString('cs-CZ'));
  set('best-val', Math.max(G.best, G.score).toLocaleString('cs-CZ'));
  set('hp-bar', `${Math.max(0, (p.hp / p.maxHp) * 100)}%`, 'width');
  set('hp-text', `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`);
  set('rage-bar', `${p.hasLaser ? p.rage : 0}%`, 'width');
  const ready = p.hasLaser && p.rage >= 100;
  set('rage-text', !p.hasLaser ? '🔒 Kachní laser: poraz bosse' : ready ? (input.touchMode ? 'LASER PŘIPRAVEN! 🦆' : 'LASER PŘIPRAVEN! [E / pravé tl.]') : `Zuřivost ${Math.floor(p.rage)} %`);
  set('rage-wrap', ready ? 'bar rage ready' : 'bar rage', 'className');
  const mult = 1 + Math.min(4, Math.floor(G.combo / 5)) * 0.5;
  set('combo', G.combo >= 3 ? `KOMBO ×${G.combo}${mult > 1 ? ` (body ×${mult})` : ''}` : '');
  const dash = p.dashCd > 0 ? 'Úskok se dobíjí' : 'Úskok připraven';
  const wc = G.mode === 'play' && p.hasWc ? ` · 🚽 za ${Math.max(0, p.wcCd).toFixed(1)} s` : '';
  set('dash-ind', dash + wc);

  // banner
  const b = $('banner');
  if (G.banner && G.banner.life > 0) {
    set('banner-title', G.banner.text);
    set('banner-sub', G.banner.sub || '');
    b.classList.remove('hidden');
    b.style.opacity = String(Math.min(1, G.banner.life * 2));
  } else {
    b.classList.add('hidden');
  }
}

export function showOverlay(html) {
  $('modal-box').innerHTML = html;
  $('overlay').classList.remove('hidden');
}

export function hideOverlay() {
  $('overlay').classList.add('hidden');
}

export function showMenu(onStart) {
  showOverlay(`
    <h1>PEETŮV TANTRUM</h1>
    <p class="tag">Arkádová mlátička z prodejny SIKO Koupelny</p>
    <p>Peet stojí u žlutého pultu. Pak přijde důchodce se špinavým WC sedátkem a Peetovi
    ruplo v kouli. Vyřiď vlnu za vlnou reklamujících zákazníků, řemeslníků i lidí, co chtějí
    mluvit s vedoucím. Každá pátá vlna: <b>inspektor z centrály</b>.</p>
    ${input.touchMode ? `<div class="keys touch-keys">
      <div><b>Levý palec</b> joystick, pohyb</div>
      <div><b>🪠 / pravá půlka</b> držet = máchání, míří samo</div>
      <div><b>💨</b> úskok</div>
      <div><b>🦆</b> kachní laser (po bossovi)</div>
      <div><b>⏸</b> pauza, <b>⛶</b> celá obrazovka</div>
      <div><b>Tip:</b> hraj na šířku</div>
    </div>` : `<div class="keys">
      <div><b>WASD / šipky</b> pohyb</div>
      <div><b>Myš</b> míření</div>
      <div><b>Levé tl. / mezerník</b> máchnutí + hod štětky</div>
      <div><b>Shift</b> úskok</div>
      <div><b>E / pravé tl.</b> kachní laser (po bossovi)</div>
      <div><b>Vylepšení:</b> vrh záchodu 🚽</div>
      <div><b>Vylepšení:</b> obíhající kachnička 🦆</div>
      <div><b>P / Esc</b> pauza</div>
      <div><b>M</b> zvuk</div>
    </div>`}
    <p class="best">Rekord: <b>${G.best.toLocaleString('cs-CZ')}</b> bodů</p>
    <button class="btn" id="start-btn">Zahájit směnu</button>
  `);
  $('start-btn').addEventListener('click', onStart);
}

export function showUpgrades(choices, onPick, bonus = false) {
  const cards = choices.map((u, i) => {
    const lvl = (G.upgradesTaken[u.id] || 0) + 1;
    return `<button class="card${u.weapon ? ' weapon' : ''}" data-i="${i}">
      <span class="num">${i + 1}</span>
      <span class="icon">${u.icon}</span>
      <span class="name">${u.name}</span>
      <span class="desc">${u.desc}</span>
      <span class="lvl">${u.weapon ? 'NOVÁ ZBRAŇ' : `úroveň ${lvl} / ${u.max}`}</span>
    </button>`;
  }).join('');
  showOverlay(`
    <h1>${bonus ? 'BONUS ZA BOSSE' : `VLNA ${G.wave} VYŘÍZENA`}</h1>
    <p>${bonus ? 'Boss poražen, vyber si ještě jedno vylepšení' : 'Pauza na kafe. Vyber si jedno vylepšení'} ${input.touchMode ? '(ťukni na kartu)' : '(klik nebo klávesa 1–3)'}:</p>
    <div class="cards">${cards}</div>
  `);
  document.querySelectorAll('.card').forEach(el => {
    el.addEventListener('click', () => onPick(Number(el.dataset.i)));
  });
}

export function showPause(onResume) {
  showOverlay(`
    <h1>PAUZA</h1>
    <p>Peet se zhluboka nadechuje…</p>
    <button class="btn" id="resume-btn">Pokračovat</button>
  `);
  $('resume-btn').addEventListener('click', onResume);
}

export function showGameOver(newBest, onRestart) {
  showOverlay(`
    <h1>PEET TO ZABALIL</h1>
    <p>Zákazníci vyhráli. Peet si jde sednout do Boss kanclu a dýchá do papírového sáčku.</p>
    <div class="stats-grid">
      <div><span>Vlna</span><b>${G.wave}</b></div>
      <div><span>Vyřízeno</span><b>${G.kills}</b></div>
      <div><span>Skóre</span><b>${G.score.toLocaleString('cs-CZ')}</b></div>
    </div>
    <p class="best">${newBest ? '🏆 <b>Nový rekord!</b>' : `Rekord: <b>${G.best.toLocaleString('cs-CZ')}</b>`}</p>
    <button class="btn" id="restart-btn">Další směna</button>
  `);
  $('restart-btn').addEventListener('click', onRestart);
}
