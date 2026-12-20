// Northlight Rescue — instruments you can read at a glance in the dark:
// compass tape, speed and altitude tapes, horizon, engine bars, a
// minimap with the next objective, and plain-language warnings.

import { headingDeg } from './plane.js';
import { STATIONS, STRIPS, fjordCentre } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = 'rgba(6,14,28,0.62)';
  ctx.strokeStyle = 'rgba(140,190,235,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function compassTape(ctx, W, H, plane) {
  const w = Math.min(560, W * 0.46), x = W / 2 - w / 2, y = 14, h = 40;
  panel(ctx, x, y, w, h, 9);
  const hdg = headingDeg(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 7); ctx.clip();
  ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (d - (hdg - Math.round(hdg / 5) * 5)) * (w / 150);
    if (deg % 45 === 0) {
      ctx.fillStyle = deg === 0 ? '#ffd24d' : '#eaf3ff';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(names[deg], px, y + 27);
    } else if (deg % 30 === 0) {
      ctx.fillStyle = 'rgba(210,228,250,0.85)';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(String(deg / 10).padStart(2, '0'), px, y + 25);
    } else {
      ctx.fillStyle = 'rgba(180,205,235,0.55)';
      ctx.fillRect(px - 1, y + h - 13, 2, 7);
    }
  }
  ctx.restore();
  // Lubber line + numeric heading.
  ctx.fillStyle = '#ffd24d';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y + h + 2); ctx.lineTo(W / 2 + 8, y + h + 2); ctx.lineTo(W / 2, y + h + 13);
  ctx.closePath(); ctx.fill();
  ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = '#0a1424';
  const label = String(Math.round(hdg)).padStart(3, '0') + '°';
  const tw = ctx.measureText(label).width + 18;
  ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, y + h + 14, tw, 25, 6); ctx.fill();
  ctx.fillStyle = '#ffd24d';
  ctx.fillText(label, W / 2, y + h + 32);
}

// Vertical tape for speed (left) or altitude (right).
function tape(ctx, x, y, h, value, step, format, title, accent) {
  const w = 92;
  panel(ctx, x, y, w, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8); ctx.clip();
  ctx.font = '600 14px system-ui, sans-serif';
  const range = step * 7;
  for (let v = Math.floor((value - range) / step) * step; v <= value + range; v += step) {
    if (v < 0) continue;
    const py = y + h / 2 - ((v - value) / range) * (h / 2);
    ctx.fillStyle = 'rgba(205,226,250,0.8)';
    ctx.textAlign = 'left';
    ctx.fillText(format(v), x + 12, py + 5);
    ctx.fillRect(x + w - 18, py - 1, 10, 2);
  }
  ctx.restore();
  // Current value flag.
  ctx.fillStyle = accent;
  ctx.beginPath(); ctx.roundRect(x + 6, y + h / 2 - 17, w - 12, 34, 7); ctx.fill();
  ctx.fillStyle = '#081120';
  ctx.font = 'bold 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(format(Math.round(value)), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = 'rgba(190,216,245,0.95)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(title, x + w / 2, y - 8);
}

function horizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-plane.bank);
  const off = plane.pitch * r * 1.7;
  ctx.fillStyle = '#2f74b5'; ctx.fillRect(-r * 1.6, -r * 1.6 + off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#7a5a36'; ctx.fillRect(-r * 1.6, off, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.6, off - 1.4, r * 3.2, 2.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
  for (const d of [-20, -10, 10, 20]) {
    const ly = off - d * r / 28, lw = d % 20 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath(); ctx.moveTo(-lw, ly); ctx.lineTo(lw, ly); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,200,240,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
}

function bar(ctx, x, y, w, frac, colour, label, warn) {
  ctx.fillStyle = 'rgba(190,216,245,0.95)';
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(10,22,40,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  ctx.fillStyle = warn ? '#ff5a4d' : colour;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, (w - 3) * clamp(frac, 0, 1), 10, 5); ctx.fill(); }
  ctx.strokeStyle = 'rgba(140,190,235,0.4)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.stroke();
}

function minimap(ctx, W, H, game) {
  const size = 168, x = W - size - 18, y = 18;
  panel(ctx, x, y, size, size, 12);
  const { plane, mission } = game;
  const scale = size / 9000;                       // 9 km across
  const toMap = (wx, wz) => [x + size / 2 + (wx - plane.x) * scale, y + size / 2 - (wz - plane.z) * scale];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 10); ctx.clip();
  ctx.fillStyle = 'rgba(16,34,58,0.9)'; ctx.fillRect(x, y, size, size);
  // Fjord ribbon.
  ctx.strokeStyle = 'rgba(50,150,190,0.75)'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let z = plane.z - 4600; z <= plane.z + 4600; z += 300) {
    const [mx, my] = toMap(fjordCentre(z), z);
    z === plane.z - 4600 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  }
  ctx.stroke();
  // Strips and stations.
  for (const strip of STRIPS) {
    const [mx, my] = toMap(strip.x, strip.z);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(strip.heading);
    ctx.fillStyle = '#e8f2ff'; ctx.fillRect(-2.5, -13, 5, 26);
    ctx.restore();
  }
  ctx.fillStyle = '#ffd98a';
  for (const st of STATIONS) {
    const [mx, my] = toMap(st.x, st.z);
    ctx.beginPath(); ctx.arc(mx, my, 3.4, 0, 7); ctx.fill();
  }
  // Objectives.
  if (mission) mission.objectives.forEach((o, i) => {
    if (o.done) return;
    const [mx, my] = toMap(o.x, o.z);
    const isNext = i === mission.current;
    ctx.strokeStyle = isNext ? '#ffc440' : 'rgba(110,220,255,0.8)';
    ctx.lineWidth = isNext ? 2.6 : 1.8;
    ctx.beginPath(); ctx.arc(mx, my, isNext ? 8 + Math.sin(game.t * 3) * 1.6 : 6, 0, 7); ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.arc(mx, my, 2.2, 0, 7); ctx.fill();
  });
  // The plane, pointing its heading.
  ctx.save();
  ctx.translate(x + size / 2, y + size / 2); ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(4.5, 6); ctx.lineTo(11, 9); ctx.lineTo(3, 9); ctx.lineTo(3, 12);
  ctx.lineTo(-3, 12); ctx.lineTo(-3, 9); ctx.lineTo(-11, 9); ctx.lineTo(-4.5, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(190,216,245,0.95)';
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('N ↑  CHART', x + 12, y + size - 10);
}

// Arrow + distance to the current objective, under the compass.
function objectiveGuide(ctx, W, game) {
  const { plane, mission } = game;
  if (!mission || mission.finished) return;
  const o = mission.objectives[mission.current];
  if (!o) return;
  const dx = o.x - plane.x, dz = o.z - plane.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  let rel = bearing - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const cx = W / 2, cy = 118;
  ctx.save();
  ctx.translate(cx - 150, cy);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffc440';
  ctx.beginPath();
  ctx.moveTo(0, -15); ctx.lineTo(9, 9); ctx.lineTo(0, 3); ctx.lineTo(-9, 9);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe2a0';
  ctx.font = 'bold 19px system-ui, sans-serif';
  const distText = dist >= 1000 ? (dist / 1000).toFixed(1) + ' km' : Math.round(dist) + ' m';
  ctx.fillText(`${o.label} — ${distText}`, cx - 128, cy + 7);
}

export function drawHUD(ctx, W, H, game) {
  const { plane, mission, t } = game;
  compassTape(ctx, W, H, plane);
  objectiveGuide(ctx, W, game);
  tape(ctx, 18, H * 0.30, H * 0.40, plane.speed * 3.6, 20, v => String(v), 'AIRSPEED km/h', '#7ee2a8');
  tape(ctx, W - 110, H * 0.30, H * 0.40, plane.alt, 50, v => String(v), 'ALTITUDE m', '#8fd0ff');
  horizon(ctx, 92, H - 96, 56, plane);

  // Engine / airframe bars, bottom centre-left.
  const bx = 176, bw = 190;
  bar(ctx, bx, H - 138, bw, plane.throttle, '#ffb84d', 'THROTTLE  ' + Math.round(plane.throttle * 100) + '%');
  bar(ctx, bx, H - 102, bw, plane.fuel / 100, '#7ee2a8', 'FUEL  ' + Math.round(plane.fuel) + '%', plane.fuel < 22);
  bar(ctx, bx, H - 66, bw, plane.hull / 100, '#8fd0ff', 'HULL  ' + Math.round(plane.hull) + '%', plane.hull < 35);

  // Vertical speed + configuration flags.
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = plane.vs < -6 ? '#ff8a7a' : '#cfe6ff';
  ctx.fillText(`VS ${plane.vs >= 0 ? '+' : ''}${plane.vs.toFixed(1)} m/s`, bx + bw + 22, H - 124);
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(`FLAPS ${plane.flaps ? 'DOWN' : 'up'} · SKIS ${plane.skis ? 'DOWN' : 'up'}`, bx + bw + 22, H - 96);
  if (mission && mission.def.id === 'supply') {
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`CRATES ABOARD: ${mission.crates}`, bx + bw + 22, H - 68);
  }

  // Score + clock, top-left.
  if (mission) {
    panel(ctx, 18, 18, 216, 74, 11);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(190,216,245,0.95)';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SCORE', 34, 36);
    ctx.fillStyle = '#ffe2a0';
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.fillText(String(mission.score).padStart(5, '0'), 34, 64);
    const secs = Math.floor(game.elapsed);
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillStyle = '#eaf3ff';
    ctx.fillText(`${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`, 150, 52);
    ctx.fillStyle = 'rgba(190,216,245,0.95)';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(mission.def.name.toUpperCase(), 34, 78);
  }

  minimap(ctx, W, H, game);

  // Warnings, impossible to miss.
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — nose down, add power', '#ff5a4d']);
  else if (!plane.onGround && plane.speed < 33) warnings.push(['SLOW — near the stall', '#ffb84d']);
  if (plane.fuel <= 0) warnings.push(['FUEL EMPTY — glide for a strip', '#ff5a4d']);
  else if (plane.fuel < 22) warnings.push(['LOW FUEL', '#ffb84d']);
  if (!plane.onGround && plane.vs < -8) warnings.push(['SINK RATE', '#ff5a4d']);
  warnings.slice(0, 2).forEach(([text, colour], i) => {
    if (Math.sin(t * 7) < -0.55) return;               // blink
    ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 36;
    ctx.fillStyle = 'rgba(40,6,6,0.66)';
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, H * 0.24 + i * 44, w, 38, 9); ctx.fill();
    ctx.fillStyle = colour;
    ctx.fillText(text, W / 2, H * 0.24 + i * 44 + 27);
  });

  // Mission banner (start / objective complete / touchdown grade).
  if (mission && t < mission.bannerUntil && mission.banner) {
    const fade = clamp((mission.bannerUntil - t) / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(4,10,22,0.55)';
    const bw2 = Math.max(ctx.measureText(mission.banner).width, 420) + 70;
    ctx.beginPath(); ctx.roundRect(W / 2 - bw2 / 2, H * 0.62, bw2, mission.bannerSub ? 96 : 66, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,64,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(mission.banner, W / 2, H * 0.62 + 46);
    if (mission.bannerSub) {
      ctx.font = '500 17px system-ui, sans-serif';
      ctx.fillStyle = '#d8e8fa';
      wrapText(ctx, mission.bannerSub, W / 2, H * 0.62 + 74, bw2 - 60, 21);
    }
    ctx.restore();
  }
}

export function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, yy); line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
