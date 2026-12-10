import './style.css';
import { G, saveBest } from './state.js';
import { initRender, draw, updateCamera, screenToWorld } from './render.js';
import { initGrid, updateField, flowDirection } from './pathfinding.js';
import { setupInput, input } from './input.js';
import { initAudio, playSound, toggleMute } from './audio.js';
import { createPlayer, updatePlayer, tryLaser, tryDash } from './player.js';
import { createEnemy, updateEnemies } from './enemies.js';
import { updateProjectiles, updatePickups, resetProps } from './combat.js';
import { updateSkills } from './skills.js';
import { updateHazards } from './hazards.js';
import { createForklift, updateForklift } from './forklift.js';
import { createClerks, updateClerks } from './clerks.js';
import { startWave, updateWave } from './waves.js';
import { pickUpgrades } from './upgrades.js';
import { spawnParticles, addText, shake, updateEffects } from './effects.js';
import { updateHUD, showMenu, hideOverlay, showUpgrades, showPause, showGameOver, showLeaderboard } from './hud.js';
import { fetchTop, qualifies, submitScore, lastName } from './leaderboard.js';
import { PENSIONER_START, PENSIONER_TARGET } from './map.js';
import { setMusic, toggleMusic, musicOff } from './music.js';
import { setupTouch, updateTouchUI, enterFullscreen } from './touch.js';

const canvas = document.getElementById('game');
initRender(canvas);
initGrid();

let fieldTimer = 0;
let upgradeChoices = [];

// ---------- Průběh hry ----------
function newGame() {
  initAudio();
  G.runTime = 0;
  G.score = 0;
  G.kills = 0;
  G.combo = 0;
  G.comboTimer = 0;
  G.wave = 0;
  G.waveState = null;
  G.enemies = [];
  G.projectiles = [];
  G.particles = [];
  G.texts = [];
  G.pickups = [];
  G.beams = [];
  G.slashes = [];
  G.toilets = [];
  G.splashes = [];
  G.puddles = [];
  G.hazards = [];
  G.bonusPicks = 0;
  G.forklift = createForklift();
  G.clerks = createClerks();
  G.banner = null;
  G.upgradesTaken = {};
  G.player = createPlayer();
  resetProps();
  updateCamera(0, true);
  hideOverlay();
  startIntro();
}

function startIntro() {
  G.mode = 'intro';
  const e = createEnemy('duchodce', PENSIONER_START.x, PENSIONER_START.y, 1);
  e.scripted = true;
  e.speech = '';
  G.enemies.push(e);
  G.intro = { t: 0, pensioner: e, arrived: false };
  G.introSpeech = '';
}

function updateIntro(dt) {
  const it = G.intro;
  const e = it.pensioner;
  const p = G.player;
  if (!it.arrived) {
    const dx = PENSIONER_TARGET.x - e.x, dy = PENSIONER_TARGET.y - e.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.2) {
      e.x += (dx / d) * 2.4 * dt;
      e.y += (dy / d) * 2.4 * dt;
      e.moving = true;
      e.walk += dt * 10;
      e.faceX = dx / d; e.faceY = dy / d;
    } else {
      it.arrived = true;
    }
    return;
  }
  e.moving = false;
  e.faceX = p.x - e.x; e.faceY = p.y - e.y;
  it.t += dt;
  // dialog: děda Peeta postupně vytáčí, Peet odpovídá a rudne
  const SCRIPT = [
    [2.4, 'e', 'Dobrý den, mladej. Tohle WC sedátko jsem koupil u vás.'],
    [2.4, 'e', 'Používám ho jen dvacet let a už je nějaký… zažloutlý. 💩'],
    [1.6, 'p', 'Dobrý den… a máte účtenku?'],
    [2.4, 'e', 'Účtenku?! Vy si mě nepamatujete? Byl jsem tu v roce 2004!'],
    [2.4, 'e', 'Chci nové. Zadarmo. A slevu na příště. A kafe.'],
    [2.0, 'e', 'A pospěšte si, za deset minut mi jede autobus!'],
    [1.3, 'p', '…'],
    [1.2, 'e', 'No tak, mladej, nespěte!'],
    [1.4, 'g', 'Grrrr…']
  ];
  let acc = 0, line = null;
  for (const l of SCRIPT) { if (it.t < acc + l[0]) { line = l; break; } acc += l[0]; }
  if (line) {
    e.speech = line[1] === 'e' ? line[2] : '';
    e.speechTimer = 1;
    G.introSpeech = line[1] !== 'e' ? line[2] : '';
    // Peet rudne a roste s každou další větou
    if (line[1] === 'g') { p.scale = 1 + (it.t - acc) * 0.25; shake(4); }
    else p.scale = 1 + Math.min(0.08, it.t * 0.004);
  } else {
    // TANTRUM!
    G.introSpeech = '';
    p.tantrum = true;
    p.scale = 1.35;
    shake(20);
    playSound('tantrum');
    playSound('quack');
    spawnParticles(p.x, p.y, '#ff2a2a', 36, 6);
    addText(p.x, p.y, 'TANTRUM!!!', '#ff2a2a', 22);
    e.scripted = false;
    e.speech = 'Pomóóóc!';
    e.speechTimer = 1.5;
    G.intro = null;
    startWave(1, 1);
  }
}

function onWaveCleared() {
  G.mode = 'cleared';
  G.modeTimer = 1.6;
  const p = G.player;
  const heal = Math.round(p.maxHp * 0.2);
  p.hp = Math.min(p.maxHp, p.hp + heal);
  G.banner = { text: `VLNA ${G.wave} VYŘÍZENA`, sub: `Další prosím! (+${heal} zdraví)`, life: 1.6 };
  G.projectiles = G.projectiles.filter(pr => !pr.enemy);
  G.hazards = [];
  G.player.slowMul = 1;
  if (G.waveState && G.waveState.boss) G.bonusPicks = 1;
  playSound('clear');
}

function openUpgrades() {
  G.mode = 'upgrade';
  upgradeChoices = pickUpgrades(G.upgradesTaken, G.player);
  if (upgradeChoices.length === 0) { G.bonusPicks = 0; startWave(G.wave + 1); return; }
  showUpgrades(upgradeChoices, pickUpgrade, G.bonusRound);
}

function pickUpgrade(i) {
  if (G.mode !== 'upgrade') return;
  const u = upgradeChoices[i];
  if (!u) return;
  u.apply(G.player);
  G.upgradesTaken[u.id] = (G.upgradesTaken[u.id] || 0) + 1;
  hideOverlay();
  playSound('pickup');
  addText(G.player.x, G.player.y, `${u.icon} ${u.name}`, '#facc15', 16);
  if (G.bonusPicks > 0) {
    // odměna za bosse: ještě jedno vylepšení
    G.bonusPicks--;
    G.bonusRound = true;
    openUpgrades();
    return;
  }
  G.bonusRound = false;
  startWave(G.wave + 1);
}

function gameOver() {
  G.mode = 'gameover';
  G.modeTimer = 1.4;
  const p = G.player;
  p.tantrum = false;
  p.scale = 1;
  shake(18);
  playSound('gameover');
  addText(p.x, p.y, 'TO SI DĚLAJ SÁM!', '#f8fafc', 20);
  G.newBest = saveBest();
}

function togglePause() {
  if (G.mode === 'play') {
    G.mode = 'paused';
    showPause(togglePause, () => openMenu());
  } else if (G.mode === 'paused') {
    G.mode = 'play';
    hideOverlay();
  }
}

// ---------- Vstup ----------
setupInput(canvas, {
  onKey(code) {
    initAudio();
    if (code === 'KeyM') { const m = toggleMute(); G.banner = { text: m ? 'ZVUK VYPNUT' : 'ZVUK ZAPNUT', life: 0.8 }; }
    if (G.mode === 'menu' && code === 'Enter' && document.getElementById('start-btn')) { newGame(); return; }
    if (G.mode === 'intro') return; // úvodní scénu nejde přeskočit
    if (G.mode === 'upgrade' && ['Digit1', 'Digit2', 'Digit3'].includes(code)) { pickUpgrade(Number(code.slice(-1)) - 1); return; }
    if (G.mode === 'gameover' && G.modeTimer <= 0 && (code === 'Enter' || code === 'KeyR')) { newGame(); return; }
    if (code === 'Escape' || code === 'KeyP') { togglePause(); return; }
    if (code === 'KeyR' && (G.mode === 'play' || G.mode === 'paused')) { newGame(); return; }
    if (G.mode !== 'play') return;
    if (code === 'KeyE') tryLaser(G.player);
    if (code === 'ShiftLeft' || code === 'ShiftRight') tryDash(G.player);
  },
  onMouseDown(button) {
    initAudio();
    if (G.mode === 'intro') return;
    if (G.mode === 'play' && button === 2) tryLaser(G.player);
  },
  onBlur() {
    if (G.mode === 'play') togglePause();
  }
});

setupTouch(canvas, {
  onTap() {
    initAudio();
  },
  dash() { if (G.mode === 'play') tryDash(G.player); },
  laser() { if (G.mode === 'play') tryLaser(G.player); },
  pause() { togglePause(); }
});

// ---------- Herní smyčka ----------
function update(dt) {
  G.time += dt;
  if (G.mode === 'play' || G.mode === 'cleared') G.runTime = (G.runTime || 0) + dt;
  const p = G.player;
  if (!p) return;
  if (G.mode === 'paused' || G.mode === 'upgrade') return;

  if (G.banner) G.banner.life -= dt;

  if (G.hitstop > 0) {
    G.hitstop -= dt;
    updateCamera(dt);
    return;
  }

  if (G.mode === 'intro') updateIntro(dt);

  if (G.mode === 'play') updateHazards(dt);
  const aim = input.mouseActive ? screenToWorld(input.mouseX, input.mouseY) : null;
  updatePlayer(p, dt, aim);

  if (G.mode === 'play') {
    fieldTimer -= dt;
    if (fieldTimer <= 0) { updateField(p.x, p.y); fieldTimer = 0.2; }
  }
  updateEnemies(dt);
  updateForklift(dt);
  updateClerks(dt);
  updateSkills(dt);
  updateProjectiles(dt);
  if (G.mode === 'play') updatePickups(dt);
  for (const pr of G.props) pr.flash = Math.max(0, pr.flash - dt);

  if (G.comboTimer > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0; }

  if (G.mode === 'play') {
    if (p.hp <= 0) gameOver();
    else if (updateWave(dt)) onWaveCleared();
  } else if (G.mode === 'cleared') {
    G.modeTimer -= dt;
    if (G.modeTimer <= 0) openUpgrades();
  } else if (G.mode === 'gameover') {
    if (G.modeTimer > 0) {
      G.modeTimer -= dt;
      if (G.modeTimer <= 0) showGameOver(G.newBest, { onRestart: newGame, onMenu: openMenu, qualifies, submit: submitScore, lastName });
    }
  }

  updateEffects(dt);
  updateCamera(dt);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  updateHUD();
  updateTouchUI(G.player, G.mode);
  updateMusic();
  requestAnimationFrame(loop);
}

// ---------- Hudba ----------
function updateMusic() {
  let m = null;
  if (G.mode === 'menu' || G.mode === 'intro') m = 'menu';
  else if (G.mode !== 'gameover') m = G.enemies.some(e => e.def.boss && !e.dead) ? 'boss' : 'play';
  setMusic(m);
}
const musicBtn = document.getElementById('music-btn');
const syncMusicBtn = () => musicBtn.classList.toggle('off', musicOff());
syncMusicBtn();
musicBtn.addEventListener('click', e => { e.stopPropagation(); initAudio(); toggleMusic(); syncMusicBtn(); musicBtn.blur(); });
// první dotyk / klik kdekoli odemkne zvuk (prohlížeče to jinak nedovolí)
window.addEventListener('pointerdown', () => initAudio(), { once: true, capture: true });

// hlavní menu: prodejna v pozadí
function openMenu() {
  G.mode = 'menu';
  G.enemies = []; G.projectiles = []; G.pickups = []; G.texts = []; G.particles = [];
  G.hazards = []; G.toilets = []; G.splashes = []; G.puddles = []; G.beams = []; G.slashes = [];
  G.banner = null; G.intro = null; G.introSpeech = '';
  G.player = createPlayer();
  G.forklift = createForklift();
  G.clerks = createClerks();
  resetProps();
  updateCamera(0, true);
  showMenu(() => { if (input.touchMode) enterFullscreen(); newGame(); },
    () => showLeaderboard(fetchTop, openMenu));
}
openMenu();
requestAnimationFrame(loop);

// pro testování z konzole
window.__G = G;
window.__spawn = (pts, type = 'zakaznik') => {
  for (const [x, y] of pts) G.enemies.push(createEnemy(type, x, y, 1));
};
window.__flow = flowDirection;
