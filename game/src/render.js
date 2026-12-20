// Northlight Rescue — drawing the night: aurora sky, fjord terrain,
// lit strips and stations, and one small twin-prop ski plane.
// A hand-rolled perspective projection; no libraries, no images.

import { terrainH, surfaceAt, hash2, fbm, STRIPS, STATIONS, LIGHTHOUSE, SEA } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

function mix(c1, c2, t) {
  return [lerp(c1[0], c2[0], t) | 0, lerp(c1[1], c2[1], t) | 0, lerp(c1[2], c2[2], t) | 0];
}
const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;

const FOG = [34, 62, 96];
const SNOW_LIT = [218, 232, 250], SNOW_SHADE = [126, 152, 192];
const FOREST = [32, 84, 64], WATER = [13, 60, 96], ROCK = [86, 98, 122];
const RUNWAY = [44, 52, 66], GLACIER = [168, 214, 236];

// Camera + projection for one frame.
function makeCamera(plane, W, H, cockpit) {
  const fx = Math.sin(plane.heading), fz = Math.cos(plane.heading);
  const back = cockpit ? 0 : 40, up = cockpit ? 2.2 : 12;
  const cam = {
    x: plane.x - fx * back, z: plane.z - fz * back, alt: plane.alt + up,
    fx, fz, rx: fz, rz: -fx,                       // right vector
    cx: W / 2, horizon: H * (cockpit ? 0.46 : 0.42) + plane.pitch * H * 0.55,
    f: H * 1.18,
  };
  cam.project = (x, y, z) => {
    const dx = x - cam.x, dz = z - cam.z;
    const depth = dx * cam.fx + dz * cam.fz;
    if (depth < 6) return null;
    const side = dx * cam.rx + dz * cam.rz;
    return {
      x: cam.cx + (side / depth) * cam.f,
      y: cam.horizon - ((y - cam.alt) / depth) * cam.f,
      depth, scale: cam.f / depth,
    };
  };
  return cam;
}

function drawSky(ctx, W, H, plane, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, '#03081a'); g.addColorStop(0.45, '#0a1e3e');
  g.addColorStop(0.8, '#123654'); g.addColorStop(1, '#1a4a63');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // Stars, drifting slowly against the heading.
  ctx.save();
  for (let i = 0; i < 210; i++) {
    const sx = ((hash2(i, 7) * 1.4 - plane.heading * 0.22) % 1.4 + 1.4) % 1.4;
    const sy = hash2(i, 13) * 0.52;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * (1 - sy * 1.1);
    ctx.fillStyle = i % 9 === 0 ? '#ffe9c4' : '#dfeaff';
    const r = hash2(i, 29) > 0.92 ? 1.9 : 1.1;
    ctx.fillRect(sx * W - W * 0.2, sy * H, r, r);
  }
  ctx.restore();

  // Moon with a cold halo.
  const mx = W * 0.82 - Math.sin(plane.heading) * W * 0.12, my = H * 0.13;
  const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 120);
  halo.addColorStop(0, 'rgba(220,235,255,0.5)'); halo.addColorStop(1, 'rgba(220,235,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(mx, my, 120, 0, 7); ctx.fill();
  ctx.fillStyle = '#eef4ff'; ctx.beginPath(); ctx.arc(mx, my, 21, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(180,198,224,0.55)';
  ctx.beginPath(); ctx.arc(mx - 7, my + 4, 4.5, 0, 7); ctx.arc(mx + 8, my - 6, 3.4, 0, 7); ctx.fill();

  drawAurora(ctx, W, H, plane, t);
}

// Three curtains of light, each a waving band with ray striations.
function drawAurora(ctx, W, H, plane, t) {
  const ribbons = [
    { base: 0.055, amp: 0.045, len: 0.21, hue: ['rgba(64,255,170,', 'rgba(40,200,255,'], a: 0.40, speed: 0.16, phase: 0 },
    { base: 0.135, amp: 0.055, len: 0.25, hue: ['rgba(90,255,190,', 'rgba(150,90,255,'], a: 0.27, speed: 0.11, phase: 2.4 },
    { base: 0.02, amp: 0.032, len: 0.15, hue: ['rgba(120,255,220,', 'rgba(60,160,255,'], a: 0.24, speed: 0.21, phase: 4.9 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const r of ribbons) {
    const drift = -plane.heading * 0.35;
    const top = [], bot = [];
    for (let i = 0; i <= 48; i++) {
      const u = i / 48, x = (u - 0.08) * W * 1.16;
      const wave = Math.sin(u * 7.5 + t * r.speed + r.phase + drift * 3) * r.amp
                 + Math.sin(u * 17 + t * r.speed * 1.7 + r.phase) * r.amp * 0.35;
      const yTop = (r.base + wave) * H;
      const hang = (r.len + Math.sin(u * 11 + t * r.speed * 0.8 + r.phase) * 0.05) * H;
      top.push([x, yTop]); bot.push([x, yTop + hang]);
    }
    const grad = ctx.createLinearGradient(0, r.base * H, 0, (r.base + r.len) * H);
    grad.addColorStop(0, r.hue[1] + '0)');
    grad.addColorStop(0.25, r.hue[0] + (r.a * 0.55) + ')');
    grad.addColorStop(0.78, r.hue[0] + r.a + ')');
    grad.addColorStop(1, r.hue[0] + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    top.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath(); ctx.fill();
    // Rays: brighter vertical striations inside the curtain.
    for (let i = 0; i < 26; i++) {
      const u = i / 26, idx = Math.min(48, Math.round(u * 48));
      const rayA = Math.max(0, Math.sin(u * 27 + t * 0.35 + r.phase)) * r.a * 0.32;
      if (rayA < 0.02) continue;
      ctx.strokeStyle = r.hue[0] + rayA + ')';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(top[idx][0], top[idx][1] + 6);
      ctx.lineTo(bot[idx][0] + Math.sin(u * 9 + t * 0.2) * 9, bot[idx][1]);
      ctx.stroke();
    }
    // The bright lower hem.
    ctx.strokeStyle = r.hue[0] + (r.a * 0.9) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    bot.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }
  ctx.restore();
}

// Far peaks silhouetted against the aurora, two parallax layers.
function drawPeaks(ctx, W, H, plane, horizonY) {
  const layers = [
    { seed: 3.7, height: 0.30, colour: 'rgba(26,52,88,0.85)', drift: 1.4 },
    { seed: 9.2, height: 0.20, colour: 'rgba(20,42,74,0.95)', drift: 2.3 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.colour;
    ctx.beginPath();
    ctx.moveTo(-40, horizonY + 30);
    for (let i = 0; i <= 56; i++) {
      const u = i / 56;
      const n = fbm(u * 7 + plane.heading * layer.drift + layer.seed, layer.seed);
      const peak = Math.pow(Math.max(0, n - 0.34) / 0.66, 1.35);
      ctx.lineTo(u * (W + 80) - 40, horizonY + 26 - peak * H * layer.height);
    }
    ctx.lineTo(W + 40, horizonY + 30);
    ctx.closePath(); ctx.fill();
  }
}

// Terrain as a fan of quads in camera space, rows stretching to the horizon.
function drawTerrain(ctx, W, H, cam, plane, t) {
  const ROWS = 44, COLS = 44;
  const grid = [];
  for (let i = 0; i <= ROWS; i++) {
    const dist = 26 * Math.pow(1.155, i);              // 26 m .. ~8 km
    const halfWidth = dist * 1.25 + 60;
    const row = [];
    for (let j = 0; j <= COLS; j++) {
      const side = (j / COLS * 2 - 1) * halfWidth;
      const x = cam.x + cam.fx * dist + cam.rx * side;
      const z = cam.z + cam.fz * dist + cam.rz * side;
      const h = Math.max(terrainH(x, z), SEA);
      row.push({ x, z, h, p: cam.project(x, h, z) });
    }
    grid.push(row);
  }
  for (let i = ROWS - 1; i >= 0; i--) {
    for (let j = 0; j < COLS; j++) {
      const a = grid[i][j], b = grid[i][j + 1], c = grid[i + 1][j + 1], d = grid[i + 1][j];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
      const mh = (a.h + b.h + c.h + d.h) / 4;
      const surf = surfaceAt(mx, mz);
      let col;
      if (surf.type === 'water') {
        const shimmer = 0.5 + 0.5 * Math.sin(mx * 0.013 + mz * 0.021 + t * 1.1);
        col = mix(WATER, [30, 116, 122], shimmer * 0.28);
      } else if (surf.type === 'runway') col = RUNWAY;
      else if (surf.type === 'glacier') col = GLACIER;
      else if (surf.type === 'rock' || mh > 300) col = mix(ROCK, SNOW_LIT, clamp((mh - 300) / 240, 0, 0.8));
      else {
        const slopeShade = clamp(((c.h - a.h) + (d.h - b.h)) / 260 + 0.5, 0, 1);
        const sparkle = fbm(mx * 0.0035, mz * 0.0035) * 0.22;
        col = mix(SNOW_SHADE, SNOW_LIT, clamp(slopeShade * 0.5 + sparkle + mh / 900, 0, 1));
        // Forest fades in smoothly with the same noise that plants trees.
        const forestN = fbm(mx * 0.0016 + 21.7, mz * 0.0016 + 4.2);
        const forestT = clamp((forestN - 0.52) / 0.14, 0, 1) * (mh < 160 ? 0.62 : 0.15);
        col = mix(col, FOREST, forestT);
      }
      const fogT = clamp((a.p.depth - 700) / 5200, 0, 0.88);
      ctx.fillStyle = css(mix(col, FOG, fogT));
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill();
      // Aurora sheen on the fjord water.
      if (surf.type === 'water' && a.p.depth < 2600) {
        ctx.fillStyle = `rgba(70,255,180,${0.05 + 0.04 * Math.sin(t * 0.9 + mx * 0.004)})`;
        ctx.fill();
      }
    }
  }
}

function glowDot(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.55), 0, 7); ctx.fill();
}

function drawStrip(ctx, cam, strip, t) {
  const s = Math.sin(strip.heading), c = Math.cos(strip.heading);
  const corner = (along, across) => cam.project(
    strip.x + s * along + c * across, strip.elev + 0.4, strip.z + c * along - s * across);
  const hl = strip.len / 2, hw = strip.wid / 2;
  const quad = [corner(-hl, -hw), corner(-hl, hw), corner(hl, hw), corner(hl, -hw)];
  if (quad.some(p => !p)) return;
  const glacier = strip.name.includes('Glacier') || strip.name.includes('Blue');
  ctx.fillStyle = glacier ? 'rgba(190,228,246,0.92)' : 'rgba(38,46,60,0.96)';
  ctx.beginPath();
  quad.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  // Centreline dashes.
  ctx.strokeStyle = glacier ? 'rgba(240,120,40,0.9)' : 'rgba(240,244,255,0.85)';
  for (let a = -hl + 30; a < hl - 20; a += 64) {
    const p1 = corner(a, 0), p2 = corner(a + 32, 0);
    if (!p1 || !p2) continue;
    ctx.lineWidth = Math.max(1, p1.scale * 1.1);
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
  }
  // Edge lights — the thing you actually aim between at night.
  for (let a = -hl; a <= hl; a += 65) {
    for (const sideSign of [-1, 1]) {
      const p = corner(a, sideSign * (hw + 3));
      if (!p || p.depth > 4200) continue;
      glowDot(ctx, p.x, p.y, clamp(p.scale * 1.5, 1, 5), glacier ? 'rgba(255,150,50,0.85)' : 'rgba(255,205,110,0.9)');
    }
  }
  // Threshold bars.
  ctx.fillStyle = 'rgba(245,248,255,0.9)';
  for (let k = -2; k <= 2; k++) {
    const p1 = corner(-hl + 8, k * 8 - 2), p2 = corner(-hl + 44, k * 8 + 2);
    if (p1 && p2) ctx.fillRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.max(1.5, Math.abs(p2.x - p1.x)), Math.max(1.5, Math.abs(p2.y - p1.y)));
  }
  // Windsock by the base strip, streaming with the wind.
  if (!glacier) {
    const base = corner(-hl + 120, hw + 46);
    if (base && base.depth < 2600) {
      const poleH = 13 * base.scale;
      ctx.strokeStyle = '#dfe7f2'; ctx.lineWidth = Math.max(1, base.scale * 0.5);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - poleH); ctx.stroke();
      const flutter = Math.sin(t * 6) * 2;
      ctx.fillStyle = '#ff7a2a';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - poleH);
      ctx.lineTo(base.x + 16 * base.scale, base.y - poleH + 3 * base.scale + flutter);
      ctx.lineTo(base.x, base.y - poleH + 5 * base.scale);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawStation(ctx, cam, st, t) {
  const ground = Math.max(terrainH(st.x, st.z), 1);
  const c = cam.project(st.x, ground, st.z);
  if (!c || c.depth > 5200) return;
  const w = 30 * c.scale, hgt = 15 * c.scale;
  // Warm pool of light on the snow.
  ctx.fillStyle = 'rgba(255,190,90,0.16)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y, w * 1.5, w * 0.34, 0, 0, 7); ctx.fill();
  // Cabin body and roof.
  ctx.fillStyle = '#5a3b2a';
  ctx.fillRect(c.x - w / 2, c.y - hgt, w, hgt);
  ctx.fillStyle = '#e8eef7';
  ctx.beginPath();
  ctx.moveTo(c.x - w * 0.62, c.y - hgt); ctx.lineTo(c.x, c.y - hgt * 1.62); ctx.lineTo(c.x + w * 0.62, c.y - hgt);
  ctx.closePath(); ctx.fill();
  // Lit windows.
  ctx.fillStyle = '#ffd98a';
  const win = Math.max(1.4, w * 0.09);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    if (hash2(i * 3 + (st.x | 0), j) < 0.25) continue;
    ctx.fillRect(c.x - w * 0.38 + i * w * 0.21, c.y - hgt * 0.78 + j * hgt * 0.36, win, win * 1.25);
  }
  // Antenna with a blinking red eye.
  ctx.strokeStyle = '#cfd9e8'; ctx.lineWidth = Math.max(1, c.scale * 0.4);
  ctx.beginPath(); ctx.moveTo(c.x + w * 0.34, c.y - hgt); ctx.lineTo(c.x + w * 0.34, c.y - hgt * 2.3); ctx.stroke();
  if (Math.sin(t * 2.6 + st.x) > 0.2) glowDot(ctx, c.x + w * 0.34, c.y - hgt * 2.3, clamp(c.scale * 1.6, 1.2, 5), 'rgba(255,70,60,0.9)');
}

function drawLighthouse(ctx, cam, t) {
  const ground = Math.max(terrainH(LIGHTHOUSE.x, LIGHTHOUSE.z), 1);
  const c = cam.project(LIGHTHOUSE.x, ground, LIGHTHOUSE.z);
  if (!c || c.depth > 6500) return;
  const w = 13 * c.scale, hgt = 46 * c.scale;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#e8ecf4' : '#c73e33';
    const y0 = c.y - (hgt / 4) * i, y1 = c.y - (hgt / 4) * (i + 1);
    const w0 = w * (1 - i * 0.13), w1 = w * (1 - (i + 1) * 0.13);
    ctx.beginPath();
    ctx.moveTo(c.x - w0 / 2, y0); ctx.lineTo(c.x + w0 / 2, y0);
    ctx.lineTo(c.x + w1 / 2, y1); ctx.lineTo(c.x - w1 / 2, y1);
    ctx.closePath(); ctx.fill();
  }
  const lampY = c.y - hgt - 4 * c.scale;
  // Rotating beam sweeping the fjord.
  const ang = t * 0.45;
  const tip = cam.project(LIGHTHOUSE.x + Math.sin(ang) * 1100, ground + 30, LIGHTHOUSE.z + Math.cos(ang) * 1100);
  if (tip) {
    const grad = ctx.createLinearGradient(c.x, lampY, tip.x, tip.y);
    grad.addColorStop(0, 'rgba(255,240,190,0.5)'); grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(c.x, lampY);
    ctx.lineTo(tip.x, tip.y - 26 * c.scale); ctx.lineTo(tip.x, tip.y + 26 * c.scale);
    ctx.closePath(); ctx.fill();
  }
  glowDot(ctx, c.x, lampY, clamp(c.scale * 2.4, 1.6, 7), 'rgba(255,238,180,0.95)');
}

function drawRing(ctx, cam, ring, t, isNext) {
  const pulse = 1 + Math.sin(t * 2.4) * 0.025;
  const face = ring.face || 0;
  const rx = Math.cos(face), rz = -Math.sin(face);
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const p = cam.project(
      ring.x + rx * Math.cos(a) * ring.r * pulse,
      ring.alt + Math.sin(a) * ring.r * pulse,
      ring.z + rz * Math.cos(a) * ring.r * pulse);
    if (!p) return;
    pts.push(p);
  }
  const centre = cam.project(ring.x, ring.alt, ring.z);
  if (!centre) return;
  const colour = isNext ? '255,196,64' : '80,220,255';
  // Faint pillar of light down to the snow so rings read from far off.
  const foot = cam.project(ring.x, Math.max(terrainH(ring.x, ring.z), SEA), ring.z);
  if (foot && centre.depth < 3800) {
    ctx.strokeStyle = `rgba(${colour},0.20)`;
    ctx.lineWidth = Math.max(1, centre.scale * 2.2);
    ctx.beginPath(); ctx.moveTo(centre.x, centre.y + ring.r * centre.scale * 0.8); ctx.lineTo(foot.x, foot.y); ctx.stroke();
  }
  ctx.fillStyle = `rgba(${colour},${isNext ? 0.10 : 0.05})`;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.shadowColor = `rgba(${colour},0.95)`;
  ctx.shadowBlur = isNext ? 22 : 10;
  ctx.strokeStyle = `rgba(${colour},0.98)`;
  ctx.lineWidth = clamp(centre.scale * 2.6, 2, 13);
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = clamp(centre.scale * 0.9, 1, 4);
  ctx.stroke();
  ctx.restore();
  // Chevrons on the rim, pointing the way through.
  ctx.fillStyle = `rgba(${colour},0.95)`;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + t * 0.5;
    const px = centre.x + Math.cos(a) * ring.r * centre.scale * pulse;
    const py = centre.y - Math.sin(a) * ring.r * centre.scale * pulse;
    const s = clamp(centre.scale * 4.5, 3, 16);
    ctx.beginPath();
    ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.7, py + s * 0.6); ctx.lineTo(px - s * 0.7, py + s * 0.6);
    ctx.closePath(); ctx.fill();
  }
}

function drawTrees(ctx, cam, plane) {
  const step = 88, range = 1500;
  const gx0 = Math.floor((plane.x - range) / step), gx1 = Math.floor((plane.x + range) / step);
  const gz0 = Math.floor((plane.z - range) / step), gz1 = Math.floor((plane.z + range) / step);
  const trees = [];
  for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
    if (hash2(gx, gz) > 0.42) continue;
    const x = gx * step + hash2(gx, gz + 99) * step;
    const z = gz * step + hash2(gx + 55, gz) * step;
    const h = terrainH(x, z);
    if (h < 4 || h > 155) continue;
    if (fbm(x * 0.0016 + 21.7, z * 0.0016 + 4.2) < 0.54) continue;
    const p = cam.project(x, h, z);
    if (!p || p.depth < 30 || p.depth > range) continue;
    trees.push({ p, s: 0.8 + hash2(gx + 7, gz + 3) * 0.7 });
  }
  trees.sort((a, b) => b.p.depth - a.p.depth);
  for (const { p, s } of trees) {
    const hgt = 17 * s * p.scale, w = 6.5 * s * p.scale;
    if (hgt < 2) continue;
    ctx.fillStyle = '#12362c';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - hgt); ctx.lineTo(p.x + w, p.y); ctx.lineTo(p.x - w, p.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(220,235,250,0.75)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - hgt); ctx.lineTo(p.x + w * 0.42, p.y - hgt * 0.62); ctx.lineTo(p.x - w * 0.42, p.y - hgt * 0.62);
    ctx.closePath(); ctx.fill();
  }
}

function drawCrate(ctx, cam, crate) {
  const p = cam.project(crate.x, crate.alt, crate.z);
  if (!p) return;
  const s = clamp(p.scale, 0.2, 3);
  if (!crate.landed) {
    // Parachute canopy and lines.
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, 15 * s, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f6fa';
    ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, 15 * s, Math.PI * 1.25, Math.PI * 1.75); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(240,244,255,0.8)'; ctx.lineWidth = Math.max(1, s);
    for (const dx of [-13, 0, 13]) {
      ctx.beginPath(); ctx.moveTo(p.x + dx * s, p.y - 15 * s); ctx.lineTo(p.x, p.y - 3 * s); ctx.stroke();
    }
  }
  ctx.fillStyle = '#8a5a30';
  ctx.fillRect(p.x - 6 * s, p.y - 5 * s, 12 * s, 10 * s);
  ctx.strokeStyle = '#5e3c1e'; ctx.lineWidth = Math.max(1, s);
  ctx.strokeRect(p.x - 6 * s, p.y - 5 * s, 12 * s, 10 * s);
  ctx.beginPath(); ctx.moveTo(p.x - 6 * s, p.y - 5 * s); ctx.lineTo(p.x + 6 * s, p.y + 5 * s); ctx.stroke();
  glowDot(ctx, p.x, p.y - 7 * s, clamp(s * 1.6, 1, 4), 'rgba(120,255,170,0.9)');
}

// The aeroplane itself, seen from behind and slightly above: twin props,
// high wing, orange tips, skis, blinking nav lights.
function drawPlaneChase(ctx, W, H, plane, t) {
  const s = H / 720 * 0.94;
  const cx = W / 2, cy = H * 0.635 - plane.pitch * H * 0.10 + Math.sin(t * 1.7) * 2.5 * s;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  ctx.scale(s, s);

  // Exhaust puffs trailing from both nacelles.
  for (const sideSign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const u = ((t * 1.6 + i / 5) % 1);
      ctx.fillStyle = `rgba(210,224,240,${0.20 * (1 - u) * (0.3 + plane.throttle)})`;
      ctx.beginPath();
      ctx.arc(sideSign * 108 + Math.sin(u * 9 + sideSign) * 4, 34 + u * 86, 5 + u * 15, 0, 7);
      ctx.fill();
    }
  }

  const body = '#e9eef6', shade = '#b9c6da', teal = '#12808c', orange = '#ff7a2a';

  // Horizontal stabiliser.
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-96, -52); ctx.lineTo(96, -52); ctx.lineTo(78, -34); ctx.lineTo(-78, -34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = orange;
  ctx.fillRect(-96, -52, 22, 9); ctx.fillRect(74, -52, 22, 9);

  // Main wing with dihedral and orange tips.
  const wingGrad = ctx.createLinearGradient(-230, 0, 230, 0);
  wingGrad.addColorStop(0, shade); wingGrad.addColorStop(0.5, body); wingGrad.addColorStop(1, shade);
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-232, -16); ctx.lineTo(-40, 2); ctx.lineTo(40, 2); ctx.lineTo(232, -16);
  ctx.lineTo(226, 8); ctx.lineTo(40, 24); ctx.lineTo(-40, 24); ctx.lineTo(-226, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = orange;
  ctx.beginPath(); ctx.moveTo(-232, -16); ctx.lineTo(-188, -11); ctx.lineTo(-186, 11); ctx.lineTo(-226, 8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(232, -16); ctx.lineTo(188, -11); ctx.lineTo(186, 11); ctx.lineTo(226, 8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,90,120,0.5)'; ctx.lineWidth = 1.6;
  for (const ax of [-160, -70, 70, 160]) {
    ctx.beginPath(); ctx.moveTo(ax, ax < 0 ? -6 : -6); ctx.lineTo(ax, 15); ctx.stroke();
  }

  // Engine nacelles and spinning propellers.
  for (const sideSign of [-1, 1]) {
    const nx = sideSign * 108;
    ctx.fillStyle = teal;
    ctx.beginPath();
    ctx.ellipse(nx, 16, 21, 34, 0, 0, 7); ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.ellipse(nx, 40, 17, 12, 0, 0, 7); ctx.fill();
    // Prop disc + blades.
    ctx.fillStyle = 'rgba(200,220,245,0.16)';
    ctx.beginPath(); ctx.ellipse(nx, 8, 13, 62, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,38,52,0.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      const a = plane.propAngle * (sideSign > 0 ? 1 : -1) + b * Math.PI * 2 / 3;
      ctx.beginPath();
      ctx.moveTo(nx, 8);
      ctx.lineTo(nx + Math.sin(a) * 11, 8 + Math.cos(a) * 58);
      ctx.stroke();
    }
    ctx.fillStyle = orange;
    ctx.beginPath(); ctx.arc(nx, 8, 6.5, 0, 7); ctx.fill();
  }

  // Fuselage.
  const fusGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  fusGrad.addColorStop(0, shade); fusGrad.addColorStop(0.5, '#f6f9fd'); fusGrad.addColorStop(1, shade);
  ctx.fillStyle = fusGrad;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(40, -58, 47, -18, 45, 26);
  ctx.bezierCurveTo(43, 66, 26, 92, 0, 96);
  ctx.bezierCurveTo(-26, 92, -43, 66, -45, 26);
  ctx.bezierCurveTo(-47, -18, -40, -58, 0, -58);
  ctx.closePath(); ctx.fill();
  // Cheatlines.
  ctx.fillStyle = teal; ctx.fillRect(-45, 30, 90, 9);
  ctx.fillStyle = orange; ctx.fillRect(-45, 41, 90, 5);
  // Cabin windows glowing warm.
  ctx.fillStyle = '#ffd98a';
  for (const wx of [-30, -11, 11, 30]) {
    ctx.beginPath();
    ctx.roundRect(wx - 7, -34, 14, 17, 5); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(70,90,120,0.55)'; ctx.lineWidth = 1.6;
  ctx.strokeRect(-17, 52, 34, 34);                       // cargo door
  ctx.fillStyle = '#33465e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NL-7', 0, 74);

  // Tail fin.
  ctx.fillStyle = orange;
  ctx.beginPath();
  ctx.moveTo(-7, -52); ctx.lineTo(0, -128); ctx.lineTo(16, -128); ctx.lineTo(20, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6f9fd';
  ctx.beginPath();
  ctx.moveTo(-2, -96); ctx.lineTo(18, -96); ctx.lineTo(19, -78); ctx.lineTo(0, -78);
  ctx.closePath(); ctx.fill();
  if (Math.sin(t * 4.2) > 0.35) glowDot(ctx, 8, -132, 5, 'rgba(255,60,50,0.95)');

  // Ski gear: struts and long orange skis.
  ctx.strokeStyle = '#46586e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const sideSign of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sideSign * 26, 78); ctx.lineTo(sideSign * 44, 122); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sideSign * 10, 88); ctx.lineTo(sideSign * 44, 122); ctx.stroke();
    ctx.fillStyle = orange;
    ctx.beginPath();
    ctx.roundRect(sideSign * 44 - 9, 118, 18, 62, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(sideSign * 44 - 9, 118, 18, 7);
  }

  // Navigation lights.
  glowDot(ctx, -230, -8, 6, 'rgba(255,60,60,0.95)');
  glowDot(ctx, 230, -8, 6, 'rgba(60,255,140,0.95)');
  if (Math.sin(t * 2.2) > 0.75) glowDot(ctx, 0, 96, 5, 'rgba(255,255,255,0.95)');
  ctx.restore();
}

// Cockpit: nose, prop blur, panel with lit gauges, window pillars.
function drawCockpit(ctx, W, H, plane, t) {
  const s = H / 720;
  ctx.save();
  // Propeller blur arcs either side of the nose.
  ctx.strokeStyle = 'rgba(190,212,240,0.20)';
  ctx.lineWidth = 26 * s;
  for (const sideSign of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(W / 2 + sideSign * W * 0.30, H * 0.72, H * 0.30, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  // Nose cowling.
  const noseGrad = ctx.createLinearGradient(0, H * 0.66, 0, H);
  noseGrad.addColorStop(0, '#12808c'); noseGrad.addColorStop(1, '#0a4a56');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(W * 0.40, H); ctx.quadraticCurveTo(W * 0.44, H * 0.70, W / 2, H * 0.685);
  ctx.quadraticCurveTo(W * 0.56, H * 0.70, W * 0.60, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7a2a';
  ctx.fillRect(W * 0.485, H * 0.70, W * 0.03, H * 0.05);
  // Panel.
  ctx.fillStyle = '#141c2a';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.86);
  ctx.quadraticCurveTo(W / 2, H * 0.74, W, H * 0.86);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,90,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.86); ctx.quadraticCurveTo(W / 2, H * 0.74, W, H * 0.86); ctx.stroke();
  // Gauges with needles.
  const gauges = [
    { x: 0.16, label: 'KT', frac: clamp(plane.speed * 1.94 / 160, 0, 1) },
    { x: 0.30, label: 'ALT', frac: clamp(plane.alt / 900, 0, 1) },
    { x: 0.70, label: 'FUEL', frac: plane.fuel / 100 },
    { x: 0.84, label: 'HULL', frac: plane.hull / 100 },
  ];
  for (const g of gauges) {
    const gx = W * g.x, gy = H * 0.915, r = 44 * s;
    ctx.fillStyle = '#0a101c';
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3d5474'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
      ctx.strokeStyle = '#cfe0f4'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78);
      ctx.lineTo(gx + Math.cos(a) * r * 0.92, gy + Math.sin(a) * r * 0.92);
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + g.frac * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(na) * r * 0.8, gy + Math.sin(na) * r * 0.8); ctx.stroke();
    ctx.fillStyle = '#9fb8d8'; ctx.font = `bold ${13 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
    ctx.fillText(g.label, gx, gy + r * 0.62);
  }
  // Artificial horizon in the middle of the panel.
  const hx = W / 2, hy = H * 0.90, hr = 52 * s;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.bank);
  const pitchOff = plane.pitch * hr * 1.6;
  ctx.fillStyle = '#2a6ea8'; ctx.fillRect(-hr * 1.5, -hr * 1.5 + pitchOff, hr * 3, hr * 1.5);
  ctx.fillStyle = '#6e4f30'; ctx.fillRect(-hr * 1.5, pitchOff, hr * 3, hr * 1.5);
  ctx.fillStyle = '#fff'; ctx.fillRect(-hr * 1.5, pitchOff - 1.5, hr * 3, 3);
  ctx.restore();
  ctx.strokeStyle = '#3d5474'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.55, hy); ctx.lineTo(hx - hr * 0.16, hy); ctx.lineTo(hx, hy + 7 * s);
  ctx.lineTo(hx + hr * 0.16, hy); ctx.lineTo(hx + hr * 0.55, hy);
  ctx.stroke();
  // Window pillars.
  ctx.fillStyle = '#101826';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.055, 0); ctx.lineTo(W * 0.13, H * 0.88); ctx.lineTo(0, H * 0.9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.945, 0); ctx.lineTo(W * 0.87, H * 0.88); ctx.lineTo(W, H * 0.9); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawSnowfall(ctx, W, H, plane, t) {
  ctx.save();
  ctx.fillStyle = 'rgba(240,248,255,0.85)';
  for (let i = 0; i < 130; i++) {
    const speed = 26 + hash2(i, 41) * 60;
    const x = ((hash2(i, 43) * W + t * (14 + plane.speed * 0.6) * (0.4 + hash2(i, 47))) % (W + 40)) - 20;
    const y = ((hash2(i, 53) * H + t * speed) % (H + 20)) - 10;
    const r = 0.8 + hash2(i, 59) * 1.9;
    ctx.globalAlpha = 0.25 + hash2(i, 61) * 0.6;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// Full frame. game: {plane, mission, crates, t, camera, shotRing}
export function drawScene(ctx, W, H, game) {
  const { plane, mission, crates, t } = game;
  const cockpit = game.camera === 'cockpit';
  const cam = makeCamera(plane, W, H, cockpit);
  drawSky(ctx, W, H, plane, t);
  drawPeaks(ctx, W, H, plane, cam.horizon);
  drawTerrain(ctx, W, H, cam, plane, t);
  for (const strip of STRIPS) drawStrip(ctx, cam, strip, t);
  drawTrees(ctx, cam, plane);
  drawLighthouse(ctx, cam, t);
  for (const st of STATIONS) drawStation(ctx, cam, st, t);
  if (mission) {
    mission.objectives.forEach((o, i) => {
      if (o.type === 'ring' && !o.done) drawRing(ctx, cam, o, t, i === mission.current);
    });
  }
  if (game.shotRing) drawRing(ctx, cam, game.shotRing, t, true);
  for (const crate of crates) drawCrate(ctx, cam, crate);
  if (cockpit) drawCockpit(ctx, W, H, plane, t);
  else drawPlaneChase(ctx, W, H, plane, t);
  drawSnowfall(ctx, W, H, plane, t);
  // Vignette to seat the eye in the middle of the frame.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(2,6,16,0)'); v.addColorStop(1, 'rgba(2,6,16,0.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
