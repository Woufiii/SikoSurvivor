// Náhled vzhledu Peeta (npm run dev -> /preview.html)
import { drawPeet } from './peetSprite.js';

const c = document.getElementById('c');
const ctx = c.getContext('2d');

function floor(x, y) {
  ctx.fillStyle = 'rgba(226,232,240,0.12)';
  ctx.beginPath();
  ctx.moveTo(x - 70, y); ctx.lineTo(x, y - 35); ctx.lineTo(x + 70, y); ctx.lineTo(x, y + 35);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y, 20, 9, 0, 0, Math.PI * 2); ctx.fill();
}

function label(x, y, t, color = '#cbd5e1') {
  ctx.fillStyle = color;
  ctx.font = 'bold 16px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(t, x, y);
}

function frame(time) {
  ctx.fillStyle = '#1b2130';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#ffd230';
  ctx.font = '900 24px Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PEET – návrh vzhledu', 30, 40);

  const rows = [
    { y: 300, tantrum: false, s: 2.4, name: 'Normál (za pultem)' },
    { y: 680, tantrum: true, s: 2.4 * 1.3, name: 'TANTRUM' }
  ];
  const poses = [
    { sx: 1, away: false, angle: 0.5, t: 'zepředu vpravo' },
    { sx: -1, away: false, angle: Math.PI - 0.5, t: 'zepředu vlevo' },
    { sx: 1, away: true, angle: -0.6, t: 'zezadu' },
    { sx: 1, away: false, angle: 0.3, moving: true, t: 'chůze' },
    { sx: 1, away: false, angle: -0.9 + Math.sin(time * 6) * 1.3, t: 'úder štětkou' }
  ];
  for (const r of rows) {
    label(110, r.y - (r.tantrum ? 270 : 225), r.name, r.tantrum ? '#f87171' : '#ffd230');
    poses.forEach((p, i) => {
      const x = 130 + i * 230;
      floor(x, r.y);
      ctx.save();
      ctx.translate(x, r.y);
      if (r.tantrum) {
        ctx.save();
        ctx.scale(1, 0.5);
        ctx.strokeStyle = 'rgba(255,35,35,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      drawPeet(ctx, {
        s: r.s, tantrum: r.tantrum, sx: p.sx, away: p.away,
        moving: !!p.moving, walk: time * 10, time,
        heldAngle: p.angle
      });
      ctx.restore();
      label(x, r.y + 52, p.t);
    });
  }
  requestAnimationFrame(t => frame(t / 1000));
}
requestAnimationFrame(t => frame(t / 1000));
