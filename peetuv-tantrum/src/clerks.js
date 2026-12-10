// Prodejci sedící u počítačů v kanclech. Jen kulisa: nedá se do nich mlátit,
// občas prohodí hlášku.
import { G } from './state.js';
import { CLERK_SPOTS } from './map.js';

const LINES = [
  'Máte číslo objednávky?',
  'Systém zase padá…',
  'To je skladem jen v Brně.',
  'Já mám teď pauzu.',
  'Peete, zase?!',
  'Nejdřív kafe.',
  'Dodání tak 6 až 8 týdnů.',
  'Kdo mi vzal myš?',
  'Volal někdo centrálu?',
  'Tohle není moje oddělení.',
  'Restartovat jste zkoušel?',
  'Tiskárna zase nejde.',
  'Už je pátek?',
  'Já tady nejsem.'
];
const SHIRTS = ['#facc15', '#facc15', '#38bdf8', '#a78bfa', '#34d399', '#fb7185'];
const HAIR = ['#111216', '#57534e', '#a16207', '#78350f', '#d1d5db'];

export function createClerks() {
  return CLERK_SPOTS.map((s, i) => ({
    x: s.x, y: s.y, face: s.face,
    shirt: SHIRTS[i % SHIRTS.length],
    hair: HAIR[(i * 3) % HAIR.length],
    longHair: i % 3 === 1,
    talkT: 3 + Math.random() * 10,
    speech: '',
    speechT: 0,
    type: Math.random() * 6
  }));
}

export function updateClerks(dt) {
  if (!G.clerks) return;
  let talking = G.clerks.filter(c => c.speechT > 0).length;
  for (const c of G.clerks) {
    c.type += dt;
    if (c.speechT > 0) {
      c.speechT -= dt;
      if (c.speechT <= 0) c.speech = '';
      continue;
    }
    c.talkT -= dt;
    if (c.talkT <= 0 && talking < 2) {
      c.speech = LINES[Math.floor(Math.random() * LINES.length)];
      c.speechT = 2.4;
      c.talkT = 7 + Math.random() * 10;
      talking++;
    } else if (c.talkT <= 0) {
      c.talkT = 1 + Math.random() * 2;
    }
  }
}
