// Peet: mladý vysoký kluk s černými vlasy, ve žlutém tričku SIKO.
// Kreslí se kolem bodu (0, 0) = místo, kde stojí na zemi. Kreslení nezávisí na herním stavu,
// takže jde použít i v náhledu.
//
// o = {
//   s: měřítko, tantrum: bool, sx: 1 | -1 (kam se dívá vlevo/vpravo),
//   away: bool (je otočený zády), walk: fáze chůze, moving: bool,
//   flash: bool (bílé bliknutí po zásahu), time: s, heldAngle: úhel štětky,
//   held: false = bez štětky
// }

const C = {
  skin: '#f1c7a1',
  skinShade: '#d9a37e',
  hair: '#111216',
  hairHi: '#2b2f3a',
  shirt: '#facc15',
  shirtShade: '#d4a90c',
  jeans: '#1f3b63',
  jeansShade: '#172c4b',
  shoe: '#f8fafc',
  sole: '#334155',
  outline: '#0f172a'
};

const RAGE = {
  skin: '#f08a7a',
  skinShade: '#c8584b',
  shirt: '#b91c1c',
  shirtShade: '#7f1d1d'
};

export const PEET_HEIGHT = 66; // výška postavy bez měřítka (k temeni vlasů)

export function drawPeet(ctx, o) {
  const s = o.s;
  const T = o.tantrum;
  const skin = o.flash ? '#fff' : T ? RAGE.skin : C.skin;
  const skinShade = o.flash ? '#fff' : T ? RAGE.skinShade : C.skinShade;
  const shirt = o.flash ? '#fff' : T ? RAGE.shirt : C.shirt;
  const shirtShade = o.flash ? '#fff' : T ? RAGE.shirtShade : C.shirtShade;
  const jeans = o.flash ? '#fff' : C.jeans;
  const sx = o.sx;

  const step = o.moving ? Math.sin(o.walk) : 0;
  const bob = o.moving ? Math.abs(Math.cos(o.walk)) * 1.5 : 0;

  ctx.save();
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 1.3 / s * s; // obrys stejně tlustý v jednotkách postavy

  // ---- nohy (dlouhé = vysoký kluk) ----
  const legTop = -24;
  const legW = T ? 5.5 : 4.6;
  const hip = T ? 4.2 : 3.4;
  drawLeg(ctx, -hip, legTop, legW, step * 3.2, jeans, o.flash);
  drawLeg(ctx, hip, legTop, legW, -step * 3.2, o.flash ? '#fff' : C.jeansShade, o.flash);

  ctx.translate(0, -bob);

  // ---- trup ----
  const shoulderW = T ? 28 : 17;
  const waistW = T ? 16 : 13;
  const torsoTop = -50;
  const torsoBot = legTop + 2;

  // zadní ruka (za tělem)
  const backArmX = -sx * (shoulderW / 2 - 1);
  drawArm(ctx, backArmX, torsoTop + 3, step * 0.35 * -sx + 0.08 * -sx, T, shirtShade, skinShade);

  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.moveTo(-shoulderW / 2, torsoTop + 3);
  ctx.quadraticCurveTo(-shoulderW / 2, torsoTop, -shoulderW / 2 + 4, torsoTop);
  ctx.lineTo(shoulderW / 2 - 4, torsoTop);
  ctx.quadraticCurveTo(shoulderW / 2, torsoTop, shoulderW / 2, torsoTop + 3);
  ctx.lineTo(waistW / 2, torsoBot);
  ctx.lineTo(-waistW / 2, torsoBot);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!o.flash) {
    // stín na boku trupu
    ctx.fillStyle = shirtShade;
    ctx.beginPath();
    ctx.moveTo(-sx * shoulderW / 2, torsoTop + 3);
    ctx.lineTo(-sx * (shoulderW / 2 - 4), torsoTop + 3);
    ctx.lineTo(-sx * (waistW / 2 - 3), torsoBot);
    ctx.lineTo(-sx * waistW / 2, torsoBot);
    ctx.closePath();
    ctx.fill();

    if (!T) {
      // límeček polokošile
      if (!o.away) {
        ctx.fillStyle = C.shirtShade;
        ctx.beginPath();
        ctx.moveTo(-4, torsoTop);
        ctx.lineTo(0, torsoTop + 5);
        ctx.lineTo(4, torsoTop);
        ctx.closePath();
        ctx.fill();
        // logo
        ctx.fillStyle = '#1e3a8a';
        ctx.font = 'bold 5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SIKO', sx * 2.5, torsoTop + 12);
      }
      // pásek
      ctx.fillStyle = '#3f2a14';
      ctx.fillRect(-waistW / 2, torsoBot - 2, waistW, 2);
    } else {
      // roztržené triko, vykukují svaly
      ctx.fillStyle = RAGE.skin;
      ctx.beginPath();
      ctx.moveTo(-6, torsoTop + 4);
      ctx.lineTo(-2, torsoTop + 10);
      ctx.lineTo(-5, torsoTop + 15);
      ctx.lineTo(1, torsoTop + 12);
      ctx.lineTo(5, torsoTop + 18);
      ctx.lineTo(6, torsoTop + 8);
      ctx.lineTo(2, torsoTop + 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = RAGE.skinShade;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-4, torsoTop + 9); ctx.quadraticCurveTo(-1, torsoTop + 11, 0, torsoTop + 9);
      ctx.moveTo(4, torsoTop + 9); ctx.quadraticCurveTo(1, torsoTop + 11, 0, torsoTop + 9);
      ctx.stroke();
      ctx.strokeStyle = C.outline;
      ctx.lineWidth = 1.3;
    }
  }

  // ---- krk a hlava ----
  const headR = 7.2;
  const headY = torsoTop - 3 - headR;
  ctx.fillStyle = skinShade;
  ctx.fillRect(-2.5, torsoTop - 4, 5, 5);

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(0, headY, headR * 0.92, headR, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!o.flash) {
    // ucho
    if (!o.away) {
      ctx.fillStyle = skinShade;
      ctx.beginPath();
      ctx.ellipse(-sx * 6.2, headY + 1, 1.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFace(ctx, o, headY, T);
    drawHair(ctx, o, headY, headR, T);
  }

  // ---- přední ruka se štětkou ----
  const frontArmX = sx * (shoulderW / 2 - 1);
  const handPos = drawArm(ctx, frontArmX, torsoTop + 3, null, T, shirt, skin, o.heldAngle);
  if (o.held !== false) {
    drawStetka(ctx, handPos.x, handPos.y, o.heldAngle, T);
    // prsty přes násadu
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(handPos.x, handPos.y, T ? 3.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawLeg(ctx, x, top, w, swing, color, flash) {
  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(swing * 0.06);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-w / 2, 0, w, 22, 1.5);
  ctx.fill();
  ctx.stroke();
  // bota
  ctx.fillStyle = flash ? '#fff' : C.shoe;
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 0.5, 20, w + 3, 4, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = flash ? '#fff' : C.sole;
  ctx.fillRect(-w / 2 - 0.5, 23, w + 3, 1);
  ctx.restore();
}

// Ruka z ramene (rameno + předloktí). Když je zadán heldAngle, předloktí míří ke štětce
// a funkce vrátí pozici dlaně.
function drawArm(ctx, x, y, swing, T, sleeve, skin, heldAngle) {
  const upper = 10;
  const lower = 9;
  const w = T ? 7 : 4.4;
  let aU, aF;
  if (heldAngle !== undefined && heldAngle !== null) {
    aF = Math.max(-2.7, Math.min(2.7, heldAngle - Math.PI / 2));
    aU = aF * 0.35;
  } else {
    aU = swing || 0;
    aF = aU * 1.4;
  }
  const ex = x - Math.sin(aU) * upper;
  const ey = y + Math.cos(aU) * upper;
  // předloktí (kreslí se první, rukáv ho překryje u lokte)
  segment(ctx, ex, ey, aF, lower, w * 0.9, skin, T);
  // rameno s rukávem
  segment(ctx, x, y, aU, upper, w, skin, false);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(aU);
  ctx.fillStyle = sleeve;
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 0.8, -2, w + 1.6, upper * 0.6, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  return { x: ex - Math.sin(aF) * lower, y: ey + Math.cos(aF) * lower };
}

function segment(ctx, x, y, a, len, w, color, veins) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -w / 2, w, len + w / 2, w / 2);
  ctx.fill();
  ctx.stroke();
  if (veins) {
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-1, 1); ctx.lineTo(1, len * 0.45); ctx.lineTo(-0.5, len * 0.85);
    ctx.stroke();
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 1.3;
  }
  ctx.restore();
}

function drawFace(ctx, o, hy, T) {
  if (o.away) return;
  const sx = o.sx;
  const fx = sx * 2.2; // obličej je natočený ke straně pohledu
  if (T) {
    // žhnoucí oči
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 6;
    ctx.fillRect(fx - 3.6, hy - 0.8, 2.4, 1.6);
    ctx.fillRect(fx + 1.2, hy - 0.8, 2.4, 1.6);
    ctx.shadowBlur = 0;
    // naštvané obočí
    ctx.strokeStyle = C.hair;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - 4.4, hy - 4); ctx.lineTo(fx - 1, hy - 2);
    ctx.moveTo(fx + 4.4, hy - 4); ctx.lineTo(fx + 1, hy - 2);
    ctx.stroke();
    // zatnuté zuby
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = C.outline;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(fx - 2.6, hy + 3, 5.2, 2.4, 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx - 0.9, hy + 3); ctx.lineTo(fx - 0.9, hy + 5.4);
    ctx.moveTo(fx + 0.9, hy + 3); ctx.lineTo(fx + 0.9, hy + 5.4);
    ctx.stroke();
  } else {
    // oči
    ctx.fillStyle = '#fff';
    ctx.fillRect(fx - 3.8, hy - 1.2, 2.6, 2.2);
    ctx.fillRect(fx + 1.2, hy - 1.2, 2.6, 2.2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(fx - 3.8 + (sx > 0 ? 1.2 : 0), hy - 1.2, 1.4, 2.2);
    ctx.fillRect(fx + 1.2 + (sx > 0 ? 1.2 : 0), hy - 1.2, 1.4, 2.2);
    // obočí
    ctx.strokeStyle = C.hair;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(fx - 4, hy - 3); ctx.lineTo(fx - 1.2, hy - 3.2);
    ctx.moveTo(fx + 1.2, hy - 3.2); ctx.lineTo(fx + 4, hy - 3);
    ctx.stroke();
    // nos a mírný úsměv
    ctx.strokeStyle = C.skinShade;
    ctx.beginPath();
    ctx.moveTo(fx + sx * 0.6, hy + 0.5); ctx.lineTo(fx + sx * 1.4, hy + 2.2);
    ctx.stroke();
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(fx - 1.8, hy + 4); ctx.quadraticCurveTo(fx, hy + 5, fx + 1.8, hy + 4);
    ctx.stroke();
  }
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 1.3;
}

// Černé rozcuchané vlasy s ofinou (v tantrumu naježené)
function drawHair(ctx, o, hy, r, T) {
  const sx = o.sx;
  const spike = T ? 4.5 : 2.2;
  ctx.fillStyle = C.hair;
  ctx.beginPath();
  if (o.away) {
    // zezadu vlasy zakryjí celou hlavu
    ctx.ellipse(0, hy - 0.3, r * 0.98, r * 1.02, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-r - 0.4, hy + 1.5);
    ctx.quadraticCurveTo(-r - 1, hy - r - 1, 0, hy - r - 1.2);
    ctx.quadraticCurveTo(r + 1, hy - r - 1, r + 0.4, hy + 1.5);
    // ofina přes čelo, sčesaná ke straně pohledu
    ctx.lineTo(r * 0.5, hy - 2.6);
    ctx.lineTo(sx * 2.5, hy - 1.6);
    ctx.lineTo(sx * 0.5, hy - 3.4);
    ctx.lineTo(-sx * 2, hy - 2.2);
    ctx.lineTo(-r * 0.55, hy - 3.2);
  }
  ctx.closePath();
  ctx.fill();

  // rozcuchané špičky nahoře
  ctx.beginPath();
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const ang = Math.PI * (1.15 + t * 0.7);
    const bx = Math.cos(ang) * r * 0.95;
    const by = hy + Math.sin(ang) * r * 0.95;
    const wob = T ? Math.sin((o.time || 0) * 18 + i) * 0.8 : 0;
    const tipLen = spike + (i % 2) * 1.2;
    const tx = bx + Math.cos(ang) * tipLen + sx * 1.2;
    const ty = by + Math.sin(ang) * tipLen + wob;
    ctx.moveTo(bx - 2, by + 1);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx + 2, by + 1);
  }
  ctx.fill();

  // lesk
  ctx.strokeStyle = C.hairHi;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-sx * 3, hy - r + 1.2);
  ctx.quadraticCurveTo(0, hy - r, sx * 3, hy - r + 2);
  ctx.stroke();
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 1.3;
}

// WC štětka v ruce
function drawStetka(ctx, x, y, angle, T) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const k = T ? 1.25 : 1;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(-3, -1.5 * k, 22 * k, 3 * k, 1.5);
  ctx.fill();
  ctx.stroke();
  // kartáč
  ctx.fillStyle = T ? '#ef4444' : '#38bdf8';
  ctx.beginPath();
  ctx.ellipse(22 * k, 0, 5 * k, 4.2 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) { ctx.moveTo(19 * k, i * 1.5 * k); ctx.lineTo(25 * k, i * 1.5 * k); }
  ctx.stroke();
  ctx.restore();
}
