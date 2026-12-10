// Půdorys prodejny SIKO Koupelny (převzato z původního prototypu).
// Data níže jsou v původních souřadnicích (28 × 20) a celá mapa se zvětšuje
// koeficientem S. Délky zdí se násobí, tloušťka tenkých zdí zůstává.

export const S = 1.8;
export const MAP_W = 28 * S;
export const MAP_H = 20 * S;

// Pevné obdélníkové překážky (zdi, pult, stojany, otevřené kancly)
const baseSolids = [
  // Obvodové zdi (přední strany jsou nízké, aby nezakrývaly výhled)
  { x: -0.5, y: -0.5, w: 29, h: 0.5, height: 48, color: '#475569' },
  { x: -0.5, y: 19.5, w: 11.2, h: 0.5, height: 12, color: '#475569', glass: true },
  { x: 13.3, y: 19.5, w: 15.2, h: 0.5, height: 12, color: '#475569', glass: true },
  { x: -0.5, y: 0, w: 0.5, h: 14, height: 48, color: '#475569' },
  { x: 27.5, y: 0, w: 0.5, h: 20, height: 12, color: '#475569', glass: true },

  // Oddělení horního skladu (dveře v x: 11..13)
  { x: 1.8, y: 2.6, w: 9.2, h: 0.35, height: 44, color: '#64748b' },
  { x: 13.2, y: 2.6, w: 14.3, h: 0.35, height: 44, color: '#64748b' },

  // Zázemí
  // levá stěna zázemí s průchodem z chodby do skladu (y 9.75..10.9)
  { x: 1.8, y: 2.6, w: 0.35, h: 7.15, height: 44, color: '#64748b' },
  { x: 1.8, y: 10.9, w: 0.35, h: 3.1, height: 44, color: '#64748b' },
  { x: -0.5, y: 13.8, w: 8.6, h: 0.4, height: 44, color: '#64748b' },
  { x: 7.8, y: 2.6, w: 0.35, h: 7.1, height: 44, color: '#64748b' },
  { x: 7.8, y: 10.9, w: 0.35, h: 3.3, height: 44, color: '#64748b' },

  // Vnitřní příčky zázemí
  // příčka pod WC má dveře (x 5.15..6.0), zákazníci vycházejí i z WC
  { x: 1.8, y: 6.0, w: 3.35, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 6.0, y: 6.0, w: 1.8, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 4.1, y: 2.8, w: 0.25, h: 3.2, height: 38, color: '#94a3b8' },
  { x: 5.0, y: 2.8, w: 0.25, h: 3.2, height: 38, color: '#94a3b8' },
  { x: 6.1, y: 2.8, w: 0.25, h: 3.2, height: 38, color: '#94a3b8' },
  { x: 6.1, y: 4.5, w: 1.7, h: 0.25, height: 38, color: '#94a3b8' },

  // Stěny chodby
  { x: 1.8, y: 9.5, w: 1.2, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 4.1, y: 9.5, w: 3.7, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 1.8, y: 10.9, w: 1.1, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 4.0, y: 10.9, w: 1.9, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 7.0, y: 10.9, w: 0.8, h: 0.25, height: 38, color: '#94a3b8' },
  { x: 4.8, y: 10.9, w: 0.25, h: 2.9, height: 38, color: '#94a3b8' },

  // Stojan vlevo v prodejně
  { x: 9.8, y: 5.2, w: 0.9, h: 5.4, height: 36, color: '#3b82f6', kind: 'stojan' },

  // Otevřené kancly uprostřed
  { x: 15.2, y: 6.2, w: 3.8, h: 0.35, height: 24, color: '#0ea5e9', kind: 'partition' },
  { x: 15.2, y: 8.6, w: 3.8, h: 0.35, height: 24, color: '#0ea5e9', kind: 'partition' },
  { x: 15.2, y: 11.0, w: 3.8, h: 0.35, height: 24, color: '#0ea5e9', kind: 'partition' },
  { x: 17.0, y: 6.2, w: 0.35, h: 5.15, height: 24, color: '#0ea5e9', kind: 'partition' },

  // Pravý dlouhý otevřený kancl
  { x: 23.2, y: 5.2, w: 0.9, h: 5.6, height: 26, color: '#0ea5e9', kind: 'partition' },

  // Regály se zbožím u stěn
  { x: 14.0, y: 2.95, w: 4.5, h: 0.6, height: 40, color: '#64748b', kind: 'shelf' },
  { x: 22.5, y: 2.95, w: 4.5, h: 0.6, height: 40, color: '#64748b', kind: 'shelf' },
  { x: 8.15, y: 3.4, w: 0.6, h: 5.6, height: 40, color: '#64748b', kind: 'shelf' },
  { x: 26.9, y: 13.0, w: 0.6, h: 3.0, height: 34, color: '#64748b', kind: 'shelf' },

  // Žlutý prodejní pult
  { x: 13.5, y: 15.4, w: 2.9, h: 0.85, height: 22, color: '#facc15', label: 'SIKO PULT' },
  { x: 16.0, y: 14.7, w: 1.0, h: 1.1, height: 22, color: '#fde047' }
];

const baseRoomLabels = [
  { x: 4.5, y: 1.3, text: 'SKLAD' },
  { x: 2.9, y: 4.3, text: 'Kuchyň' },
  { x: 4.5, y: 4.5, text: 'Šatna' },
  { x: 5.5, y: 3.8, text: 'WC' },
  { x: 6.9, y: 3.6, text: 'WC1' },
  { x: 6.9, y: 5.2, text: 'WC2' },
  { x: 4.8, y: 7.7, text: 'Kancl 1' },
  { x: 4.8, y: 10.2, text: 'Chodba' },
  { x: 3.3, y: 12.3, text: 'Kancl 2' },
  { x: 6.3, y: 12.3, text: 'Boss kancl' },
  { x: 20.5, y: 14.0, text: 'PRODEJNA' },
  { x: 12.2, y: 19.1, text: 'HLAVNÍ VCHOD' }
];

// Vystavené zboží, které jde rozbít (každou vlnu se doplní)
const basePropSpawns = [
  { x: 11.5, y: 4.2, type: 'vana' },
  { x: 13.2, y: 4.2, type: 'wc' },
  { x: 19.8, y: 4.2, type: 'vana' },
  { x: 21.4, y: 4.2, type: 'wc' },
  { x: 11.5, y: 12.8, type: 'wc' },
  { x: 20.5, y: 12.8, type: 'vana' },
  { x: 25.4, y: 8.0, type: 'wc' },
  { x: 25.4, y: 11.5, type: 'vana' },
  { x: 8.5, y: 1.3, type: 'paleta' },
  { x: 18.5, y: 1.3, type: 'paleta' },
  { x: 6.2, y: 12.0, type: 'stul' },
  { x: 21.0, y: 17.5, type: 'umyvadlo' },
  { x: 24.5, y: 17.5, type: 'umyvadlo' },
  { x: 9.0, y: 16.5, type: 'vana' }
];

// Odkud přicházejí zákazníci (váha = jak často)
const baseSpawnPoints = [
  { x: 12.2, y: 19.0, weight: 4, name: 'vchod' },
  { x: 15.5, y: 1.3, weight: 1, name: 'sklad' },
  { x: 24.0, y: 1.3, weight: 1, name: 'sklad' },
  { x: 1.0, y: 16.5, weight: 1, name: 'roh' },
  { x: 5.67, y: 4.3, weight: 2, name: 'wc' }
];

// ---------- zvětšení ----------
const sc = v => v * S;
const scaleLen = v => (v > 0.5 ? v * S : v); // tenké zdi si nechají tloušťku
const pt = o => ({ ...o, x: sc(o.x), y: sc(o.y) });

// Paletové regály s dlažbou ve skladu a kancelářský nábytek (už ve světových souřadnicích)
const extraSolids = [
  // regály podél zadní stěny skladu (mezery = místa pro vozík a palety)
  { x: 4.5, y: 0, w: 14.4, h: 0.9, height: 46, color: '#f97316', kind: 'rack' },
  { x: 23.4, y: 0, w: 12.6, h: 0.9, height: 46, color: '#f97316', kind: 'rack' },
  { x: 37.8, y: 0, w: 10.8, h: 0.9, height: 46, color: '#f97316', kind: 'rack' },
  // regály podél levé stěny skladu
  { x: 0, y: 4.2, w: 0.9, h: 8.4, height: 46, color: '#f97316', kind: 'rack' },
  { x: 0, y: 13.8, w: 0.9, h: 8.4, height: 46, color: '#f97316', kind: 'rack' },
  // kancl 1 v zázemí
  { x: 3.95, y: 11.3, w: 0.75, h: 0.55, height: 30, color: '#94a3b8', kind: 'cabinet' },
  { x: 13.2, y: 11.4, w: 0.7, h: 0.55, height: 15, color: '#e5e7eb', kind: 'printer' },
  // kancl 2 a boss kancl
  { x: 7.85, y: 24.0, w: 0.7, h: 0.55, height: 30, color: '#94a3b8', kind: 'cabinet' },
  { x: 9.2, y: 20.3, w: 0.75, h: 0.55, height: 30, color: '#94a3b8', kind: 'cabinet' },
  // kancly v prodejně
  { x: 29.2, y: 20.5, w: 0.7, h: 0.5, height: 15, color: '#e5e7eb', kind: 'printer' },
  { x: 33.55, y: 19.15, w: 0.6, h: 0.6, height: 28, color: '#94a3b8', kind: 'cabinet' },
  { x: 40.6, y: 17.3, w: 0.6, h: 0.75, height: 28, color: '#94a3b8', kind: 'cabinet' },
  { x: 44.0, y: 9.9, w: 0.55, h: 0.7, height: 15, color: '#e5e7eb', kind: 'printer' }
];

export const solids = [
  ...baseSolids.map(o => ({ ...o, x: sc(o.x), y: sc(o.y), w: scaleLen(o.w), h: scaleLen(o.h) })),
  ...extraSolids
];
export const roomLabels = baseRoomLabels.map(pt);
export const spawnPoints = baseSpawnPoints.map(pt);
// Zboží: původní kusy na zvětšených místech + nové kusy do volného prostoru
export const propSpawns = [
  ...basePropSpawns,
  { x: 13.3, y: 8.3, type: 'vana' },
  { x: 19.3, y: 11.0, type: 'wc' },
  { x: 20.3, y: 8.0, type: 'vana' },
  { x: 20.3, y: 13.3, type: 'wc' },
  { x: 25.7, y: 14.7, type: 'umyvadlo' },
  { x: 22.0, y: 17.0, type: 'vana' },
  { x: 16.0, y: 17.7, type: 'umyvadlo' },
  { x: 4.0, y: 16.7, type: 'paleta' },
  { x: 20.0, y: 1.3, type: 'paleta' },
  { x: 24.3, y: 1.3, type: 'paleta' }
].map(pt);

// Dekorace bez kolizí: rostliny a cedule
export const DECOR = [
  { type: 'plant', x: 12.9, y: 15.9 },
  { type: 'plant', x: 9.0, y: 18.9 },
  { type: 'plant', x: 26.9, y: 18.9 },
  { type: 'plant', x: 26.6, y: 3.4 },
  { type: 'plant', x: 22.0, y: 11.7 },
  { type: 'plant', x: 7.3, y: 13.3 },
  { type: 'plant', x: 14.3, y: 11.8 },
  // cedule na stěně mezi regály (stěna skladu, strana do prodejny y = 2.95)
  { type: 'sign', x1: 18.8, x2: 22.2, y: 2.95, z1: 16, z2: 40, text: 'SIKO KOUPELNY', big: true },
  { type: 'plant', x: 7.4, y: 6.6 },
  // tabule v kanclu 1 (na stěně y = 6.25)
  { type: 'board', x1: 2.9, x2: 4.4, y: 6.25, z1: 14, z2: 32 }
].map(d => (d.type === 'sign' || d.type === 'board') ? { ...d, x1: d.x1 * S, x2: d.x2 * S, y: d.y * S } : pt(d));

// Propagační plakáty a cedule na volných zdech (světové souřadnice roviny zdi).
// axis 'y' = zeď rovnoběžná s osou x (rovina y = c), axis 'x' = rovina x = c
export const POSTERS = [
  { axis: 'y', c: 5.03, a1: 16.3, a2: 18.6, z1: 12, z2: 36, bg: '#facc15', fg: '#1e3a8a', title: 'AKCE −30 %', sub: 'na všechny vany', icon: 'vana' },
  { axis: 'y', c: 5.03, a1: 23.95, a2: 25.05, z1: 10, z2: 36, bg: '#1e3a8a', fg: '#ffffff', title: 'NOVINKA', sub: 'obklady 2027', icon: 'tile' },
  { axis: 'x', c: 14.39, a1: 20.0, a2: 22.3, z1: 12, z2: 36, bg: '#ffffff', fg: '#1e3a8a', title: 'SIKO', sub: 'koupelny snů', icon: 'kout' },
  { axis: 'x', c: 14.39, a1: 22.8, a2: 24.9, z1: 12, z2: 36, bg: '#dc2626', fg: '#ffffff', title: 'SPLÁTKY 0 %', sub: 'bez navýšení', icon: 'percent' },
  { axis: 'y', c: 25.24, a1: 5.4, a2: 7.9, z1: 12, z2: 34, bg: '#0ea5e9', fg: '#ffffff', title: 'SPRCHOVÉ KOUTY', sub: 'od 4 990 Kč', icon: 'kout' },
  { axis: 'y', c: 25.24, a1: 9.9, a2: 12.1, z1: 12, z2: 34, bg: '#facc15', fg: '#111827', title: 'HLEDÁME KOLEGY', sub: 'prodavač/ka – nástup ihned', icon: 'people' },
  { axis: 'y', c: 0.02, a1: 19.4, a2: 22.8, z1: 14, z2: 38, bg: '#facc15', fg: '#111827', title: 'POZOR VZV!', sub: 'jezdí tu vysokozdvižný vozík', icon: 'warn' },
  { axis: 'y', c: 0.02, a1: 36.2, a2: 37.6, z1: 16, z2: 36, bg: '#2563eb', fg: '#ffffff', title: 'HELMA', sub: 'povinná', icon: 'helmet' }
];

// Vybavení uzavřených místností zázemí (bez kolizí, světové souřadnice)
export const INTERIOR = [
  // kuchyňka: linka se dřezem, mikrovlnkou a kávovarem, horní skříňky, lednice, stůl se židlemi
  { type: 'counter', x: 3.95, y: 5.33, w: 3.35, h: 0.8 },
  { type: 'fridge', x: 3.95, y: 9.6, w: 0.8, h: 1.1 },
  { type: 'table', x: 5.5, y: 8.0, w: 1.1, h: 0.9 },
  { type: 'chair', x: 5.2, y: 8.45 },
  { type: 'chair', x: 6.95, y: 8.45 },
  { type: 'chair', x: 6.05, y: 9.25 },
  { type: 'bin', x: 7.0, y: 10.4 },
  // šatna: skříňky
  { type: 'lockers', x: 7.85, y: 5.4, w: 0.65, h: 2.9 },
  // záchody
  { type: 'toilet', x: 10.2, y: 5.8 },
  { type: 'toilet', x: 12.6, y: 5.8 },
  { type: 'toilet', x: 12.6, y: 9.1 }
];

// Trasa vysokozdvižného vozíku ve skladu (jezdí tam a zpět)
export const FORKLIFT_PATH = [
  { x: 0.9, y: 12.8 }, { x: 0.9, y: 1.2 }, { x: 26.6, y: 1.2 }
].map(pt);

// Prodejci u počítačů v kanclech (jen kulisa). face: kam se dívají na monitor
export const CLERK_SPOTS = [
  { x: 16.1, y: 7.3, face: 1 },
  { x: 18.3, y: 7.3, face: -1 },
  { x: 16.1, y: 9.9, face: 1 },
  { x: 18.3, y: 9.9, face: -1 },
  { x: 22.5, y: 6.6, face: 1 },
  { x: 24.8, y: 9.2, face: -1 },
  { x: 5.6, y: 8.0, face: 1 },
  { x: 2.9, y: 12.7, face: 1 },
  { x: 6.6, y: 12.9, face: -1 }
].map(pt);

export const PLAYER_START = { x: 15.0 * S, y: 14.3 * S };
export const PENSIONER_START = { x: 12.2 * S, y: 18.8 * S };
export const PENSIONER_TARGET = { x: 15.0 * S, y: 17.2 * S };

// Zóna podlahy pro barvy dlaždic
export function floorZone(x, y) {
  x /= S; y /= S;
  if (y < 3 || x < 2) return 'sklad';
  if (x >= 2 && x < 8 && y >= 3 && y < 14) return 'zazemi';
  return 'prodejna';
}
