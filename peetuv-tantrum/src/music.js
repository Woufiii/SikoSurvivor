// Hudba generovaná v kódu (Web Audio): menu = klidné téma, vlna = rychlejší, boss = dramatické
import { getAudio } from './audio.js';

const OFF_KEY = 'siko_music_off';
let off = localStorage.getItem(OFF_KEY) === '1';
let bus = null, ctx = null, noiseBuf = null;
let track = null, wanted = null;
let step = 0, nextTime = 0, timer = null;

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const MIN = [0, 3, 7], MAJ = [0, 4, 7];

const TRACKS = {
  menu: {
    bpm: 92, vol: 0.55,
    chords: [[57, MIN], [53, MAJ], [48, MAJ], [55, MAJ]], // Am F C G
    arp: [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 4, 2, 1, 0, null],
    arpWave: 'triangle', pad: true, bassEvery: 8,
    kick: [0], snare: [], hat: []
  },
  play: {
    bpm: 140, vol: 0.5,
    chords: [[57, MIN], [53, MAJ], [55, MAJ], [52, MIN]], // Am F G Em
    arp: [0, null, 2, 0, 3, null, 2, 1, 0, null, 2, 4, 3, 2, 1, null],
    arpWave: 'square', bass8: true,
    kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14]
  },
  boss: {
    bpm: 162, vol: 0.55,
    chords: [[50, MIN], [46, MAJ], [43, MIN], [45, MAJ]], // Dm Bb Gm A
    arp: [0, 2, 1, 3, 0, 2, 4, 3, 0, 2, 1, 3, 5, 4, 3, 2],
    arpWave: 'sawtooth', bass16: true,
    kick: [0, 3, 6, 8, 11, 14], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14]
  }
};

function env(node, t, a, peak, d) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(peak, t + a);
  node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function note(wave, freq, t, dur, vol, cutoff = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave; o.frequency.value = freq;
  let out = o;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); out = f; }
  out.connect(g); g.connect(bus);
  env(g, t, 0.008, vol, dur);
  o.start(t); o.stop(t + dur + 0.05);
}
function drum(kind, t) {
  if (kind === 'kick') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    o.connect(g); g.connect(bus); env(g, t, 0.004, 0.9, 0.16);
    o.start(t); o.stop(t + 0.2);
    return;
  }
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = kind === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'hat' ? 7000 : 1800;
  src.connect(f); f.connect(g); g.connect(bus);
  env(g, t, 0.002, kind === 'hat' ? 0.12 : 0.45, kind === 'hat' ? 0.035 : 0.12);
  src.start(t); src.stop(t + 0.2);
}

function playStep(tr, s, t) {
  const bar = Math.floor(s / 16) % tr.chords.length, i = s % 16;
  const [root, q] = tr.chords[bar];
  const sixteenth = 60 / tr.bpm / 4;
  // arpeggio / melodie z tónů akordu
  const a = tr.arp[i];
  if (a !== null && a !== undefined) {
    const oct = Math.floor(a / 3), tone = q[a % 3];
    note(tr.arpWave, mtof(root + 12 + tone + oct * 12), t, sixteenth * 1.6, tr.arpWave === 'triangle' ? 0.18 : 0.06, tr.arpWave === 'sawtooth' ? 2400 : 0);
  }
  // bas
  if (tr.bass16 || (tr.bass8 && i % 2 === 0) || (tr.bassEvery && i % tr.bassEvery === 0)) {
    const up = tr.bass8 && i % 4 === 2 ? 12 : 0;
    note(tr.bass16 ? 'sawtooth' : 'square', mtof(root - 12 + up), t, tr.bassEvery ? sixteenth * 7 : sixteenth * 0.9, tr.bassEvery ? 0.12 : 0.16, 700);
  }
  // podklad (akord) v menu
  if (tr.pad && i === 0) for (const tone of q) note('triangle', mtof(root + tone), t, sixteenth * 15, 0.06);
  if (tr.kick.includes(i)) drum('kick', t);
  if (tr.snare.includes(i)) drum('snare', t);
  if (tr.hat.includes(i)) drum('hat', t);
}

function tick() {
  if (!ctx) return;
  while (nextTime < ctx.currentTime + 0.12) {
    // přepnutí skladby na začátku taktu
    if (wanted !== track && step % 16 === 0) {
      track = wanted; step = 0;
      if (track) bus.gain.setTargetAtTime(off ? 0 : TRACKS[track].vol, nextTime, 0.05);
    }
    if (track) playStep(TRACKS[track], step, nextTime);
    const bpm = track ? TRACKS[track].bpm : 120;
    nextTime += 60 / bpm / 4;
    step++;
  }
}

function ensure() {
  if (ctx) return true;
  const a = getAudio();
  if (!a) return false;
  ctx = a.ctx; noiseBuf = a.noiseBuf;
  bus = ctx.createGain();
  bus.gain.value = 0;
  bus.connect(a.master);
  nextTime = ctx.currentTime + 0.05;
  timer = setInterval(tick, 25);
  return true;
}

// volá se každý snímek: jakou hudbu teď chceme (null = ticho)
export function setMusic(name) {
  if (!ensure()) return;
  if (name !== wanted) {
    wanted = name;
    // rychlé ztišení staré skladby, nová naběhne od taktu
    if (track && name !== track) { bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); step = Math.ceil(step / 16) * 16; }
  }
}

export function toggleMusic() {
  off = !off;
  localStorage.setItem(OFF_KEY, off ? '1' : '0');
  if (bus && track) bus.gain.setTargetAtTime(off ? 0 : TRACKS[track].vol, ctx.currentTime, 0.05);
  return off;
}
export const musicOff = () => off;
