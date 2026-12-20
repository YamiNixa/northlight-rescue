// Northlight Rescue — three night jobs for one small ski plane.
// Each mission is a list of objectives the HUD can point at: rings to
// thread, crates to drop, a strip to arrive on in one piece.

import { STATIONS, GLACIER_STRIP } from './world.js';

const glacierDir = { x: Math.sin(GLACIER_STRIP.heading), z: Math.cos(GLACIER_STRIP.heading) };
const gate = (back, alt) => ({
  type: 'ring',
  x: GLACIER_STRIP.x - glacierDir.x * back,
  z: GLACIER_STRIP.z - glacierDir.z * back,
  alt, r: 52, label: 'Canyon gate', face: GLACIER_STRIP.heading,
});

export const MISSIONS = [
  {
    id: 'survey',
    name: 'Aurora Survey',
    brief: 'Thread six survey rings up the fjord while the aurora is bright. Mind the fuel — the last ring is a long way from home.',
    fuel: 100,
    objectives: [
      { type: 'ring', x: 240, z: 620, alt: 150, r: 46, label: 'Survey ring 1' },
      { type: 'ring', x: 720, z: 1420, alt: 195, r: 46, label: 'Survey ring 2' },
      { type: 'ring', x: 480, z: 2320, alt: 165, r: 46, label: 'Survey ring 3' },
      { type: 'ring', x: 920, z: 3220, alt: 215, r: 46, label: 'Survey ring 4' },
      { type: 'ring', x: 320, z: 4120, alt: 185, r: 46, label: 'Survey ring 5' },
      { type: 'ring', x: -260, z: 5020, alt: 230, r: 46, label: 'Survey ring 6' },
    ],
  },
  {
    id: 'supply',
    name: 'Station Supply',
    brief: 'Scoop three supply crates on a low pass over Kittiwake Base, then parachute one onto each research station. Closer drops score more.',
    fuel: 100,
    objectives: [
      { type: 'pickup', x: 0, z: 120, alt: 26, r: 130, label: 'Low pass over base — collect crates' },
      { type: 'drop', x: STATIONS[2].x, z: STATIONS[2].z, alt: 0, r: 95, label: 'Drop for ' + STATIONS[2].name },
      { type: 'drop', x: STATIONS[0].x, z: STATIONS[0].z, alt: 0, r: 95, label: 'Drop for ' + STATIONS[0].name },
      { type: 'drop', x: STATIONS[1].x, z: STATIONS[1].z, alt: 0, r: 95, label: 'Drop for ' + STATIONS[1].name },
    ],
  },
  {
    id: 'glacier',
    name: 'Glacier Landing',
    brief: 'Follow the canyon gates west, then put the skis down on the short Blue Ice Strip. Slow, flat and gentle wins the grade.',
    fuel: 100,
    objectives: [
      gate(2250, GLACIER_STRIP.elev + 185),
      gate(1600, GLACIER_STRIP.elev + 140),
      gate(980, GLACIER_STRIP.elev + 95),
      { type: 'land', x: GLACIER_STRIP.x, z: GLACIER_STRIP.z, alt: GLACIER_STRIP.elev, r: 300, label: 'Land on Blue Ice Strip' },
    ],
  },
];

export function startMission(index) {
  const def = MISSIONS[index];
  return {
    def, index,
    objectives: def.objectives.map(o => ({ ...o, done: false })),
    current: 0, score: 0, crates: 0,
    banner: def.name, bannerSub: def.brief, bannerUntil: 0,
    finished: false, failed: false, failReason: '',
  };
}

export function currentObjective(mission) {
  return mission.objectives[mission.current] || null;
}
