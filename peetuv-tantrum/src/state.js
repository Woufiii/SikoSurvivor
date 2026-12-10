// Sdílený herní stav
export const BEST_KEY = 'peetuv_tantrum_best';

export const G = {
  mode: 'menu', // menu | intro | play | cleared | upgrade | paused | gameover
  time: 0,
  wave: 0,
  score: 0,
  best: Number(localStorage.getItem(BEST_KEY)) || 0,
  combo: 0,
  comboTimer: 0,
  kills: 0,
  shake: 0,
  hitstop: 0,
  player: null,
  enemies: [],
  projectiles: [],
  particles: [],
  texts: [],
  pickups: [],
  props: [],
  beams: [],
  slashes: [],
  toilets: [],
  splashes: [],
  puddles: [],
  hazards: [],
  bonusPicks: 0,
  waveState: null,
  intro: null,
  modeTimer: 0,
  cam: { x: 0, y: 0 }
};

export function addScore(points) {
  const mult = 1 + Math.min(4, Math.floor(G.combo / 5)) * 0.5;
  const gained = Math.round(points * mult);
  G.score += gained;
  return gained;
}

export function saveBest() {
  if (G.score > G.best) {
    G.best = G.score;
    localStorage.setItem(BEST_KEY, String(G.best));
    return true;
  }
  return false;
}
