// Northlight Rescue — the arctic world: fjords, snowfields, strips, stations.
// Everything is analytic and deterministic: the same seed of coordinates
// always grows the same mountains, so missions and screenshots agree.

export const SEA = 0;

// Small integer hash -> [0,1). Stable across runs and machines.
export function hash2(ix, iz) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

// Smooth value noise with bilinear interpolation between lattice points.
export function noise2(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

// Fractal noise, three octaves — broad massifs plus a little crag.
export function fbm(x, z) {
  return noise2(x, z) * 0.55 + noise2(x * 2.13 + 7.3, z * 2.13 + 2.9) * 0.3
       + noise2(x * 4.7 + 13.1, z * 4.7 + 5.7) * 0.15;
}

// The main fjord snakes north; its centreline x for a given z.
export function fjordCentre(z) {
  return 700 * Math.sin(z * 0.00055) + 300 * Math.sin(z * 0.00021 + 2.0);
}

// Landing strips. heading 0 = pointing north (+z).
export const BASE_STRIP = { name: 'Kittiwake Base', x: 0, z: 0, heading: 0, len: 780, wid: 54, elev: 3 };
export const GLACIER_STRIP = { name: 'Blue Ice Strip', x: -2400, z: 4600, heading: 0.5, len: 560, wid: 62, elev: 132 };
export const STRIPS = [BASE_STRIP, GLACIER_STRIP];

export const LIGHTHOUSE = { x: -560, z: -1950 };

// Research stations that need supply drops. Ground height is sampled live.
export const STATIONS = [
  { name: 'Aurora Hut', x: 1500, z: 1800 },
  { name: 'Fjord Lab', x: -950, z: 3250 },
  { name: 'Icecap Post', x: 1150, z: -1500 },
];

// Local coordinates of a point relative to a strip (along / across).
export function stripLocal(strip, x, z) {
  const dx = x - strip.x, dz = z - strip.z;
  const s = Math.sin(strip.heading), c = Math.cos(strip.heading);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Raw mountain height before strips are bulldozed flat.
function rawHeight(x, z) {
  const massif = fbm(x * 0.00042 + 3.1, z * 0.00042 + 8.4);
  const ridge = Math.pow(Math.max(0, massif - 0.24) / 0.76, 1.5);
  const hills = Math.pow(fbm(x * 0.00105 + 5.6, z * 0.00105 + 11.3), 2) * 150;
  let h = 12 + ridge * 540 + hills + (fbm(x * 0.0021 + 9.2, z * 0.0021 + 1.4) - 0.5) * 40;
  // Carve the fjord channel down through whatever mountains it crosses.
  const dFjord = Math.abs(x - fjordCentre(z));
  h -= 150 * Math.exp(-(dFjord / 310) * (dFjord / 310));
  // A second, narrower inlet reaching west toward the glacier.
  const inletZ = 3950 + 260 * Math.sin(x * 0.0006);
  const dInlet = Math.abs(z - inletZ);
  if (x < 400) h -= 110 * Math.exp(-(dInlet / 230) * (dInlet / 230));
  return h;
}

// Terrain height in metres. Strips flatten their neighbourhood smoothly.
export function terrainH(x, z) {
  let h = rawHeight(x, z);
  for (const strip of STRIPS) {
    const { along, across } = stripLocal(strip, x, z);
    const da = Math.max(0, Math.abs(along) - strip.len / 2);
    const dc = Math.max(0, Math.abs(across) - strip.wid / 2);
    const dist = Math.hypot(da, dc);
    const blend = 1 - smoothstep(0, 540, dist);
    if (blend > 0) h = h * (1 - blend) + strip.elev * blend;
  }
  return h;
}

// What is under a point — drives colour, landing rules and crash damage.
export function surfaceAt(x, z) {
  for (const strip of STRIPS) {
    const { along, across } = stripLocal(strip, x, z);
    if (Math.abs(along) <= strip.len / 2 && Math.abs(across) <= strip.wid / 2) {
      return { h: strip.elev, type: strip === BASE_STRIP ? 'runway' : 'glacier', strip };
    }
  }
  const h = terrainH(x, z);
  if (h < SEA + 0.6) return { h, type: 'water' };
  const forestNoise = fbm(x * 0.0016 + 21.7, z * 0.0016 + 4.2);
  if (h > 6 && h < 150 && forestNoise > 0.56) return { h, type: 'forest' };
  if (h > 250) return { h, type: 'rock' };
  return { h, type: 'snow' };
}

// Slope estimate for shading (metres of rise over a short run).
export function slopeAt(x, z) {
  const e = 26;
  const dx = terrainH(x + e, z) - terrainH(x - e, z);
  const dz = terrainH(x, z + e) - terrainH(x, z - e);
  return Math.hypot(dx, dz) / (2 * e);
}
