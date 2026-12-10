// Procedurální zvuky přes Web Audio (žádné soubory)
let ctx = null;
let master = null;
let muted = false;
let noiseBuf = null;

export function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.7;
  return muted;
}

function tone(type, f0, f1, dur, vol, delay = 0) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, now);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur * 0.9);
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(dur, vol, freq = 1200) {
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(now);
  src.stop(now + dur);
}

// Omezení, aby stejný zvuk nehrál 30× za snímek
const last = {};

export function playSound(name) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  if (last[name] && t - last[name] < 0.04) return;
  last[name] = t;
  switch (name) {
    case 'tantrum':
      tone('sawtooth', 110, 520, 0.4, 0.22);
      tone('sawtooth', 520, 70, 0.7, 0.2, 0.35);
      break;
    case 'swing': tone('sine', 480, 180, 0.12, 0.12); noise(0.08, 0.08, 2500); break;
    case 'hit': tone('triangle', 220, 55, 0.18, 0.22); noise(0.1, 0.18, 900); break;
    case 'kill': tone('square', 300, 60, 0.25, 0.12); noise(0.2, 0.2, 500); break;
    case 'break': noise(0.35, 0.3, 3200); tone('triangle', 900, 300, 0.2, 0.08); break;
    case 'laser':
      tone('sawtooth', 880, 160, 0.4, 0.22);
      tone('square', 580, 430, 0.2, 0.1);
      break;
    case 'quack': tone('square', 580, 430, 0.2, 0.1); break;
    case 'fireball': tone('sine', 700, 300, 0.1, 0.05); break;
    case 'hurt': tone('sawtooth', 160, 80, 0.25, 0.2); noise(0.15, 0.15, 400); break;
    case 'throw': tone('sine', 300, 500, 0.15, 0.08); break;
    case 'dash': noise(0.15, 0.12, 1800); tone('sine', 200, 600, 0.12, 0.06); break;
    case 'pickup': tone('sine', 660, 990, 0.12, 0.12); tone('sine', 990, 1320, 0.12, 0.1, 0.08); break;
    case 'wave':
      tone('square', 392, 392, 0.12, 0.1);
      tone('square', 523, 523, 0.12, 0.1, 0.12);
      tone('square', 659, 659, 0.25, 0.1, 0.24);
      break;
    case 'clear':
      tone('triangle', 523, 523, 0.15, 0.14);
      tone('triangle', 659, 659, 0.15, 0.14, 0.15);
      tone('triangle', 784, 784, 0.15, 0.14, 0.3);
      tone('triangle', 1046, 1046, 0.4, 0.14, 0.45);
      break;
    case 'gameover':
      tone('sawtooth', 300, 250, 0.3, 0.15);
      tone('sawtooth', 250, 200, 0.3, 0.15, 0.3);
      tone('sawtooth', 200, 80, 0.8, 0.15, 0.6);
      break;
    case 'splash':
      noise(0.4, 0.3, 2800);
      noise(0.5, 0.25, 600);
      tone('triangle', 1200, 200, 0.25, 0.08);
      break;
    case 'windup': tone('square', 900, 900, 0.05, 0.03); break;
  }
}

// pro hudbu (music.js)
export function getAudio() {
  return ctx ? { ctx, master, noiseBuf } : null;
}
