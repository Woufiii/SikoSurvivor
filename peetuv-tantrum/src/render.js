// Vykreslování (Canvas 2D, grafika kreslená kódem)
import { G } from './state.js';
import { worldToIso, isoToWorld, isoAngle, ISO_RADIUS, TILE_W, TILE_H } from './iso.js';
import { MAP_W, MAP_H, S, solids, roomLabels, floorZone, DECOR, INTERIOR, POSTERS, FORKLIFT_PATH } from './map.js';
import { drawPeet, PEET_HEIGHT } from './peetSprite.js';
import { duckPositions, toiletPosition } from './skills.js';
import { drawHazards } from './hazards.js';
import { IS_TOUCH, LOW_FX } from './device.js';
import { input } from './input.js';
const blur = v => (LOW_FX ? 0 : v);

let canvas, ctx;
let zoom = 1.8;
let floorCache = null;
let floorZoom = 0;
let wallSegments = [];

// Hranice mapy v izo souřadnicích
const ISO_MIN_X = worldToIso(0, MAP_H).x - 60;
const ISO_MAX_X = worldToIso(MAP_W, 0).x + 60;
const ISO_MIN_Y = -80;
const ISO_MAX_Y = worldToIso(MAP_W, MAP_H).y + 60;

export function initRender(c) {
  canvas = c;
  ctx = canvas.getContext('2d');
  buildWallSegments();
  resize();
  window.addEventListener('resize', resize);
}

function resize() {
  // na mobilu nižší rozlišení = plynulejší hra
  const dpr = Math.min(IS_TOUCH ? 1.5 : 2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = window.innerWidth + 'px';
  canvas.style.height = window.innerHeight + 'px';
  // "větší měřítko": zoom se přizpůsobí oknu, ale postavy jsou vždy velké
  const base = Math.min(window.innerWidth / 1280, window.innerHeight / 780);
  zoom = (IS_TOUCH ? Math.max(0.72, Math.min(1.6, base * 1.9)) : Math.max(1.15, Math.min(2.6, base * 1.9))) * dpr;
}

// Dlouhé zdi rozsekáme na kousky, aby se správně řadily do hloubky s postavami
function buildWallSegments() {
  wallSegments = [];
  for (const s of solids) {
    const alongX = s.w >= s.h;
    const len = alongX ? s.w : s.h;
    const n = Math.max(1, Math.ceil(len / 1));
    for (let i = 0; i < n; i++) {
      const seg = alongX
        ? { x: s.x + (s.w * i) / n, y: s.y, w: s.w / n, h: s.h }
        : { x: s.x, y: s.y + (s.h * i) / n, w: s.w, h: s.h / n };
      seg.height = s.height;
      seg.color = s.color;
      seg.top = s.color;
      seg.left = shadeColor(s.color, -28);
      seg.right = shadeColor(s.color, -48);
      seg.label = i === Math.floor(n / 2) ? s.label : '';
      seg.depth = seg.x + seg.w + seg.y + seg.h - 0.35;
      seg.kind = s.kind;
      seg.glass = s.glass;
      seg.i = i; seg.n = n; seg.src = s;
      wallSegments.push(seg);
    }
  }
}

function shadeColor(hex, amount) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

export function screenToWorld(sx, sy) {
  const dpr = canvas.width / window.innerWidth;
  const ix = (sx * dpr - canvas.width / 2) / zoom + G.cam.x;
  const iy = (sy * dpr - canvas.height / 2) / zoom + G.cam.y;
  return isoToWorld(ix, iy);
}

export function updateCamera(dt, snap = false) {
  const p = G.player;
  const target = worldToIso(p.x, p.y);
  target.y -= 20;
  const k = snap ? 1 : 1 - Math.pow(0.0005, dt);
  G.cam.x += (target.x - G.cam.x) * k;
  G.cam.y += (target.y - G.cam.y) * k;
}

// ---------- Podlaha (předkreslená) ----------
let floorRes = 1;

// deterministický "náhodný" šum podle souřadnic
function hash(x, y, k = 0) {
  const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
}

function isoPoly(c, pts) {
  c.beginPath();
  pts.forEach((p, i) => {
    const q = worldToIso(p[0], p[1]);
    i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y);
  });
  c.closePath();
}

function tileFill(c, x, y, w, h, color) {
  c.fillStyle = color;
  isoPoly(c, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  c.fill();
}

function shadeRgb(r, g, b, k) {
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}

function buildFloor() {
  floorZoom = zoom;
  // velká mapa: rozlišení podlahy omezíme, ať plátno nepřeroste paměť prohlížeče
  floorRes = Math.min(zoom, LOW_FX ? 1.3 : 2.0);
  floorCache = document.createElement('canvas');
  floorCache.width = Math.ceil((ISO_MAX_X - ISO_MIN_X) * floorRes);
  floorCache.height = Math.ceil((ISO_MAX_Y - ISO_MIN_Y) * floorRes);
  const c = floorCache.getContext('2d');
  c.scale(floorRes, floorRes);
  c.translate(-ISO_MIN_X, -ISO_MIN_Y);

  // 1) dlaždice podle zóny
  for (let x = 0; x < Math.ceil(MAP_W); x++) {
    for (let y = 0; y < Math.ceil(MAP_H); y++) {
      const zone = floorZone(x + 0.5, y + 0.5);
      const n = hash(x, y);
      if (zone === 'prodejna') {
        // velkoformátová lesklá dlažba, jemně se lišící odstín
        const k = 0.97 + n * 0.04;
        const checker = (x + y) % 2 === 0;
        tileFill(c, x, y, 1, 1, checker ? shadeRgb(236, 240, 245, k) : shadeRgb(226, 232, 240, k));
        // spára
        c.strokeStyle = 'rgba(100,116,139,0.28)';
        c.lineWidth = 0.6;
        isoPoly(c, [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]);
        c.stroke();
        // drobný odlesk na dlaždici
        if (n > 0.55) {
          c.fillStyle = 'rgba(255,255,255,0.35)';
          isoPoly(c, [[x + 0.15, y + 0.1], [x + 0.45, y + 0.1], [x + 0.2, y + 0.4], [x + 0.1, y + 0.35]]);
          c.fill();
        }
      } else if (zone === 'sklad') {
        // beton s fleky
        const k = 0.94 + n * 0.08;
        tileFill(c, x, y, 1, 1, shadeRgb(156, 163, 175, k));
        if (hash(x, y, 1) > 0.8) {
          const q = worldToIso(x + 0.5, y + 0.5);
          c.fillStyle = 'rgba(30,41,59,0.10)';
          c.beginPath();
          c.ellipse(q.x, q.y, 10 + hash(x, y, 2) * 14, 5 + hash(x, y, 3) * 6, 0, 0, Math.PI * 2);
          c.fill();
        }
        if ((x % 3 === 0) && (y % 3 === 0)) {
          c.strokeStyle = 'rgba(71,85,105,0.25)';
          c.lineWidth = 0.8;
          isoPoly(c, [[x, y], [x + 3, y], [x + 3, y + 3], [x, y + 3]]);
          c.stroke();
        }
      } else {
        // plovoucí podlaha (prkna)
        tileFill(c, x, y, 1, 1, '#d6a76a');
        for (let i = 0; i < 3; i++) {
          const k = 0.9 + hash(x, y, i + 5) * 0.16;
          tileFill(c, x, y + i / 3, 1, 1 / 3, shadeRgb(214, 167, 106, k));
          c.strokeStyle = 'rgba(120,72,30,0.35)';
          c.lineWidth = 0.5;
          isoPoly(c, [[x, y + i / 3], [x + 1, y + i / 3]]);
          c.stroke();
          const seam = x + hash(x, y, i) * 0.8 + 0.1;
          isoPoly(c, [[seam, y + i / 3], [seam, y + (i + 1) / 3]]);
          c.stroke();
        }
      }
    }
  }

  // 2) bezpečnostní pruhy kolem trasy vozíku
  const lane = 1.25;
  for (let i = 0; i < FORKLIFT_PATH.length - 1; i++) {
    const a = FORKLIFT_PATH[i], b = FORKLIFT_PATH[i + 1];
    const x0 = Math.min(a.x, b.x) - lane, x1 = Math.max(a.x, b.x) + lane;
    const y0 = Math.min(a.y, b.y) - lane, y1 = Math.max(a.y, b.y) + lane;
    c.fillStyle = 'rgba(100,116,139,0.18)';
    isoPoly(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    c.fill();
    c.strokeStyle = '#facc15';
    c.lineWidth = 2;
    c.setLineDash([10, 7]);
    isoPoly(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    c.stroke();
    c.setLineDash([]);
  }

  // 3) měkké stíny u zdí a nábytku
  c.save();
  c.shadowColor = 'rgba(15,23,42,0.45)';
  c.shadowBlur = 14;
  c.fillStyle = 'rgba(15,23,42,0.16)';
  for (const sd of solids) {
    const g = 0.12;
    isoPoly(c, [[sd.x - g, sd.y - g], [sd.x + sd.w + g, sd.y - g], [sd.x + sd.w + g, sd.y + sd.h + g * 3], [sd.x - g, sd.y + sd.h + g * 3]]);
    c.fill();
  }
  c.restore();

  // 4) světelné kruhy od stropních světel v prodejně
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let x = 4; x < MAP_W; x += 6) {
    for (let y = 4; y < MAP_H; y += 6) {
      if (floorZone(x, y) !== 'prodejna') continue;
      const q = worldToIso(x, y);
      c.save();
      c.translate(q.x, q.y);
      c.scale(1, 0.5);
      const R = 2.6 * ISO_RADIUS;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, 'rgba(255,250,230,0.22)');
      g.addColorStop(1, 'rgba(255,250,230,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }
  c.restore();

  // 5) odlesky výlohy dopadající na podlahu (šikmé pruhy od vchodu)
  c.save();
  c.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 6; i++) {
    const x = 18 + i * 5;
    isoPoly(c, [[x, MAP_H - 0.6], [x + 1.6, MAP_H - 0.6], [x - 2.4, MAP_H - 9], [x - 3.2, MAP_H - 9]]);
    c.fill();
  }
  c.restore();

  // 6) koberec u vchodu s logem
  const m = [[10.8 * S, 17.6 * S], [13.4 * S, 17.6 * S], [13.4 * S, 19.5 * S], [10.8 * S, 19.5 * S]];
  c.fillStyle = '#facc15';
  isoPoly(c, m);
  c.fill();
  c.strokeStyle = '#1e3a8a';
  c.lineWidth = 3;
  c.stroke();
  const mc = worldToIso(12.1 * S, 18.55 * S);
  c.save();
  c.translate(mc.x, mc.y);
  c.transform(1, 0.5, -1, 0.5, 0, 0);
  c.fillStyle = '#1e3a8a';
  c.font = '900 20px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('SIKO', 0, 0);
  c.restore();

  // 7) popisky místností
  c.textAlign = 'center';
  for (const l of roomLabels) {
    const pos = worldToIso(l.x, l.y);
    c.fillStyle = 'rgba(15,23,42,0.35)';
    c.font = 'bold 11px sans-serif';
    c.fillText(l.text, pos.x, pos.y);
  }
}

// ---------- Dekorace ----------
const PRODUCT_COLORS = ['#38bdf8', '#f472b6', '#facc15', '#a3e635', '#f8fafc', '#fb923c', '#e2e8f0', '#94a3b8'];

// Regál: rám, tři police, krabice a obklady
function drawShelf(seg, alpha) {
  ctx.globalAlpha = alpha;
  const { x, y, w, h, height } = seg;
  const alongX = w >= h;
  // zadní stěna regálu
  const bw = alongX ? w : 0.12, bh = alongX ? 0.12 : h;
  drawIsoBox(alongX ? x : x, alongX ? y : y, bw, bh, height, '#475569', '#475569', '#334155', '', alpha);
  // police
  for (let lvl = 0; lvl < 3; lvl++) {
    const z = 4 + lvl * (height - 6) / 3;
    ctx.save();
    ctx.translate(0, -z);
    drawIsoBox(x, y, w, h, 2, '#cbd5e1', '#94a3b8', '#64748b', '', alpha);
    // zboží
    const n = Math.max(1, Math.round((alongX ? w : h) / 0.55));
    for (let i = 0; i < n; i++) {
      const r = hash(x + i, y + lvl, 9);
      if (r < 0.15) continue;
      const col = PRODUCT_COLORS[Math.floor(r * PRODUCT_COLORS.length)];
      const t = (i + 0.15) / n;
      const px = alongX ? x + t * w : x + 0.15;
      const py = alongX ? y + 0.15 : y + t * h;
      const sz = 0.3 + hash(i, lvl, 3) * 0.15;
      const ph = 6 + hash(i, lvl, 4) * 6;
      ctx.translate(0, -2);
      drawIsoBox(px, py, alongX ? sz : w * 0.6, alongX ? h * 0.6 : sz, ph, col, shadeColor(col.length === 7 ? col : '#94a3b8', -30), shadeColor(col.length === 7 ? col : '#94a3b8', -55), '', alpha);
      ctx.translate(0, 2);
    }
    ctx.restore();
  }
  // sloupky
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  const corners = alongX ? [[x, y + h], [x + w, y + h]] : [[x + w, y], [x + w, y + h]];
  for (const [cx, cy] of corners) {
    const q = worldToIso(cx, cy);
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - height); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// prosklená výloha nad nízkou obvodovou zdí
function drawGlass(seg) {
  const p1 = worldToIso(seg.x, seg.y + seg.h), p2 = worldToIso(seg.x + seg.w, seg.y + seg.h), p3 = worldToIso(seg.x + seg.w, seg.y);
  const z0 = seg.height, z1 = 52;
  ctx.save();
  ctx.fillStyle = 'rgba(186,230,253,0.13)';
  const face = seg.w >= seg.h ? [p1, p2] : [p2, p3];
  ctx.beginPath();
  ctx.moveTo(face[0].x, face[0].y - z0); ctx.lineTo(face[1].x, face[1].y - z0);
  ctx.lineTo(face[1].x, face[1].y - z1); ctx.lineTo(face[0].x, face[0].y - z1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(71,85,105,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(face[0].x, face[0].y - z1); ctx.lineTo(face[1].x, face[1].y - z1);
  ctx.moveTo(face[1].x, face[1].y - z0); ctx.lineTo(face[1].x, face[1].y - z1);
  ctx.stroke();
  // odlesk
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  const mx = (face[0].x + face[1].x) / 2, my = (face[0].y + face[1].y) / 2;
  ctx.beginPath();
  ctx.moveTo(mx - 6, my - z0 - 6); ctx.lineTo(mx + 4, my - z1 + 8);
  ctx.moveTo(mx + 4, my - z0 - 4); ctx.lineTo(mx + 10, my - z0 - 18);
  ctx.stroke();
  ctx.restore();
}

function drawPlant(d) {
  const q = worldToIso(d.x, d.y);
  shadow(q.x, q.y, 11, 5.5);
  // květináč
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(q.x - 8, q.y - 14); ctx.lineTo(q.x + 8, q.y - 14); ctx.lineTo(q.x + 6, q.y); ctx.lineTo(q.x - 6, q.y);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3f2a14';
  ctx.beginPath(); ctx.ellipse(q.x, q.y - 14, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  // listy
  const sway = Math.sin(G.time * 1.5 + d.x) * 1.5;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.33;
    const len = 18 + hash(d.x, i) * 12;
    ctx.fillStyle = i % 2 ? '#16a34a' : '#22c55e';
    ctx.save();
    ctx.translate(q.x, q.y - 15);
    ctx.rotate(a + Math.PI / 2 + sway * 0.02);
    ctx.beginPath();
    ctx.ellipse(0, -len / 2, 3.2, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// cedule na stěně (plocha stěny je rovnoběžná s osou x)
function drawSign(d) {
  const a = worldToIso(d.x1, d.y), b = worldToIso(d.x2, d.y);
  ctx.save();
  ctx.fillStyle = d.color || '#facc15';
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - d.z1); ctx.lineTo(b.x, b.y - d.z1); ctx.lineTo(b.x, b.y - d.z2); ctx.lineTo(a.x, a.y - d.z2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // podsvícení
  ctx.shadowColor = '#fef08a';
  ctx.shadowBlur = blur(10);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.translate(a.x, a.y - (d.z1 + d.z2) / 2);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = `900 ${d.big ? 15 : 11}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(d.text, (b.x - a.x) / 2, 0, len * 0.9);
  ctx.restore();
}

// ---------- Vybavení: regály, vzorník, kancly, kuchyňka ----------

// Afinní plocha: osa 'x' = rovina x = c (podél y od a0 do a1), osa 'y' = rovina y = c (podél x).
// Uvnitř kreslíme v jednotkovém čtverci: u = 0..1 podél, v = 0..1 nahoru.
function faceTransform(axis, c, a0, a1, z0, z1) {
  const A = axis === 'x' ? worldToIso(c, a0) : worldToIso(a0, c);
  const B = axis === 'x' ? worldToIso(c, a1) : worldToIso(a1, c);
  ctx.transform(B.x - A.x, B.y - A.y, 0, -(z1 - z0), A.x, A.y - z0);
}

const TILE_SAMPLES = [
  { base: '#f8fafc', grid: 2, grout: '#cbd5e1', marble: true },
  { base: '#9ca3af', grid: 2, grout: '#6b7280' },
  { base: '#e7d3b0', grid: 3, grout: '#c8b48e' },
  { mosaic: ['#1d4ed8', '#3b82f6', '#60a5fa', '#93c5fd', '#0ea5e9'] },
  { wood: ['#a16207', '#92400e', '#b45309', '#854d0e'] },
  { base: '#c2410c', grid: 3, grout: '#7c2d12' },
  { metro: '#34d399', grout: '#065f46' },
  { base: '#1f2937', grid: 2, grout: '#4b5563', marble: true, vein: 'rgba(250,204,21,0.7)' },
  { metro: '#f1f5f9', grout: '#94a3b8' },
  { mosaic: ['#0f766e', '#14b8a6', '#5eead4', '#99f6e4'] }
];

// vzorek obkladu v jednotkovém čtverci
function drawTilePattern(t, seed) {
  if (t.mosaic) {
    const n = 6;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      ctx.fillStyle = t.mosaic[Math.floor(hash(i + seed, j, 21) * t.mosaic.length)];
      ctx.fillRect(i / n, j / n, 1 / n - 0.02, 1 / n - 0.02);
    }
    return;
  }
  if (t.wood) {
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 0.45;
      for (let k = -1; k < 2; k++) {
        ctx.fillStyle = t.wood[Math.floor(hash(r + seed, k, 22) * t.wood.length)];
        ctx.fillRect(Math.max(0, off + k * 0.9), r / rows, Math.min(0.88, 1 - Math.max(0, off + k * 0.9)), 1 / rows - 0.025);
      }
    }
    return;
  }
  if (t.metro) {
    ctx.fillStyle = t.grout;
    ctx.fillRect(0, 0, 1, 1);
    const rows = 6;
    ctx.fillStyle = t.metro;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 0.25;
      for (let k = -1; k < 3; k++) {
        const u0 = Math.max(0, off + k * 0.5 + 0.015), u1 = Math.min(1, off + (k + 1) * 0.5 - 0.015);
        if (u1 > u0) ctx.fillRect(u0, r / rows + 0.02, u1 - u0, 1 / rows - 0.04);
      }
    }
    return;
  }
  ctx.fillStyle = t.base;
  ctx.fillRect(0, 0, 1, 1);
  if (t.marble) {
    ctx.fillStyle = t.vein || 'rgba(100,116,139,0.55)';
    for (let k = 0; k < 3; k++) {
      const u = hash(seed, k, 23);
      ctx.beginPath();
      ctx.moveTo(u, 0); ctx.lineTo(u + 0.04, 0);
      ctx.lineTo(u + 0.35 * (k % 2 ? 1 : -1) + 0.03, 1); ctx.lineTo(u + 0.35 * (k % 2 ? 1 : -1), 1);
      ctx.closePath(); ctx.fill();
    }
  }
  // lesk
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(0.35, 1); ctx.lineTo(0, 0.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = t.grout;
  for (let k = 1; k < t.grid; k++) {
    ctx.fillRect(k / t.grid - 0.012, 0, 0.024, 1);
    ctx.fillRect(0, k / t.grid - 0.015, 1, 0.03);
  }
}

// Paletový regál: oranžové sloupky, modré nosníky, palety s krabicemi dlažby
const TILE_BOX = ['#d6b88d', '#c8a77a', '#e5d3b3', '#bfa27a'];
const SWATCH = ['#f8fafc', '#9ca3af', '#e7d3b0', '#3b82f6', '#a16207', '#c2410c', '#34d399', '#1f2937'];
function drawRack(seg, alpha) {
  const alongX = seg.w >= seg.h;
  const A0 = alongX ? seg.x : seg.y, L = alongX ? seg.w : seg.h;
  const D = alongX ? seg.h : seg.w; // hloubka regálu
  const B0 = alongX ? seg.y : seg.x;
  const box = (a, d, la, ld, zh, top, left, right) => alongX
    ? drawIsoBox(a, B0 + d, la, ld, zh, top, left, right, '', alpha)
    : drawIsoBox(B0 + d, a, ld, la, zh, top, left, right, '', alpha);
  const levels = [1, 16, 31];
  for (let lv = 0; lv < levels.length; lv++) {
    const z = levels[lv];
    ctx.save();
    ctx.translate(0, -z);
    // paleta
    box(A0 + 0.04, 0.08, L - 0.08, D - 0.12, 2, '#b45309', '#92400e', '#78350f');
    ctx.translate(0, -2);
    const r = hash(seg.x * 3 + lv, seg.y * 3, 31);
    if (r < 0.62) {
      // krabice s dlažbou (dvě vedle sebe, někdy na sobě)
      const n = 2;
      for (let k = 0; k < n; k++) {
        const col = TILE_BOX[Math.floor(hash(seg.x + k, seg.y + lv, 32) * TILE_BOX.length)];
        const a = A0 + 0.06 + k * (L - 0.12) / n, la = (L - 0.12) / n - 0.05;
        const stack = hash(seg.x, lv + k, 33) > 0.5 ? 2 : 1;
        for (let st = 0; st < stack; st++) {
          ctx.save();
          ctx.translate(0, -st * 5.5);
          box(a, 0.14, la, D - 0.22, 5, col, shadeColor(col, -22), shadeColor(col, -40));
          // nálepka se vzorkem na čelní straně
          ctx.save();
          ctx.globalAlpha = alpha;
          if (alongX) faceTransform('y', B0 + D - 0.08, a + la * 0.3, a + la * 0.7, 1, 4);
          else faceTransform('x', B0 + D - 0.08, a + la * 0.3, a + la * 0.7, 1, 4);
          ctx.fillStyle = SWATCH[Math.floor(hash(seg.x + k + st, seg.y + lv, 34) * SWATCH.length)];
          ctx.fillRect(0, 0, 1, 1);
          ctx.restore();
          ctx.restore();
        }
      }
    } else if (r < 0.9) {
      // stoh velkoformátových dlaždic ve fólii
      const col = ['#9ca3af', '#e5e7eb', '#78716c', '#d6d3d1'][Math.floor(hash(seg.y, seg.x + lv, 35) * 4)];
      for (let st = 0; st < 5; st++) {
        ctx.save();
        ctx.translate(0, -st * 1.8);
        box(A0 + 0.08, 0.12, L - 0.16, D - 0.2, 1.6, col, shadeColor(col, -18 - (st % 2) * 8), shadeColor(col, -36));
        ctx.restore();
      }
      ctx.save();
      ctx.translate(0, -9);
      box(A0 + 0.08, 0.12, L - 0.16, D - 0.2, 0.5, 'rgba(255,255,255,0.35)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0.15)');
      ctx.restore();
    }
    ctx.restore();
  }
  // přední nosníky
  for (const z of [14, 29, 44]) {
    ctx.save();
    ctx.translate(0, -z);
    box(A0, D - 0.08, L, 0.08, 2, '#2563eb', '#1d4ed8', '#1e40af');
    ctx.restore();
  }
  // sloupky (každá třetí sekce + konec)
  const posts = [];
  if (seg.i % 3 === 0) posts.push(A0);
  if (seg.i === seg.n - 1) posts.push(A0 + L - 0.08);
  for (const a of posts) {
    box(a, 0.02, 0.08, 0.08, seg.height, '#f97316', '#ea580c', '#c2410c');
    box(a, D - 0.1, 0.08, 0.08, seg.height, '#f97316', '#ea580c', '#c2410c');
  }
  ctx.globalAlpha = 1;
}

// Vzorník obkladů: sokl, středový panel, vzorkové desky po obou patrech
function drawStojan(seg, alpha) {
  const { x, y, w, h } = seg;
  drawIsoBox(x, y, w, h, 4, '#334155', '#1e293b', '#0f172a', '', alpha);
  ctx.save();
  ctx.translate(0, -4);
  const px = x + w * 0.4, pw = w * 0.2;
  drawIsoBox(px, y, pw, h, 50, '#e2e8f0', '#f1f5f9', '#cbd5e1', '', alpha);
  ctx.restore();
  const fx = px + pw + 0.01;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let row = 0; row < 2; row++) {
    const z0 = 10 + row * 17, z1 = z0 + 14;
    const t = TILE_SAMPLES[Math.floor(hash(y * 7, row, 40) * TILE_SAMPLES.length)];
    // rámeček
    ctx.save();
    faceTransform('x', fx, y + 0.05, y + h - 0.05, z0 - 1, z1 + 1);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
    ctx.save();
    faceTransform('x', fx + 0.005, y + 0.09, y + h - 0.09, z0, z1);
    ctx.beginPath(); ctx.rect(0, 0, 1, 1); ctx.clip();
    drawTilePattern(t, Math.floor(y * 7) + row);
    // cenovka
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0.04, 0.03, 0.34, 0.16);
    ctx.restore();
  }
  // hlavička s nápisem (text kreslí každý kousek, oříznutý na svou část)
  ctx.save();
  faceTransform('x', fx, y, y + h, 44, 53);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 1, 0.12);
  ctx.restore();
  const src = seg.src;
  const a = worldToIso(fx, y), b = worldToIso(fx, y + h);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 44); ctx.lineTo(b.x, b.y - 44); ctx.lineTo(b.x, b.y - 53); ctx.lineTo(a.x, a.y - 53);
  ctx.closePath(); ctx.clip();
  const ca = worldToIso(fx, src.y + src.h / 2);
  ctx.translate(ca.x, ca.y - 48.5);
  ctx.transform(1, -0.5, 0, 1, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.font = '900 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VZORKOVNA OBKLADŮ', 0, 0);
  ctx.restore();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Kancelářská příčka: látkový panel, hliníková lišta, matné sklo. Silná = pracovní ostrůvek.
function drawPartition(seg, alpha) {
  const { x, y, w, h, height } = seg;
  const alongX = w >= h;
  const thick = Math.min(w, h) > 0.5;
  let z = 0;
  if (thick) {
    drawIsoBox(x, y, w, h, 15, '#f1f5f9', '#cbd5e1', '#94a3b8', '', alpha);
    z = 15;
  }
  const tw = 0.12;
  const cx = alongX ? x : x + w / 2 - tw / 2, cy = alongX ? y + h / 2 - tw / 2 : y;
  const cw = alongX ? w : tw, ch = alongX ? tw : h;
  const fab = thick ? 10 : 14;
  ctx.save();
  ctx.translate(0, -z);
  if (thick) drawIsoBox(cx, cy, cw, ch, fab, '#475569', '#64748b', '#526079', '', alpha);
  else drawIsoBox(x, y, w, h, fab, '#475569', '#64748b', '#526079', '', alpha);
  ctx.translate(0, -fab);
  drawIsoBox(thick ? cx : x, thick ? cy : y, thick ? cw : w, thick ? ch : h, 2, '#e2e8f0', '#cbd5e1', '#94a3b8', '', alpha);
  ctx.translate(0, -2);
  const gh = height + 10 - fab - 2 - z;
  drawIsoBox(cx, cy, cw, ch, gh, 'rgba(226,232,240,0.5)', 'rgba(186,230,253,0.32)', 'rgba(148,163,184,0.35)', '', alpha);
  // matný pruh s tečkami
  ctx.save();
  ctx.globalAlpha = alpha;
  if (alongX) faceTransform('y', cy + ch, cx, cx + cw, gh * 0.4, gh * 0.55);
  else faceTransform('x', cx + cw, cy, cy + ch, gh * 0.4, gh * 0.55);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
  ctx.translate(0, -gh);
  drawIsoBox(cx, cy, cw, ch, 1.5, '#cbd5e1', '#94a3b8', '#64748b', '', alpha);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// zásuvky / dvířka: řádky na viditelných stranách kvádru
function faceLines(x, y, w, h, z0, z1, rows, color, handle) {
  for (const [axis, c, a0, a1] of [['y', y + h, x, x + w], ['x', x + w, y, y + h]]) {
    ctx.save();
    faceTransform(axis, c, a0, a1, z0, z1);
    ctx.fillStyle = color;
    for (let k = 1; k < rows; k++) ctx.fillRect(0.04, k / rows - 0.012, 0.92, 0.024);
    if (handle) {
      ctx.fillStyle = handle;
      for (let k = 0; k < rows; k++) ctx.fillRect(0.4, (k + 0.62) / rows, 0.2, 0.05);
    }
    ctx.restore();
  }
}

function drawCabinet(s, alpha) {
  drawIsoBox(s.x, s.y, s.w, s.h, s.height, '#cbd5e1', '#94a3b8', '#7c8aa0', '', alpha);
  ctx.globalAlpha = alpha;
  faceLines(s.x, s.y, s.w, s.h, 2, s.height - 1, 4, 'rgba(30,41,59,0.45)', '#e2e8f0');
  // šanony nahoře
  ctx.save();
  ctx.translate(0, -s.height);
  const cols = ['#ef4444', '#3b82f6', '#facc15', '#22c55e'];
  for (let k = 0; k < 3; k++) {
    drawIsoBox(s.x + 0.08 + k * 0.15, s.y + 0.12, 0.12, s.h - 0.24, 9, cols[k], shadeColor(cols[k], -25), shadeColor(cols[k], -45), '', alpha);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawPrinter(s, alpha) {
  // stolek
  drawIsoBox(s.x, s.y, s.w, s.h, 8, '#475569', '#334155', '#1e293b', '', alpha);
  ctx.save();
  ctx.translate(0, -8);
  drawIsoBox(s.x + 0.04, s.y + 0.04, s.w - 0.08, s.h - 0.08, 9, '#f1f5f9', '#d1d5db', '#9ca3af', '', alpha);
  ctx.translate(0, -9);
  drawIsoBox(s.x + 0.1, s.y + 0.1, s.w - 0.3, s.h - 0.2, 2, '#334155', '#1f2937', '#111827', '', alpha);
  // papír v zásobníku
  drawIsoBox(s.x + s.w - 0.22, s.y + 0.12, 0.16, s.h - 0.24, 1.5, '#ffffff', '#e5e7eb', '#d1d5db', '', alpha);
  const q = worldToIso(s.x + s.w - 0.05, s.y + s.h - 0.1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = Math.floor(G.time * 2 + s.x) % 3 === 0 ? '#22c55e' : '#14532d';
  ctx.beginPath(); ctx.arc(q.x, q.y + 4, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

// tabule na stěně (rovina rovnoběžná s osou x)
function drawBoard(d) {
  ctx.save();
  faceTransform('y', d.y + 0.02, d.x1, d.x2, d.z1 - 1, d.z2 + 1);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0.02, 0.05, 0.96, 0.9);
  // graf tržeb a čmáranice fixou
  const bars = [0.55, 0.7, 0.45, 0.8, 0.3];
  bars.forEach((v, i) => {
    ctx.fillStyle = i === 4 ? '#ef4444' : '#2563eb';
    ctx.fillRect(0.08 + i * 0.08, 0.12, 0.05, v * 0.6);
  });
  ctx.fillStyle = '#16a34a';
  for (let k = 0; k < 4; k++) ctx.fillRect(0.55, 0.75 - k * 0.16, 0.18 + hash(k, 2, 41) * 0.2, 0.04);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0.5, 0.12, 0.4, 0.04);
  ctx.restore();
  const a = worldToIso(d.x1, d.y), b = worldToIso(d.x2, d.y);
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2 - d.z2 + 4);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLÁN Q4 !!!', 6, 0);
  ctx.restore();
}

// ----- plakáty na zdech -----
function posterIcon(d) {
  // kreslí se v jednotkovém čtverci (u doprava, v nahoru), spodní polovina plakátu
  const c = d.fg;
  switch (d.icon) {
    case 'vana':
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0.18, 0.14, 0.64, 0.2);
      ctx.fillStyle = '#93c5fd'; ctx.fillRect(0.22, 0.28, 0.56, 0.05);
      ctx.fillStyle = c; ctx.fillRect(0.22, 0.08, 0.05, 0.07); ctx.fillRect(0.73, 0.08, 0.05, 0.07);
      ctx.fillRect(0.7, 0.34, 0.03, 0.14);
      break;
    case 'tile':
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        ctx.fillStyle = ['#60a5fa', '#e0f2fe', '#facc15', '#93c5fd'][(i + j) % 4];
        ctx.fillRect(0.12 + i * 0.19, 0.08 + j * 0.13, 0.17, 0.11);
      }
      break;
    case 'kout':
      ctx.fillStyle = 'rgba(147,197,253,0.6)'; ctx.fillRect(0.25, 0.06, 0.5, 0.45);
      ctx.fillStyle = c; ctx.fillRect(0.25, 0.06, 0.03, 0.45); ctx.fillRect(0.72, 0.06, 0.03, 0.45); ctx.fillRect(0.25, 0.48, 0.5, 0.03);
      ctx.fillStyle = '#e2e8f0'; for (let k = 0; k < 4; k++) ctx.fillRect(0.38 + k * 0.07, 0.15 + (k % 2) * 0.06, 0.015, 0.22);
      break;
    case 'percent':
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.ellipse(0.5, 0.28, 0.24, 0.2, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'people':
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = k === 1 ? '#1e3a8a' : '#334155';
        ctx.beginPath(); ctx.ellipse(0.3 + k * 0.2, 0.38, 0.05, 0.06, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(0.24 + k * 0.2, 0.08, 0.12, 0.22);
      }
      break;
    case 'warn':
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.moveTo(0.5, 0.52); ctx.lineTo(0.72, 0.1); ctx.lineTo(0.28, 0.1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(0.5, 0.44); ctx.lineTo(0.66, 0.14); ctx.lineTo(0.34, 0.14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#111827'; ctx.fillRect(0.4, 0.2, 0.2, 0.1); ctx.fillRect(0.56, 0.2, 0.02, 0.18);
      // šrafování po stranách
      for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#111827' : '#facc15'; ctx.fillRect(k / 6, 0, 1 / 6, 0.05); }
      break;
    case 'helmet':
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.ellipse(0.5, 0.18, 0.26, 0.26, 0, 0, Math.PI); ctx.fill();
      ctx.fillRect(0.2, 0.16, 0.6, 0.05);
      break;
  }
}

function drawPoster(d) {
  ctx.save();
  faceTransform(d.axis, d.c + (d.axis === 'y' ? 0.01 : 0.01), d.a1, d.a2, d.z1 - 1, d.z2 + 1);
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
  ctx.save();
  faceTransform(d.axis, d.c + 0.015, d.a1 + 0.05, d.a2 - 0.05, d.z1, d.z2);
  ctx.fillStyle = d.bg;
  ctx.fillRect(0, 0, 1, 1);
  posterIcon(d);
  // lesk
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(0.3, 1); ctx.lineTo(0, 0.55); ctx.closePath(); ctx.fill();
  ctx.restore();
  // texty (zkosené podle zdi)
  const mid = (d.a1 + d.a2) / 2;
  const q = d.axis === 'y' ? worldToIso(mid, d.c) : worldToIso(d.c, mid);
  const a = d.axis === 'y' ? worldToIso(d.a1, d.c) : worldToIso(d.c, d.a1);
  const b = d.axis === 'y' ? worldToIso(d.a2, d.c) : worldToIso(d.c, d.a2);
  const w = Math.abs(b.x - a.x) * 0.9;
  const h = d.z2 - d.z1;
  ctx.save();
  ctx.translate(q.x, q.y - d.z1);
  ctx.transform(1, d.axis === 'y' ? 0.5 : -0.5, 0, 1, 0, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = d.fg;
  ctx.font = `900 ${Math.max(4, Math.min(8, h * 0.26))}px sans-serif`;
  ctx.fillText(d.title, 0, -h * 0.78, w);
  ctx.font = `bold ${Math.max(3, Math.min(5, h * 0.16))}px sans-serif`;
  ctx.fillText(d.sub, 0, -h * 0.6, w);
  ctx.restore();
}

// ----- zázemí: kuchyňka, šatna, WC -----
function drawCounter(it) {
  const { x, y, w, h } = it;
  // horní skříňky na stěně
  ctx.save();
  ctx.translate(0, -27);
  drawIsoBox(x, y, w, 0.38, 11, '#f8fafc', '#e2e8f0', '#cbd5e1');
  ctx.restore();
  ctx.save();
  faceTransform('y', y + 0.38, x, x + w, 27, 38);
  ctx.fillStyle = 'rgba(100,116,139,0.6)';
  for (let k = 1; k < 5; k++) ctx.fillRect(k / 5 - 0.004, 0.06, 0.008, 0.88);
  ctx.restore();
  // spodní skříňky
  drawIsoBox(x, y, w, h, 14, '#f8fafc', '#e2e8f0', '#cbd5e1');
  ctx.save();
  faceTransform('y', y + h, x, x + w, 1, 13);
  ctx.fillStyle = 'rgba(100,116,139,0.55)';
  for (let k = 1; k < 5; k++) ctx.fillRect(k / 5 - 0.004, 0.05, 0.008, 0.9);
  ctx.fillStyle = '#64748b';
  for (let k = 0; k < 5; k++) ctx.fillRect(k / 5 + 0.08, 0.78, 0.04, 0.06);
  ctx.restore();
  // pracovní deska
  ctx.save();
  ctx.translate(0, -14);
  drawIsoBox(x - 0.02, y, w + 0.04, h + 0.04, 2, '#57534e', '#44403c', '#292524');
  ctx.translate(0, -2);
  // dřez s baterií
  const sx = x + 0.45;
  drawIsoBox(sx, y + 0.18, 0.7, 0.48, 0.5, '#94a3b8', '#64748b', '#475569');
  const fq = worldToIso(sx + 0.35, y + 0.14);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(fq.x, fq.y); ctx.lineTo(fq.x, fq.y - 8); ctx.lineTo(fq.x + 4, fq.y - 6); ctx.stroke();
  // mikrovlnka
  const mx = x + 1.5;
  drawIsoBox(mx, y + 0.1, 0.65, 0.48, 9, '#e5e7eb', '#d1d5db', '#9ca3af');
  ctx.save();
  faceTransform('y', y + 0.58, mx, mx + 0.65, 1, 8);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0.06, 0.12, 0.62, 0.76);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(0.76, 0.66, 0.18, 0.14);
  ctx.restore();
  // kávovar + hrnek
  const kx = x + 2.45;
  drawIsoBox(kx, y + 0.1, 0.35, 0.42, 12, '#1f2937', '#111827', '#030712');
  const kq = worldToIso(kx + 0.35, y + 0.5);
  ctx.fillStyle = Math.floor(G.time * 1.5) % 2 ? '#ef4444' : '#7f1d1d';
  ctx.beginPath(); ctx.arc(kq.x - 4, kq.y - 9, 1.2, 0, Math.PI * 2); ctx.fill();
  drawIsoBox(kx + 0.5, y + 0.4, 0.1, 0.1, 3.5, '#f87171', '#ef4444', '#b91c1c');
  // rychlovarná konvice
  drawIsoBox(x + 2.95, y + 0.2, 0.22, 0.22, 7, '#e2e8f0', '#cbd5e1', '#94a3b8');
  ctx.restore();
}

function drawFridge(it) {
  const { x, y, w, h } = it;
  drawIsoBox(x, y, w, h, 36, '#f8fafc', '#e5e7eb', '#cbd5e1');
  ctx.save();
  faceTransform('x', x + w, y, y + h, 0, 36);
  ctx.fillStyle = 'rgba(100,116,139,0.6)';
  ctx.fillRect(0.04, 0.62, 0.92, 0.015);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0.12, 0.66, 0.05, 0.2);
  ctx.fillRect(0.12, 0.35, 0.05, 0.2);
  // magnetky a papírek
  ctx.fillStyle = '#facc15'; ctx.fillRect(0.5, 0.75, 0.2, 0.12);
  ctx.fillStyle = '#ef4444'; ctx.fillRect(0.75, 0.82, 0.07, 0.05);
  ctx.fillStyle = '#3b82f6'; ctx.fillRect(0.4, 0.45, 0.08, 0.05);
  ctx.restore();
}

function drawTable(it) {
  const { x, y, w, h } = it;
  for (const [lx, ly] of [[x + 0.05, y + 0.05], [x + w - 0.12, y + 0.05], [x + 0.05, y + h - 0.12], [x + w - 0.12, y + h - 0.12]]) {
    drawIsoBox(lx, ly, 0.07, 0.07, 12, '#57534e', '#44403c', '#292524');
  }
  ctx.save();
  ctx.translate(0, -12);
  drawIsoBox(x, y, w, h, 2, '#d6a46b', '#b07d45', '#8a5a2b');
  ctx.translate(0, -2);
  // hrnky, talíř s rohlíkem, krabice od pizzy
  drawIsoBox(x + 0.2, y + 0.2, 0.1, 0.1, 3.5, '#f8fafc', '#e2e8f0', '#cbd5e1');
  drawIsoBox(x + 0.8, y + 0.6, 0.1, 0.1, 3.5, '#60a5fa', '#3b82f6', '#2563eb');
  const pq = worldToIso(x + 0.45, y + 0.6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(pq.x, pq.y, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.beginPath(); ctx.ellipse(pq.x, pq.y - 1, 3.5, 1.6, 0.3, 0, Math.PI * 2); ctx.fill();
  drawIsoBox(x + 0.6, y + 0.1, 0.42, 0.38, 1.5, '#f5f5f4', '#e7e5e4', '#d6d3d1');
  ctx.restore();
}

function drawChair(it) {
  const q = worldToIso(it.x, it.y);
  ctx.fillStyle = '#334155';
  ctx.fillRect(q.x - 5, q.y - 8, 1.5, 8); ctx.fillRect(q.x + 3.5, q.y - 8, 1.5, 8);
  drawIsoBox(it.x - 0.18, it.y - 0.18, 0.36, 0.36, 0.1, '#334155', '#334155', '#334155');
  ctx.save();
  ctx.translate(0, -8);
  drawIsoBox(it.x - 0.18, it.y - 0.18, 0.36, 0.36, 1.5, '#0ea5e9', '#0284c7', '#0369a1');
  ctx.restore();
}

function drawBin(it) {
  const q = worldToIso(it.x, it.y);
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(q.x - 5, q.y - 12); ctx.lineTo(q.x + 5, q.y - 12); ctx.lineTo(q.x + 4, q.y); ctx.lineTo(q.x - 4, q.y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.beginPath(); ctx.ellipse(q.x, q.y - 12, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
}

function drawLockers(it) {
  const { x, y, w, h } = it;
  drawIsoBox(x, y, w, h, 38, '#93c5fd', '#60a5fa', '#3b82f6');
  ctx.save();
  faceTransform('x', x + w, y, y + h, 1, 37);
  const n = 6;
  ctx.fillStyle = 'rgba(30,58,138,0.55)';
  for (let k = 1; k < n; k++) ctx.fillRect(k / n - 0.004, 0, 0.008, 1);
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = 'rgba(30,58,138,0.45)';
    for (let v = 0; v < 3; v++) ctx.fillRect(k / n + 0.04, 0.82 - v * 0.04, 0.08, 0.015);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(k / n + 0.12, 0.45, 0.02, 0.1);
  }
  ctx.restore();
}

function drawInterior(it) {
  switch (it.type) {
    case 'counter': return drawCounter(it);
    case 'fridge': return drawFridge(it);
    case 'table': return drawTable(it);
    case 'chair': return drawChair(it);
    case 'bin': return drawBin(it);
    case 'lockers': return drawLockers(it);
    case 'toilet': return drawProp({ type: 'wc', x: it.x, y: it.y, flash: 0 });
  }
}

// ---------- Kvádr ----------
function drawIsoBox(wx, wy, w, h, zh, top, left, right, label = '', alpha = 1) {
  const p1 = worldToIso(wx, wy), p2 = worldToIso(wx + w, wy);
  const p3 = worldToIso(wx + w, wy + h), p4 = worldToIso(wx, wy + h);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = left;
  ctx.beginPath();
  ctx.moveTo(p4.x, p4.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p3.x, p3.y - zh); ctx.lineTo(p4.x, p4.y - zh);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = right;
  ctx.beginPath();
  ctx.moveTo(p3.x, p3.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p2.x, p2.y - zh); ctx.lineTo(p3.x, p3.y - zh);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y - zh); ctx.lineTo(p2.x, p2.y - zh); ctx.lineTo(p3.x, p3.y - zh); ctx.lineTo(p4.x, p4.y - zh);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  if (label) {
    const c = worldToIso(wx + w / 2, wy + h / 2);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, c.x, c.y - zh + 3);
  }
  ctx.globalAlpha = 1;
}

function shadow(x, y, rx, ry) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- Zboží ----------
function drawProp(pr) {
  const iso = worldToIso(pr.x, pr.y);
  if (pr.broken) {
    ctx.fillStyle = '#cbd5e1';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7 + pr.x;
      ctx.beginPath();
      ctx.moveTo(iso.x + Math.cos(a) * 12, iso.y + Math.sin(a) * 5);
      ctx.lineTo(iso.x + Math.cos(a) * 12 + 5, iso.y + Math.sin(a) * 5 + 2);
      ctx.lineTo(iso.x + Math.cos(a) * 12 + 1, iso.y + Math.sin(a) * 5 + 5);
      ctx.fill();
    }
    return;
  }
  const f = pr.flash > 0;
  const white = f ? '#ffffff' : '#f8fafc';
  switch (pr.type) {
    case 'vana':
      drawIsoBox(pr.x - 0.55, pr.y - 0.3, 1.1, 0.6, 14, white, f ? '#fff' : '#e2e8f0', f ? '#fff' : '#cbd5e1');
      // vnitřek vany
      {
        const a = worldToIso(pr.x - 0.45, pr.y - 0.2), b = worldToIso(pr.x + 0.45, pr.y - 0.2);
        const c = worldToIso(pr.x + 0.45, pr.y + 0.2), d = worldToIso(pr.x - 0.45, pr.y + 0.2);
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - 14); ctx.lineTo(b.x, b.y - 14); ctx.lineTo(c.x, c.y - 14); ctx.lineTo(d.x, d.y - 14);
        ctx.closePath(); ctx.fill();
      }
      break;
    case 'wc':
      drawIsoBox(pr.x - 0.2, pr.y - 0.25, 0.4, 0.5, 12, white, '#cbd5e1', '#94a3b8');
      drawIsoBox(pr.x + 0.1, pr.y - 0.25, 0.15, 0.5, 26, white, '#e2e8f0', '#cbd5e1');
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(iso.x - 4, iso.y - 13, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.stroke();
      break;
    case 'umyvadlo':
      drawIsoBox(pr.x - 0.1, pr.y - 0.1, 0.2, 0.2, 18, '#94a3b8', '#64748b', '#475569');
      ctx.fillStyle = white;
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y - 20, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.ellipse(iso.x, iso.y - 20, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'stul':
      drawIsoBox(pr.x - 0.5, pr.y - 0.35, 1, 0.7, 16, f ? '#fff' : '#a16207', '#854d0e', '#713f12');
      break;
    default:
      drawIsoBox(pr.x - 0.4, pr.y - 0.4, 0.8, 0.8, 16, f ? '#fff' : '#d97706', '#b45309', '#92400e', 'PALETA');
  }
}

// ---------- Postavy ----------
function screenFacing(fx, fy) {
  const i = worldToIso(fx, fy);
  return { sx: i.x >= 0 ? 1 : -1, away: i.y < -2, angle: Math.atan2(i.y, i.x) };
}

function drawPentagram(p) {
  ctx.save();
  ctx.scale(1, 0.5);
  ctx.rotate(p.duckAngle * 0.4);
  ctx.strokeStyle = `rgba(255,35,35,${0.55 + Math.sin(G.time * 6) * 0.2})`;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = '#ff0000';
  ctx.shadowBlur = blur(10);
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * 36, y = Math.sin(a) * 36;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

// Obíhající satanistická kachnička (d = pozice ve světě, a = úhel oběhu)
function drawOrbitDuck(d) {
  const pos = worldToIso(d.x, d.y);
  // směr pohybu po kruhu -> otočení na obrazovce
  const dir = worldToIso(-Math.sin(d.a), Math.cos(d.a));
  const flip = dir.x >= 0 ? 1 : -1;
  const z = 30 + Math.sin(G.time * 8 + d.a) * 4;
  shadow(pos.x, pos.y, 9, 4.5);
  ctx.save();
  ctx.translate(pos.x, pos.y - z);
  ctx.scale(flip * 1.25, 1.25);
  ctx.fillStyle = 'rgba(239,68,68,0.3)';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(0, 2, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(4, -5, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.moveTo(9, -5); ctx.lineTo(15, -3); ctx.lineTo(9, -1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(1, -10); ctx.lineTo(-1, -17); ctx.lineTo(4, -10);
  ctx.moveTo(5, -10); ctx.lineTo(8, -17); ctx.lineTo(9, -10);
  ctx.fill();
  ctx.fillStyle = '#ff0000';
  ctx.fillRect(5, -7, 2.5, 2.5);
  ctx.restore();
}

// Letící záchod
function drawToilet(w) {
  const t = toiletPosition(w);
  const pos = worldToIso(t.x, t.y);
  ctx.save();
  ctx.translate(pos.x, pos.y - t.z);
  ctx.rotate(t.rot);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  // nádržka
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath(); ctx.roundRect(-9, -16, 18, 9, 2); ctx.fill(); ctx.stroke();
  // mísa
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.ellipse(0, -2, 11, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath(); ctx.ellipse(0, -2.5, 6.5, 3, 0, 0, Math.PI * 2); ctx.fill();
  // noha
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath(); ctx.moveTo(-5, 3); ctx.lineTo(5, 3); ctx.lineTo(3, 11); ctx.lineTo(-3, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// Na zemi: kam záchod dopadne, šplouchnutí a louže
function drawGroundSkillFx() {
  for (const pd of G.puddles) {
    const pos = worldToIso(pd.x, pd.y);
    const t = pd.life / pd.maxLife;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(1, 0.5);
    ctx.fillStyle = `rgba(56,189,248,${0.35 * Math.min(1, t * 2)})`;
    ctx.beginPath();
    const R = pd.r * ISO_RADIUS;
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rr = R * (0.8 + 0.2 * Math.sin(a * 3 + pd.seed));
      i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const w of G.toilets) {
    const pos = worldToIso(w.x1, w.y1);
    const k = Math.min(1, w.t / w.dur);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(1, 0.5);
    ctx.strokeStyle = `rgba(14,165,233,${0.3 + k * 0.5})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, G.player.wcRadius * ISO_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(15,23,42,${0.15 + k * 0.25})`;
    ctx.beginPath();
    ctx.arc(0, 0, 14 * (0.5 + k * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const sp of G.splashes) {
    const pos = worldToIso(sp.x, sp.y);
    const t = 1 - sp.life / sp.maxLife;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(1, 0.5);
    ctx.strokeStyle = `rgba(125,211,252,${1 - t})`;
    ctx.lineWidth = 6 * (1 - t) + 1;
    ctx.beginPath();
    ctx.arc(0, 0, sp.r * ISO_RADIUS * (0.3 + t * 0.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // sloupec vody
    if (t < 0.6) {
      ctx.fillStyle = `rgba(186,230,253,${0.8 - t})`;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 20 * (1 - t), 10 * (1 - t) + 3, 22 * (1 - t), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// staré zažloutlé WC sedátko (důchodce ho reklamuje)
function drawSeat(cx, cy, rot, k) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(k, k);
  // otevřené víko za sedátkem
  ctx.fillStyle = '#d6d3c4';
  ctx.strokeStyle = '#78716c'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.ellipse(0, -9.5, 7.5, 5, 0, Math.PI, Math.PI * 2); ctx.lineTo(7.5, -8); ctx.lineTo(-7.5, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
  // pant
  ctx.fillStyle = '#a8a29e';
  ctx.fillRect(-6, -9.5, 12, 2.4);
  ctx.fillStyle = '#57534e';
  ctx.fillRect(-5, -9, 2, 1.4); ctx.fillRect(3, -9, 2, 1.4);
  // prstenec s otvorem
  const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, 10);
  g.addColorStop(0, '#fefce8'); g.addColorStop(1, '#e7dfb4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(0, 0.8, 4.8, 6.3, 0, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 10, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0.8, 4.8, 6.3, 0, 0, Math.PI * 2); ctx.stroke();
  // zažloutlé skvrny, hnědé fleky a prasklina
  ctx.fillStyle = 'rgba(202,138,4,0.35)';
  ctx.beginPath(); ctx.ellipse(-6, 3, 2.2, 3.5, 0.3, 0, Math.PI * 2); ctx.ellipse(5.5, 6, 2.4, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#713f12';
  ctx.beginPath(); ctx.arc(-6.4, -3, 1.3, 0, Math.PI * 2); ctx.arc(6.2, 1.5, 1.6, 0, Math.PI * 2); ctx.arc(1, 8.6, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#57534e'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(6.5, -5); ctx.lineTo(7.8, -3); ctx.lineTo(6.9, -1.5); ctx.stroke();
  // moucha
  const t = (G.time || 0) * 7;
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(Math.cos(t) * 11, -4 + Math.sin(t * 1.3) * 5, 0.9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHeldItem(kind, angle, s) {
  ctx.save();
  ctx.rotate(angle);
  switch (kind) {
    case 'stetka':
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, -1.8 * s, 20 * s, 3.6 * s);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(22 * s, 0, 5 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'uctenka':
      ctx.fillStyle = '#fff';
      ctx.fillRect(2, -5, 8, 11);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(3.5, -3, 5, 1); ctx.fillRect(3.5, 0, 5, 1); ctx.fillRect(3.5, 3, 4, 1);
      break;
    case 'katalog':
      ctx.fillStyle = '#facc15';
      ctx.fillRect(2, -6, 10, 13);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(3, -4, 8, 3);
      break;
    case 'sedatko':
      drawSeat(12, 0, 0.3, 1.25);
      break;
    case 'kladivo':
      ctx.fillStyle = '#92400e';
      ctx.fillRect(0, -1.5, 16, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(14, -5, 6, 10);
      break;
    case 'kufr':
      ctx.fillStyle = '#422006';
      ctx.fillRect(2, -2, 14, 11);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(7, -4, 4, 2);
      break;
    case 'aktovka':
      ctx.fillStyle = '#eab308';
      ctx.strokeStyle = '#713f12';
      ctx.lineWidth = 1;
      ctx.fillRect(2, -2, 15, 11);
      ctx.strokeRect(2, -2, 15, 11);
      ctx.fillStyle = '#713f12';
      ctx.fillRect(8, -4, 4, 2);
      break;
    case 'kyblik':
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.moveTo(2, -4); ctx.lineTo(16, -4); ctx.lineTo(14, 9); ctx.lineTo(4, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d6b26e';
      ctx.fillRect(3, -4, 12, 3);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(9, -4, 7, Math.PI, Math.PI * 2); ctx.stroke();
      break;
    case 'kabelka':
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath(); ctx.roundRect(2, -2, 16, 12, 3); ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(10, -2, 6, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.fillRect(8, 2, 4, 3);
      break;
    case 'hasak':
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, -2.5, 26, 5);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(24, -8); ctx.lineTo(32, -8); ctx.lineTo(32, -3); ctx.lineTo(27, -3); ctx.lineTo(27, 3); ctx.lineTo(32, 3); ctx.lineTo(32, 8); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.fillRect(2, -2.5, 9, 5);
      break;
    case 'telefon':
      ctx.fillStyle = '#0f172a'; ctx.fillRect(3, -5, 6, 10);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(4, -4, 4, 7);
      break;
  }
  ctx.restore();
}

// Obecná postavička
function drawFigure(o) {
  const s = o.scale;
  const bob = o.moving ? Math.abs(Math.sin(o.walk)) * 1.6 : 0;
  const legSwing = o.moving ? Math.sin(o.walk) * 3.5 : 0;
  const flash = o.flash;

  // nohy
  ctx.fillStyle = flash ? '#fff' : o.pants;
  ctx.fillRect(-6 * s, (-14 + legSwing * 0.3) * s, 5 * s, (14 - legSwing * 0.3) * s);
  ctx.fillRect(1 * s, (-14 - legSwing * 0.3) * s, 5 * s, (14 + legSwing * 0.3) * s);
  ctx.fillStyle = flash ? '#fff' : '#0f172a';
  ctx.fillRect(-7 * s, -3 * s + Math.max(0, legSwing) * 0.3, 7 * s, 3 * s);
  ctx.fillRect(0, -3 * s + Math.max(0, -legSwing) * 0.3, 7 * s, 3 * s);

  ctx.translate(0, -bob);

  // trup
  const bw = o.bodyW * s;
  const bh = 22 * s;
  const top = -14 * s - bh;
  ctx.fillStyle = flash ? '#fff' : o.shirt;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-bw / 2, top, bw, bh, 5 * s);
  ctx.fill();
  ctx.stroke();
  if (o.torsoDetail && !flash) o.torsoDetail(bw, bh, top);

  // ruce
  if (o.arms) {
    ctx.fillStyle = flash ? '#fff' : o.armColor;
    ctx.beginPath();
    ctx.arc(-bw / 2 - 3 * s, top + 7 * s, o.armSize * s, 0, Math.PI * 2);
    ctx.arc(bw / 2 + 3 * s, top + 7 * s, o.armSize * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // hlava
  const hy = top - 8.5 * s;
  ctx.fillStyle = flash ? '#fff' : o.skin;
  ctx.beginPath();
  ctx.arc(0, hy, 8.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!flash && o.headDetail) o.headDetail(hy, s);

  // oči
  if (!o.away && !flash) {
    const ex = o.sx * 2.5 * s;
    ctx.fillStyle = o.eyeColor || '#0f172a';
    ctx.fillRect(ex - 3.5 * s, hy - 1.5 * s, 2 * s, 2.5 * s);
    ctx.fillRect(ex + 1.5 * s, hy - 1.5 * s, 2 * s, 2.5 * s);
    if (o.angry) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - 4.5 * s, hy - 5 * s); ctx.lineTo(ex - 1 * s, hy - 3 * s);
      ctx.moveTo(ex + 4.5 * s, hy - 5 * s); ctx.lineTo(ex + 1 * s, hy - 3 * s);
      ctx.stroke();
    }
  }

  // předmět v ruce
  if (o.held) {
    ctx.save();
    ctx.translate(o.sx * (bw / 2 + 2 * s), top + 9 * s);
    drawHeldItem(o.held, o.heldAngle, s);
    ctx.restore();
  }
  return hy;
}

function drawPlayer(p) {
  const pos = worldToIso(p.x, p.y);
  const f = screenFacing(p.faceX, p.faceY);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (p.tantrum) drawPentagram(p);
  shadow(0, 0, 14 * p.scale, 7 * p.scale);
  if (p.invuln > 0 && p.hurtFlash <= 0 && Math.floor(G.time * 30) % 2 === 0) ctx.globalAlpha = 0.6;

  // úhel štětky: k myši + máchnutí
  let held = f.angle;
  if (p.swing > 0) held += (0.5 - p.swing / 0.22) * 2.4 * f.sx;
  drawPeet(ctx, {
    s: p.scale,
    tantrum: p.tantrum,
    sx: f.sx,
    away: f.away,
    moving: p.moving,
    walk: p.walk,
    flash: p.hurtFlash > 0.2,
    time: G.time,
    heldAngle: held
  });
  ctx.restore();
  ctx.globalAlpha = 1;
}

const ENEMY_LOOK = {
  zakaznik: e => ({ pants: '#334155', shirt: e.color, skin: '#fed7aa', bodyW: 16, held: 'uctenka',
    headDetail: (hy, s) => { ctx.fillStyle = '#57534e'; ctx.beginPath(); ctx.arc(0, hy - 2 * s, 8.5 * s, Math.PI, Math.PI * 2); ctx.fill(); } }),
  remeslnik: e => ({ pants: '#1d4ed8', shirt: '#f97316', skin: '#fdba74', bodyW: 17, held: 'kladivo',
    torsoDetail: (bw, bh, top) => { ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-bw / 2, top + bh * 0.45, bw, 3 * e.scale); },
    headDetail: (hy, s) => { ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, hy - 2 * s, 9.5 * s, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(-11 * s, hy - 3 * s, 22 * s, 2.5 * s); } }),
  karen: e => ({ pants: '#581c87', shirt: e.color, skin: '#fed7aa', bodyW: 15, held: 'katalog',
    headDetail: (hy, s) => {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-10 * s, hy + 6 * s);
      ctx.quadraticCurveTo(-13 * s, hy - 12 * s, 2 * s, hy - 10 * s);
      ctx.quadraticCurveTo(14 * s, hy - 8 * s, 10 * s, hy + 2 * s);
      ctx.lineTo(5 * s, hy - 4 * s);
      ctx.lineTo(-6 * s, hy - 3 * s);
      ctx.closePath();
      ctx.fill();
    } }),
  duchodce: e => ({ pants: '#57534e', shirt: '#78716c', skin: '#fed7aa', bodyW: 16, held: 'sedatko',
    headDetail: (hy, s) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.arc(-7 * s, hy - 1 * s, 3.5 * s, 0, Math.PI * 2); ctx.arc(7 * s, hy - 1 * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
      ctx.strokeRect(-5 * s, hy - 2 * s, 4 * s, 3 * s); ctx.strokeRect(1 * s, hy - 2 * s, 4 * s, 3 * s);
    } }),
  gangster: e => ({ pants: '#111827', shirt: '#111827', skin: '#f1c7a1', bodyW: 27, held: 'telefon',
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      // bílé pruhy teplákovky
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-bw / 2 + 1.5 * s, top + 2 * s, 1.6 * s, bh - 4 * s);
      ctx.fillRect(bw / 2 - 3.1 * s, top + 2 * s, 1.6 * s, bh - 4 * s);
      // zip a břicho
      ctx.strokeStyle = '#374151'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, top + 2 * s); ctx.lineTo(0, top + bh); ctx.stroke();
      // zlatý řetěz
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2 * s;
      ctx.beginPath(); ctx.arc(0, top - 2 * s, 8 * s, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(0, top + 6.5 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    },
    headDetail: (hy, s) => {
      // kšiltovka
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(0, hy - 2 * s, 9 * s, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-2 * s, hy - 3.5 * s, 13 * s, 2.5 * s);
      // sluneční brýle
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6.5 * s, hy - 1.5 * s, 13 * s, 3.5 * s);
      ctx.fillStyle = 'rgba(148,163,184,0.6)';
      ctx.fillRect(-5 * s, hy - 1 * s, 3 * s, 1 * s);
      // dvojitá brada
      ctx.strokeStyle = '#d9a37e'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, hy + 6 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } }),
  parta: e => ({ pants: e.color, shirt: e.color, skin: '#e8b48f', bodyW: 28, held: null, arms: true, armColor: e.color, armSize: 6,
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      // šusťáková teplákovka se třemi pruhy a zipem
      ctx.fillStyle = '#f8fafc';
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) ctx.fillRect(sx * (bw / 2 - 2.2 * s - k * 1.6 * s) - 0.5 * s, top + 2 * s, 0.9 * s, bh - 4 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(-bw / 2 + 4 * s, top + bh * 0.35, bw - 8 * s, 3 * s);
      ctx.strokeStyle = 'rgba(15,23,42,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, top + 1 * s); ctx.lineTo(0, top + bh - 1 * s); ctx.stroke();
      // břicho
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.ellipse(0, top + bh * 0.72, bw * 0.38, bh * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    },
    headDetail: (hy, s) => {
      // krátký sestřih a strniště
      ctx.fillStyle = '#3f3f46';
      ctx.beginPath(); ctx.arc(0, hy - 3 * s, 8.3 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      ctx.fillStyle = 'rgba(63,63,70,0.35)';
      ctx.beginPath(); ctx.arc(0, hy + 3 * s, 6.5 * s, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#c08a64'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, hy + 6.5 * s, 5.5 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } }),
  chodik: e => ({ pants: '#78716c', shirt: '#a8a29e', skin: '#fed7aa', bodyW: 15, held: null,
    torsoDetail: (bw, bh, top) => {
      ctx.fillStyle = '#78716c';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, top + 5 * e.scale + i * 5 * e.scale, 1.2, 0, Math.PI * 2); ctx.fill(); }
    },
    headDetail: (hy, s) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.arc(-7 * s, hy, 3 * s, 0, Math.PI * 2); ctx.arc(7 * s, hy, 3 * s, 0, Math.PI * 2); ctx.fill();
      // baret
      ctx.fillStyle = '#57534e';
      ctx.beginPath(); ctx.ellipse(0, hy - 6 * s, 9 * s, 3.5 * s, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1;
      ctx.strokeRect(-5 * s, hy - 2 * s, 4 * s, 3 * s); ctx.strokeRect(1 * s, hy - 2 * s, 4 * s, 3 * s);
    } }),
  ochranka: e => ({ pants: '#0f172a', shirt: '#0f172a', skin: '#f1c7a1', bodyW: 19, held: null, arms: true, armColor: '#0f172a', armSize: 5,
    torsoDetail: (bw, bh, top) => {
      ctx.fillStyle = '#facc15';
      ctx.font = `bold ${4 * e.scale}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('SECURITY', 0, top + 9 * e.scale);
    },
    headDetail: (hy, s) => {
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.arc(0, hy - 3 * s, 8.5 * s, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-6 * s, hy - 2 * s, 12 * s, 3 * s);
    } }),
  obkladac: e => ({ pants: '#64748b', shirt: '#1d4ed8', skin: '#e8b48f', bodyW: 25, held: 'kyblik', arms: true, armColor: '#e8b48f', armSize: 6,
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-bw / 2 + 3 * s, top, 3 * s, bh); ctx.fillRect(bw / 2 - 6 * s, top, 3 * s, bh);
      ctx.fillRect(-bw / 2 + 3 * s, top + bh * 0.45, bw - 6 * s, bh * 0.55);
      ctx.fillStyle = '#d6b26e'; // šmouhy od lepidla
      ctx.beginPath(); ctx.arc(-3 * s, top + bh * 0.7, 2.5 * s, 0, Math.PI * 2); ctx.arc(4 * s, top + bh * 0.5, 1.8 * s, 0, Math.PI * 2); ctx.fill();
    },
    headDetail: (hy, s) => {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(0, hy - 2 * s, 9 * s, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#57534e'; // knír
      ctx.fillRect(-4 * s, hy + 2.5 * s, 8 * s, 2 * s);
    } }),
  reklamace: e => ({ pants: '#4c0519', shirt: '#be185d', skin: '#fed7aa', bodyW: 22, held: 'kabelka',
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      ctx.fillStyle = '#f9a8d4';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-6 * s + i * 4 * s, top + 3 * s, 1.5 * s, 0, Math.PI * 2); ctx.fill(); }
    },
    headDetail: (hy, s) => {
      // trvalá
      ctx.fillStyle = '#9a3412';
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.9 + i * 0.15);
        ctx.beginPath(); ctx.arc(Math.cos(a) * 8.5 * s, hy + Math.sin(a) * 8.5 * s, 3.8 * s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#be123c'; // rtěnka
      ctx.fillRect(-2.5 * s, hy + 3.5 * s, 5 * s, 1.6 * s);
    } }),
  instalater: e => ({ pants: '#1e3a8a', shirt: '#dc2626', skin: '#f1c7a1', bodyW: 22, held: 'hasak', arms: true, armColor: '#dc2626', armSize: 5.5,
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-bw / 2 + 4 * s, top + bh * 0.4, bw - 8 * s, bh * 0.6);
      ctx.fillRect(-bw / 2 + 4 * s, top, 2.5 * s, bh); ctx.fillRect(bw / 2 - 6.5 * s, top, 2.5 * s, bh);
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-bw / 2 + 5.2 * s, top + bh * 0.42, 1.2 * s, 0, Math.PI * 2); ctx.fill();
    },
    headDetail: (hy, s) => {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(0, hy - 2 * s, 9 * s, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(0, hy - 3.5 * s, 12 * s, 2.5 * s);
      ctx.fillStyle = '#422006'; // velký knír
      ctx.beginPath(); ctx.ellipse(-2.5 * s, hy + 3 * s, 3.5 * s, 1.8 * s, 0.2, 0, Math.PI * 2); ctx.ellipse(2.5 * s, hy + 3 * s, 3.5 * s, 1.8 * s, -0.2, 0, Math.PI * 2); ctx.fill();
    } }),
  reditel: e => ({ pants: '#a16207', shirt: e.phase2 ? '#b45309' : '#ca8a04', skin: e.phase2 ? '#f87171' : '#fed7aa', bodyW: 21, held: 'aktovka', arms: true, armColor: '#ca8a04', armSize: 5,
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-4 * s, top); ctx.lineTo(4 * s, top); ctx.lineTo(0, top + 8 * s); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-1.2 * s, top + 2 * s, 2.4 * s, 13 * s);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(bw / 2 - 6 * s, top + 5 * s, 3 * s, 2 * s);
    },
    headDetail: (hy, s) => {
      ctx.fillStyle = '#d1d5db'; // šedivé sčesané vlasy
      ctx.beginPath(); ctx.arc(0, hy - 3 * s, 8.5 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-6.5 * s, hy - 1.5 * s, 13 * s, 3 * s);
      // doutník
      ctx.fillStyle = '#78350f'; ctx.fillRect(3 * s, hy + 3.5 * s, 7 * s, 1.8 * s);
      ctx.fillStyle = '#f97316'; ctx.fillRect(10 * s, hy + 3.5 * s, 1.5 * s, 1.8 * s);
    } }),
  inspektor: e => ({ pants: '#0f172a', shirt: '#1e293b', skin: '#fed7aa', bodyW: 19, held: 'kufr', arms: true, armColor: '#1e293b', armSize: 5,
    torsoDetail: (bw, bh, top) => {
      const s = e.scale;
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-4 * s, top); ctx.lineTo(4 * s, top); ctx.lineTo(0, top + 8 * s); ctx.fill();
      ctx.fillStyle = '#dc2626'; ctx.fillRect(-1.2 * s, top + 2 * s, 2.4 * s, 12 * s);
    },
    headDetail: (hy, s) => {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-7 * s, hy - 3 * s, 14 * s, 4 * s);
      ctx.fillStyle = '#44403c'; ctx.beginPath(); ctx.arc(0, hy - 3 * s, 8.5 * s, Math.PI, Math.PI * 2); ctx.fill();
    } })
};

function drawRobovana(e, pos) {
  const t = G.time;
  ctx.save();
  if (e.dead) ctx.globalAlpha = Math.max(0, 1 - Math.max(0, e.deadTimer - 1.5));
  const spin = e.attack === 'spray' && e.state === 'active';
  // kolečka
  ctx.fillStyle = '#0f172a';
  for (const [wx, wy] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) {
    const w = worldToIso(e.x + wx, e.y + wy);
    ctx.beginPath(); ctx.arc(w.x, w.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  const f = e.flash > 0;
  drawIsoBox(e.x - 0.7, e.y - 0.45, 1.4, 0.9, 26, f ? '#fff' : '#f8fafc', f ? '#fff' : '#e2e8f0', f ? '#fff' : '#cbd5e1');
  const a = worldToIso(e.x - 0.58, e.y - 0.34), b = worldToIso(e.x + 0.58, e.y - 0.34);
  const c = worldToIso(e.x + 0.58, e.y + 0.34), d = worldToIso(e.x - 0.58, e.y + 0.34);
  ctx.fillStyle = '#7dd3fc';
  ctx.beginPath(); ctx.moveTo(a.x, a.y - 26); ctx.lineTo(b.x, b.y - 26); ctx.lineTo(c.x, c.y - 26); ctx.lineTo(d.x, d.y - 26); ctx.closePath(); ctx.fill();
  // pěna ve vaně
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(pos.x - 14 + i * 7, pos.y - 30 + Math.sin(t * 4 + i) * 2, 5, 0, Math.PI * 2); ctx.fill(); }
  // displej s obličejem
  const scr = worldToIso(e.x + 0.7, e.y);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(scr.x - 12, scr.y - 48, 24, 16);
  ctx.fillStyle = e.phase2 || spin ? '#ff2a2a' : '#ef4444';
  ctx.fillRect(scr.x - 8, scr.y - 44, 5, 4);
  ctx.fillRect(scr.x + 3, scr.y - 44, 5, 4);
  ctx.fillRect(scr.x - 6, scr.y - 37, 12, 2);
  // sprcha nahoře
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(scr.x, scr.y - 48); ctx.lineTo(scr.x, scr.y - 60); ctx.lineTo(scr.x - 8, scr.y - 64); ctx.stroke();
  ctx.fillStyle = spin ? '#38bdf8' : '#cbd5e1';
  ctx.beginPath(); ctx.arc(scr.x - 9, scr.y - 63, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  return { pos, hy: -60, windup: e.state === 'windup' };
}

// chodítko před důchodcem
function drawWalker(e, f) {
  const s = e.scale;
  const x0 = f.sx * 9 * s, x1 = f.sx * 21 * s;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, 0); ctx.lineTo(x0, -24 * s); ctx.lineTo(x1, -24 * s); ctx.lineTo(x1, 0);
  ctx.moveTo(x0, -10 * s); ctx.lineTo(x1, -10 * s);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.beginPath(); ctx.arc(x0, 0, 2.5, 0, Math.PI * 2); ctx.arc(x1, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(Math.min(x0, x1) - 1, -26 * s, 4, 3); ctx.fillRect(Math.max(x0, x1) - 3, -26 * s, 4, 3);
}

// ---------- vysokozdvižný vozík ----------
function drawForklift(f) {
  const alongX = Math.abs(f.faceX) > Math.abs(f.faceY);
  const L = 1.4, W = 0.95;
  const w = alongX ? L : W, h = alongX ? W : L;
  const bx = f.x - w / 2, by = f.y - h / 2;
  // vidle před vozíkem
  const fx = f.x + f.faceX * (L / 2 + 0.45), fy = f.y + f.faceY * (L / 2 + 0.45);
  const fw = alongX ? 0.9 : 0.12, fh = alongX ? 0.12 : 0.9;
  for (const off of [-0.25, 0.25]) {
    const ox = alongX ? 0 : off, oy = alongX ? off : 0;
    drawIsoBox(fx - fw / 2 + ox, fy - fh / 2 + oy, fw, fh, 3, '#94a3b8', '#64748b', '#475569');
  }
  // stožár
  const mx = f.x + f.faceX * (L / 2 + 0.02), my = f.y + f.faceY * (L / 2 + 0.02);
  const mw = alongX ? 0.12 : 0.8, mh = alongX ? 0.8 : 0.12;
  drawIsoBox(mx - mw / 2, my - mh / 2, mw, mh, 58, '#475569', '#334155', '#1e293b');
  // tělo
  drawIsoBox(bx, by, w, h, 20, '#f59e0b', '#d97706', '#b45309', 'VZV');
  // kabina: sloupky + střecha
  const top = worldToIso(f.x, f.y);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  for (const [cx, cy] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) {
    const c = worldToIso(f.x + cx * (alongX ? 1 : 0.8), f.y + cy * (alongX ? 1 : 1.2));
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 20); ctx.lineTo(c.x, c.y - 62); ctx.stroke();
  }
  // skladník za volantem: helma, reflexní vesta, ruce na volantu
  {
    const sx = f.faceX - f.faceY >= 0 ? 1 : -1; // kam je natočený (vlevo/vpravo na obrazovce)
    ctx.save();
    ctx.translate(top.x, top.y - 20); ctx.scale(1.3, 1.3); ctx.translate(-top.x, -(top.y - 20));
    const bx = top.x - sx * 3, by = top.y - 20;
    // sedadlo
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(bx - 7, by - 2, 14, 3);
    ctx.fillRect(bx - sx * 7 - 1.5, by - 16, 3, 15);
    // nohy (pokrčené)
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(bx - 4, by - 4, 8, 3);
    ctx.fillRect(bx + sx * 3, by - 4, sx * 5, 6);
    // trup s vestou
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.roundRect(bx - 6, by - 19, 12, 16, 3); ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(bx - 6, by - 18, 4.5, 14); ctx.fillRect(bx + 1.5, by - 18, 4.5, 14);
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(bx - 6, by - 10, 12, 1.6); ctx.fillRect(bx - 6, by - 6.5, 12, 1.6);
    // volant
    const wx = bx + sx * 8, wy = by - 12;
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wx, wy + 6); ctx.lineTo(wx - sx * 1, wy + 13); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(wx, wy, 2, 4.5, sx * 0.35, 0, Math.PI * 2); ctx.stroke();
    // ruka na volantu
    ctx.strokeStyle = '#fed7aa'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    const wob = Math.sin(G.time * 6) * 0.8;
    ctx.beginPath(); ctx.moveTo(bx + sx * 3, by - 15); ctx.lineTo(bx + sx * 6, by - 11); ctx.lineTo(wx, wy + wob); ctx.stroke();
    ctx.lineCap = 'butt';
    // hlava s helmou
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath(); ctx.arc(bx, by - 24, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx + sx * 1.5, by - 25, 1.4, 1.6);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(bx + sx * 0.5 - (sx < 0 ? 3 : 0), by - 21.5, 3, 1); // knírek
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(bx, by - 26, 5.8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(bx - 6.5 + (sx > 0 ? 2 : 0), by - 26.5, 11, 1.8);
    ctx.restore();
  }
  // střecha je posunutá nahoru o výšku kabiny
  ctx.save();
  ctx.translate(0, -62);
  drawIsoBox(f.x - 0.5, f.y - 0.45, 1.0, 0.9, 2, 'rgba(30,41,59,0.85)', '#0f172a', '#0f172a');
  // oranžový maják
  const on = Math.floor(G.time * 4) % 2 === 0;
  ctx.fillStyle = on ? '#fbbf24' : '#92400e';
  if (on) { ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = blur(14); }
  ctx.beginPath(); ctx.arc(top.x, top.y - 5, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- prodejci v kanclech ----------
function drawClerk(c) {
  const pos = worldToIso(c.x, c.y);
  const away = c.face < 0;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // kancelářská židle
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-1.5, -10, 3, 10);
  ctx.fillRect(-7, -1, 14, 2);
  ctx.fillRect(-c.face * 9 - 1.5, -34, 3, 24); // opěradlo
  ctx.save();
  // sedí: nohy schované pod sedákem
  ctx.beginPath();
  ctx.rect(-40, -120, 80, 108);
  ctx.clip();
  ctx.translate(0, 14);
  drawFigure({
    scale: 0.95, moving: false, walk: 0, flash: false,
    pants: '#1e293b', shirt: c.shirt, skin: '#fed7aa', bodyW: 16,
    sx: c.face, away,
    held: null,
    headDetail: (hy, s) => {
      ctx.fillStyle = c.hair;
      ctx.beginPath(); ctx.arc(0, hy - 2 * s, 8.5 * s, Math.PI, Math.PI * 2); ctx.fill();
      if (c.longHair) { ctx.fillRect(-8.5 * s, hy - 2 * s, 3 * s, 10 * s); ctx.fillRect(5.5 * s, hy - 2 * s, 3 * s, 10 * s); }
      if (away) { ctx.beginPath(); ctx.arc(0, hy, 8.3 * s, 0, Math.PI * 2); ctx.fill(); }
    }
  });
  ctx.restore();
  ctx.fillStyle = '#374151';
  ctx.fillRect(-10, -14, 20, 4); // sedák
  ctx.restore();
}

function drawDesk(c) {
  const dx = c.x + c.face * 0.75;
  const x0 = dx - 0.3, y0 = c.y - 0.55;
  // nohy (boční desky) a pracovní deska
  drawIsoBox(x0, y0, 0.6, 0.06, 13, '#94a3b8', '#64748b', '#475569');
  drawIsoBox(x0, y0 + 1.04, 0.6, 0.06, 13, '#94a3b8', '#64748b', '#475569');
  ctx.save();
  ctx.translate(0, -13);
  drawIsoBox(x0, y0, 0.6, 1.1, 2, '#f1f5f9', '#cbd5e1', '#94a3b8');
  ctx.translate(0, -2);
  // papíry, klávesnice, myš, hrnek, telefon
  drawIsoBox(dx - 0.2, y0 + 0.08, 0.3, 0.26, 0.8, '#ffffff', '#e5e7eb', '#d1d5db');
  drawIsoBox(dx - 0.16, y0 + 0.12, 0.3, 0.26, 0.8, '#fefce8', '#e5e7eb', '#d1d5db');
  drawIsoBox(dx - c.face * 0.17 - 0.06, c.y - 0.22, 0.12, 0.42, 1.2, '#374151', '#1f2937', '#111827');
  drawIsoBox(dx - c.face * 0.17 - 0.04, c.y + 0.28, 0.07, 0.05, 1, '#e5e7eb', '#9ca3af', '#6b7280');
  const mugCol = ['#ef4444', '#facc15', '#22c55e', '#f8fafc'][Math.floor(hash(c.x, c.y, 50) * 4)];
  drawIsoBox(dx + 0.05, c.y + 0.36, 0.09, 0.09, 3.5, mugCol, shadeColor(mugCol, -25), shadeColor(mugCol, -45));
  drawIsoBox(dx + c.face * 0.08 - 0.08, y0 + 0.4 + 0.5 * (c.face < 0 ? 1 : 0), 0.16, 0.12, 1.6, '#1f2937', '#111827', '#030712');
  ctx.restore();
  // monitor se stojánkem
  const m = worldToIso(dx + c.face * 0.08, c.y);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(m.x - 4, m.y - 16, 8, 2);
  ctx.fillRect(m.x - 1.5, m.y - 24, 3, 8);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(m.x - 10, m.y - 38, 20, 14);
  const alarm = Math.floor((G.time + c.x) * 0.7) % 5 === 0;
  ctx.fillStyle = alarm ? '#ef4444' : '#38bdf8';
  ctx.fillRect(m.x - 8.5, m.y - 36.5, 17, 11);
  if (!alarm) {
    ctx.fillStyle = 'rgba(15,23,42,0.45)';
    for (let k = 0; k < 4; k++) ctx.fillRect(m.x - 7, m.y - 35 + k * 2.5, 6 + hash(c.x, k, 51) * 8, 1);
  }
}

function drawEnemy(e) {
  const pos = worldToIso(e.x, e.y);
  const f = screenFacing(e.faceX, e.faceY);
  e.scale = (e.def.scale || 1) * 1.0;
  if (e.def.custom === 'robovana') return drawRobovana(e, pos);
  ctx.save();
  ctx.translate(pos.x, pos.y);
  if (e.dead) {
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, e.deadTimer - 1.5));
    shadow(0, 0, 16 * e.scale, 6 * e.scale);
    ctx.rotate(f.sx * Math.PI / 2 * Math.min(1, e.deadTimer * 6));
    ctx.translate(-6, 0);
  } else {
    shadow(0, 0, 13 * e.scale, 6.5 * e.scale);
  }
  const look = ENEMY_LOOK[e.type](e);
  let heldAngle = f.angle * 0.3 + (f.sx > 0 ? 0.3 : Math.PI - 0.3);
  if (e.state === 'windup') heldAngle = f.sx > 0 ? -1.6 : -1.5 - Math.PI / 2 * 0;
  if (e.swing > 0) heldAngle = f.angle;
  if (e.attack === 'spin' && e.state === 'active') heldAngle = (e.spinAngle || 0);
  const windup = e.state === 'windup';
  if (e.type === 'chodik' && !e.dead) drawWalker(e, f);
  const hy = drawFigure({
    ...look,
    scale: e.scale,
    moving: e.moving && !e.dead,
    walk: e.walk,
    flash: e.flash > 0,
    sx: f.sx,
    away: f.away || e.dead,
    angry: windup || e.state === 'charge',
    held: e.dead ? null : look.held,
    heldAngle
  });
  ctx.restore();
  ctx.globalAlpha = 1;
  return { pos, hy, windup };
}

function drawEnemyOverlay(e, info) {
  if (e.dead) return;
  const { pos, hy } = info;
  const topY = pos.y + hy - 14 * e.scale;
  // varování před útokem
  if (info.windup) {
    const pulse = 1 + Math.sin(G.time * 30) * 0.15;
    ctx.save();
    ctx.translate(pos.x, topY - 10);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, 0);
    ctx.fillText('!', 0, 0);
    ctx.restore();
  }
  // ukazatel zdraví
  if (e.hp < e.maxHp && !e.def.boss) {
    const w = 26;
    ctx.fillStyle = 'rgba(15,23,42,0.8)';
    ctx.fillRect(pos.x - w / 2 - 1, topY - 3, w + 2, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(pos.x - w / 2, topY - 2, w * Math.max(0, e.hp / e.maxHp), 3);
  }
}

function drawBubble(x, y, text) {
  ctx.font = 'bold 11px sans-serif';
  const tw = ctx.measureText(text).width + 14;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, y - 22, tw, 20, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 2); ctx.lineTo(x, y + 5); ctx.lineTo(x + 4, y - 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y - 8);
}

// ---------- Projektily, předměty, efekty ----------
function drawProjectile(pr) {
  const pos = worldToIso(pr.x, pr.y);
  shadow(pos.x, pos.y, 5, 2.5);
  ctx.save();
  ctx.translate(pos.x, pos.y - 20);
  ctx.rotate(pr.rot);
  switch (pr.kind) {
    case 'fireball':
      ctx.shadowColor = '#ff4500';
      ctx.shadowBlur = blur(12);
      ctx.fillStyle = '#ff4500';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd230';
      ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'stetka':
      drawHeldItem('stetka', 0, 0.9);
      break;
    case 'katalog':
      ctx.fillStyle = '#facc15'; ctx.fillRect(-6, -7, 12, 14);
      ctx.fillStyle = '#1e3a8a'; ctx.fillRect(-5, -5, 10, 3);
      break;
    case 'sedatko':
      drawHeldItem('sedatko', 0, 1);
      break;
    case 'dlazdice':
      ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#0369a1'; ctx.lineWidth = 1.2;
      ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke();
      break;
    case 'voda':
      ctx.fillStyle = 'rgba(56,189,248,0.9)';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(-1.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    case 'smlouva':
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#475569'; ctx.lineWidth = 0.8;
      ctx.fillRect(-6, -8, 12, 16); ctx.strokeRect(-6, -8, 12, 16);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(-4, -5, 8, 1); ctx.fillRect(-4, -2, 8, 1); ctx.fillRect(-4, 1, 6, 1);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(1, 4, 3, 2);
      break;
  }
  ctx.restore();
}

function drawPickup(k) {
  if (k.life < 3 && Math.floor(G.time * 8) % 2 === 0) return;
  const pos = worldToIso(k.x, k.y);
  const lift = 14 + Math.sin(k.bob) * 3;
  shadow(pos.x, pos.y, 8, 4);
  ctx.save();
  ctx.translate(pos.x, pos.y - lift);
  if (k.type === 'kafe') {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-6, -8, 12, 12, 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(7, -2, 3, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.fillStyle = '#78350f'; ctx.fillRect(-5, -7, 10, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.moveTo(-2, -11); ctx.quadraticCurveTo(-5, -15, -1, -19); ctx.stroke();
  } else {
    ctx.fillStyle = '#ec4899';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-5, -12, 10, 16, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.moveTo(1, -9); ctx.lineTo(-2, -3); ctx.lineTo(1, -3); ctx.lineTo(-1, 2); ctx.lineTo(3, -5); ctx.lineTo(0, -5); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawSlash(sl) {
  const pos = worldToIso(sl.x, sl.y);
  const a = isoAngle(sl.fx, sl.fy);
  const t = sl.life / sl.maxLife;
  ctx.save();
  ctx.translate(pos.x, pos.y - 6);
  ctx.scale(1, 0.5);
  ctx.strokeStyle = `rgba(255,255,255,${0.75 * t})`;
  ctx.lineWidth = 10 * t + 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, sl.r * ISO_RADIUS * 0.85, a - 1.2, a + 1.2);
  ctx.stroke();
  ctx.restore();
}

function drawBeam(b) {
  const p1 = worldToIso(b.x1, b.y1), p2 = worldToIso(b.x2, b.y2);
  const t = b.life / b.maxLife;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = '#ff0000';
  ctx.shadowBlur = blur(25);
  ctx.strokeStyle = `rgba(255,30,30,${0.85 * t})`;
  ctx.lineWidth = 26 * b.width * t;
  ctx.beginPath(); ctx.moveTo(p1.x, p1.y - 45); ctx.lineTo(p2.x, p2.y - 18); ctx.stroke();
  ctx.strokeStyle = `rgba(255,245,157,${t})`;
  ctx.lineWidth = 8 * b.width * t;
  ctx.stroke();
  ctx.restore();
}

// ---------- Hlavní kreslení ----------
export function draw() {
  const W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0f1117';
  ctx.fillRect(0, 0, W, H);
  if (!G.player) return;

  if (!floorCache || floorZoom !== zoom) buildFloor();

  const shx = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
  const shy = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
  const camX = G.cam.x + shx / zoom * 2;
  const camY = G.cam.y + shy / zoom * 2;

  // podlaha
  ctx.drawImage(floorCache, Math.round(W / 2 + (ISO_MIN_X - camX) * zoom), Math.round(H / 2 + (ISO_MIN_Y - camY) * zoom),
    floorCache.width * zoom / floorRes, floorCache.height * zoom / floorRes);

  ctx.setTransform(zoom, 0, 0, zoom, W / 2 - camX * zoom, H / 2 - camY * zoom);

  // podlahové efekty
  drawGroundSkillFx();
  drawHazards(ctx, worldToIso, ISO_RADIUS, G.time);
  for (const sl of G.slashes) drawSlash(sl);

  // seřazení do hloubky
  const p = G.player;
  const pIso = worldToIso(p.x, p.y);
  const pDepth = p.x + p.y;
  const list = [];
  // kreslíme jen to, co je na obrazovce (plynulost na velké mapě)
  const viewL = camX - W / 2 / zoom - 120, viewR = camX + W / 2 / zoom + 120;
  const viewT = camY - H / 2 / zoom - 60, viewB = camY + H / 2 / zoom + 160;
  const inView = (wx, wy) => {
    const q = worldToIso(wx, wy);
    return q.x > viewL && q.x < viewR && q.y > viewT && q.y < viewB;
  };
  for (const seg of wallSegments) {
    if (!inView(seg.x + seg.w / 2, seg.y + seg.h / 2)) continue;
    const c = worldToIso(seg.x + seg.w / 2, seg.y + seg.h / 2);
    // zeď před Peetem zprůhlední, ať je vidět
    let alpha = 1;
    if (seg.depth > pDepth && seg.depth - pDepth < 3.5 && Math.abs(c.x - pIso.x) < 46 && seg.height > 30) alpha = 0.35;
    if (seg.kind === 'shelf') {
      list.push({ d: seg.depth, f: () => drawShelf(seg, alpha) });
    } else if (seg.kind === 'rack') {
      list.push({ d: seg.depth, f: () => drawRack(seg, alpha) });
    } else if (seg.kind === 'stojan') {
      list.push({ d: seg.depth, f: () => drawStojan(seg, alpha) });
    } else if (seg.kind === 'partition') {
      list.push({ d: seg.depth, f: () => drawPartition(seg, alpha) });
    } else if (seg.kind === 'cabinet') {
      list.push({ d: seg.depth, f: () => drawCabinet(seg, alpha) });
    } else if (seg.kind === 'printer') {
      list.push({ d: seg.depth, f: () => drawPrinter(seg, alpha) });
    } else {
      list.push({ d: seg.depth, f: () => {
        drawIsoBox(seg.x, seg.y, seg.w, seg.h, seg.height, seg.top, seg.left, seg.right, seg.label, alpha);
        if (seg.glass) drawGlass(seg);
      } });
    }
  }
  for (const d of DECOR) {
    if (d.type === 'plant' && inView(d.x, d.y)) list.push({ d: d.x + d.y, f: () => drawPlant(d) });
    if (d.type === 'sign' && inView((d.x1 + d.x2) / 2, d.y)) list.push({ d: d.x2 + d.y + 0.05, f: () => drawSign(d) });
    if (d.type === 'board' && inView((d.x1 + d.x2) / 2, d.y)) list.push({ d: d.x2 + d.y + 0.1, f: () => drawBoard(d) });
  }
  for (const d of POSTERS) {
    const mid = (d.a1 + d.a2) / 2;
    const cx = d.axis === 'y' ? mid : d.c, cy = d.axis === 'y' ? d.c : mid;
    if (inView(cx, cy)) list.push({ d: d.axis === 'y' ? d.a2 + d.c + 0.1 : d.c + d.a2 + 0.1, f: () => drawPoster(d) });
  }
  for (const it of INTERIOR) {
    const w = it.w || 0.4, h = it.h || 0.4;
    if (inView(it.x + w / 2, it.y + h / 2)) list.push({ d: it.x + w + it.y + h - 0.4, f: () => drawInterior(it) });
  }
  for (const pr of G.props) if (inView(pr.x, pr.y)) list.push({ d: pr.x + pr.y, f: () => drawProp(pr) });
  for (const k of G.pickups) list.push({ d: k.x + k.y, f: () => drawPickup(k) });
  const overlays = [];
  for (const e of G.enemies) {
    if (e.hidden) continue;
    list.push({ d: e.x + e.y - (e.dead ? 0.3 : 0), f: () => { overlays.push([e, drawEnemy(e)]); } });
  }
  list.push({ d: pDepth, f: () => drawPlayer(p) });
  if (G.forklift) list.push({ d: G.forklift.x + G.forklift.y, f: () => drawForklift(G.forklift) });
  for (const c of G.clerks || []) {
    // stůl je před prodejcem (face > 0) nebo za ním (face < 0)
    list.push({ d: c.x + c.y, f: () => drawClerk(c) });
    list.push({ d: c.x + c.face * 0.75 + c.y + (c.face > 0 ? 0.1 : -0.1), f: () => drawDesk(c) });
  }
  if (p.tantrum && p.hasDuck && (G.mode === 'play' || G.mode === 'cleared')) {
    for (const d of duckPositions(p)) list.push({ d: d.x + d.y, f: () => drawOrbitDuck(d) });
  }
  list.sort((a, b) => a.d - b.d);
  for (const it of list) it.f();

  for (const pr of G.projectiles) drawProjectile(pr);
  for (const w of G.toilets) drawToilet(w);
  for (const b of G.beams) drawBeam(b);

  // částice
  for (const pt of G.particles) {
    const pos = worldToIso(pt.x, pt.y);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.min(1, pt.life * 3);
    ctx.fillRect(pos.x - pt.size / 2, pos.y - pt.z - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  for (const [e, info] of overlays) drawEnemyOverlay(e, info);

  // bubliny
  for (const [e, info] of overlays) {
    if (e.speech) drawBubble(info.pos.x, info.pos.y + info.hy - 18 * e.scale, e.speech);
  }
  for (const c of G.clerks || []) {
    if (c.speech) { const cp = worldToIso(c.x, c.y); drawBubble(cp.x, cp.y - 52, c.speech); }
  }
  if (G.forklift && G.forklift.speech) {
    const fq = worldToIso(G.forklift.x, G.forklift.y);
    drawBubble(fq.x, fq.y - 74, G.forklift.speech);
  }
  if (G.introSpeech) {
    drawBubble(pIso.x, pIso.y - (PEET_HEIGHT + 6) * p.scale, G.introSpeech);
  }

  // plovoucí texty
  for (const t of G.texts) {
    const pos = worldToIso(t.x, t.y);
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.font = `900 ${t.size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeText(t.text, pos.x, pos.y - t.z);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, pos.x, pos.y - t.z);
  }
  ctx.globalAlpha = 1;

  // ---------- obrazovkové prvky ----------
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const dpr = W / window.innerWidth;
  drawOffscreenArrows(W, H, camX, camY, dpr);
  drawVignette(W, H);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBossBar(window.innerWidth);
  drawMinimap(window.innerWidth, window.innerHeight);
}

function drawOffscreenArrows(W, H, camX, camY, dpr) {
  const m = 40 * dpr;
  for (const e of G.enemies) {
    if (e.dead || e.scripted) continue;
    const iso = worldToIso(e.x, e.y);
    const sx = W / 2 + (iso.x - camX) * zoom;
    const sy = H / 2 + (iso.y - 25 - camY) * zoom;
    if (sx > 0 && sx < W && sy > 0 && sy < H) continue;
    const cx = Math.max(m, Math.min(W - m, sx));
    const cy = Math.max(m, Math.min(H - m, sy));
    const a = Math.atan2(sy - H / 2, sx - W / 2);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = e.def.boss ? '#facc15' : 'rgba(239,68,68,0.85)';
    ctx.beginPath();
    const s = (e.def.boss ? 14 : 9) * dpr;
    ctx.moveTo(s, 0); ctx.lineTo(-s, -s * 0.7); ctx.lineTo(-s, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawVignette(W, H) {
  const p = G.player;
  const low = 1 - p.hp / p.maxHp;
  const strength = Math.max(p.hurtFlash * 1.6, low > 0.6 ? (low - 0.6) * 1.2 * (0.7 + Math.sin(G.time * 5) * 0.3) : 0);
  if (strength <= 0.01) return;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, 'rgba(220,38,38,0)');
  g.addColorStop(1, `rgba(220,38,38,${Math.min(0.6, strength)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawBossBar(w) {
  const boss = G.enemies.find(e => e.def.boss && !e.dead);
  if (!boss) return;
  const bw = Math.min(input.touchMode ? 300 : 420, w * 0.6);
  const x = (w - bw) / 2, y = input.touchMode && w < 600 ? 172 : 92;
  ctx.fillStyle = 'rgba(15,20,30,0.9)';
  ctx.beginPath(); ctx.roundRect(x - 8, y - 22, bw + 16, 40, 8); ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(boss.def.name.toUpperCase(), w / 2, y - 7);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x, y, bw, 9);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x, y, bw * Math.max(0, boss.hp / boss.maxHp), 9);
}

function drawMinimap(w, h) {
  const small = input.touchMode;
  const mw = small ? 112 : 252, mh = small ? 80 : 180;
  const mx = w - mw - (small ? 12 : 16), my = small ? 66 : h - mh - 16;
  const sx = mw / MAP_W, sy = mh / MAP_H;
  ctx.fillStyle = 'rgba(15,20,30,0.85)';
  ctx.strokeStyle = 'rgba(255,210,48,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mx - 6, my - 6, mw + 12, mh + 12, 10);
  ctx.fill();
  ctx.stroke();
  for (const s of solids) {
    ctx.fillStyle = s.color;
    ctx.fillRect(mx + s.x * sx, my + s.y * sy, Math.max(2, s.w * sx), Math.max(2, s.h * sy));
  }
  for (const e of G.enemies) {
    if (e.dead) continue;
    ctx.fillStyle = e.def.boss ? '#facc15' : '#f87171';
    ctx.beginPath();
    ctx.arc(mx + e.x * sx, my + e.y * sy, e.def.boss ? 4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const p = G.player;
  ctx.fillStyle = p.tantrum ? '#ff2a2a' : '#ffd230';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mx + p.x * sx, my + p.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
