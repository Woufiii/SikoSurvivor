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
  set('timer', fmtTime(G.runTime || 0));
  set('timer-box', G.mode === 'menu' ? 'menu' : '', 'className');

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

export function showMenu(onStart, onBoard) {
  showOverlay(`
    <div class="title-logo"><small>SIKO SURVIVOR:</small><br><span>ANGRY PEET</span></div>
    <p class="tag">Arkádová mlátička z prodejny SIKO Koupelny</p>
    <div class="menu-btns">
      <button class="btn" id="start-btn">▶ Spustit hru</button>
      <button class="btn ghost" id="board-btn">🏆 Žebříček</button>
    </div>
    <details class="controls"><summary>Ovládání</summary>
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
    </details>
  `);
  $('start-btn').addEventListener('click', onStart);
  $('board-btn').addEventListener('click', onBoard);
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function boardTable(res, highlight) {
  if (!res.rows.length) return '<p class="board-empty">Zatím nikdo. Buď první!</p>';
  let marked = false;
  const rows = res.rows.map((r, i) => {
    const me = !marked && highlight && r.name === highlight.name && r.score === highlight.score;
    if (me) marked = true;
    const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
    return `<tr class="${me ? 'me' : ''}"><td>${medal}</td><td class="nm">${esc(r.name)}</td><td>${Number(r.score).toLocaleString('cs-CZ')}</td><td>${Number(r.wave) || '–'}</td></tr>`;
  }).join('');
  return `<table class="board"><thead><tr><th></th><th>Jméno</th><th>Skóre</th><th>Vlna</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function boardNote(res) {
  if (res.error) return '<p class="board-note">⚠ Společný žebříček je teď nedostupný, ukazuju výsledky z tohoto zařízení.</p>';
  if (!res.online) return '<p class="board-note">Výsledky z tohoto zařízení.</p>';
  return '';
}

export async function showLeaderboard(fetchTop, onBack) {
  showOverlay(`<h1>🏆 ŽEBŘÍČEK</h1><p class="board-empty">Načítám…</p>`);
  const res = await fetchTop();
  showOverlay(`
    <h1>🏆 ŽEBŘÍČEK</h1>
    ${boardTable(res)}
    ${boardNote(res)}
    <button class="btn" id="back-btn">← Zpět do menu</button>
  `);
  $('back-btn').addEventListener('click', onBack);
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

export function showPause(onResume, onQuit) {
  showOverlay(`
    <h1>PAUZA</h1>
    <p>Peet se zhluboka nadechuje… Čas: <b>${fmtTime(G.runTime || 0)}</b></p>
    <div class="menu-btns">
      <button class="btn" id="resume-btn">Pokračovat</button>
      <button class="btn ghost" id="quit-btn">Ukončit hru</button>
    </div>
    <p class="board-note" id="quit-note"></p>
  `);
  $('resume-btn').addEventListener('click', onResume);
  // ukončení chce druhé potvrzení, ať se to nestane omylem
  let armed = false;
  $('quit-btn').addEventListener('click', () => {
    if (!armed) { armed = true; $('quit-btn').textContent = 'Opravdu ukončit?'; $('quit-note').textContent = 'Rozehraná hra se do žebříčku nezapíše.'; return; }
    onQuit();
  });
}

export function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export async function showGameOver(newBest, { onRestart, onMenu, qualifies, submit, lastName }) {
  const stats = `
    <h1>PEET TO ZABALIL</h1>
    <p class="story">Zákazníci vyhráli. Peet si jde sednout do Boss kanclu a dýchá do papírového sáčku.</p>
    <div class="stats-grid">
      <div><span>Vlna</span><b>${G.wave}</b></div>
      <div><span>Vyřízeno</span><b>${G.kills}</b></div>
      <div><span>Čas</span><b>${fmtTime(G.runTime || 0)}</b></div>
      <div><span>Skóre</span><b>${G.score.toLocaleString('cs-CZ')}</b></div>
    </div>`;
  const buttons = `<div class="menu-btns"><button class="btn" id="restart-btn">Další směna</button><button class="btn ghost" id="menu-btn">Menu</button></div>`;
  const wire = () => { $('restart-btn').addEventListener('click', onRestart); $('menu-btn').addEventListener('click', onMenu); };
  const score = G.score, wave = G.wave;
  showOverlay(`${stats}<p class="board-empty">Kontroluju žebříček…</p>`);
  const ok = await qualifies(score);
  if (G.mode !== 'gameover') return;
  if (!ok) {
    showOverlay(`${stats}<p class="best">${newBest ? '🏆 <b>Nový osobní rekord!</b> ' : ''}Do top 10 to tentokrát nestačilo.</p>${buttons}`);
    wire();
    return;
  }
  showOverlay(`${stats}
    <p class="tag">🏆 Jsi v top 10! Zapiš se do žebříčku:</p>
    <form id="name-form" class="name-form" autocomplete="off">
      <input id="name-input" maxlength="16" placeholder="Tvoje jméno" value="${esc(lastName())}" />
      <button class="btn" type="submit" id="save-btn">Uložit</button>
    </form>
    <div class="menu-btns"><button class="btn ghost" id="skip-btn">Neukládat</button></div>`);
  const inp = $('name-input');
  if (!input.touchMode) { inp.focus(); inp.select(); }
  $('skip-btn').addEventListener('click', () => { showOverlay(`${stats}${buttons}`); wire(); });
  $('name-form').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!inp.value.trim()) { inp.focus(); return; }
    $('save-btn').disabled = true;
    $('save-btn').textContent = 'Ukládám…';
    const res = await submit(inp.value, score, wave);
    if (G.mode !== 'gameover') return;
    showOverlay(`<h1>🏆 ŽEBŘÍČEK</h1>${boardTable(res, res.entry)}${boardNote(res)}${buttons}`);
    wire();
  });
}
