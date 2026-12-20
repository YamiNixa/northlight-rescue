// Northlight Rescue — one ski plane, three night jobs, an aurora for
// company. This file owns the game state and the loop; flying lives in
// plane.js, drawing in render.js/hud.js, the world in world.js.

import { createPlane, stepPlane } from './plane.js';
import { MISSIONS, startMission } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { drawHUD, wrapText } from './hud.js';
import { terrainH, GLACIER_STRIP } from './world.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  W = innerWidth; H = innerHeight;
  canvas.width = W; canvas.height = H;
}
addEventListener('resize', resize);
resize();

const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  state: 'title',               // title | playing | paused | done
  selected: 0,
  plane: createPlane(),
  mission: null,
  crates: [],
  camera: 'chase',
  t: 0, elapsed: 0,
  shotRing: null,
  wind: { x: 1.5, z: -0.8, gust: 1.2 },
  message: '',
};

function banner(title, sub = '', seconds = 3.4) {
  if (!game.mission) return;
  game.mission.banner = title;
  game.mission.bannerSub = sub;
  game.mission.bannerUntil = game.t + seconds;
}

function beginMission(index) {
  game.selected = index;
  game.plane = createPlane();
  game.mission = startMission(index);
  game.plane.fuel = game.mission.def.fuel;
  game.crates = [];
  game.elapsed = 0;
  game.state = 'playing';
  game.shotRing = null;
  banner(game.mission.def.name, game.mission.def.brief, 5.5);
}

function finishMission(failed, reason = '') {
  const m = game.mission;
  m.finished = true;
  m.failed = failed;
  m.failReason = reason;
  if (!failed) {
    const timeBonus = Math.max(0, Math.round(900 - game.elapsed * 1.4));
    const careBonus = Math.round(game.plane.hull * 3 + game.plane.fuel * 2);
    m.score += timeBonus + careBonus;
    m.breakdown = `Time bonus ${timeBonus} · careful-flying bonus ${careBonus}`;
    audio.good();
  } else {
    audio.thud();
  }
  game.state = 'done';
}

function advanceObjective(points, title, sub = '') {
  const m = game.mission;
  const o = m.objectives[m.current];
  if (o) o.done = true;
  m.score += points;
  m.current += 1;
  audio.ring();
  if (m.current >= m.objectives.length) {
    finishMission(false);
  } else {
    banner(title, sub || `Next: ${m.objectives[m.current].label}`, 3.2);
  }
}

function dropCrate() {
  const m = game.mission, p = game.plane;
  if (!m || p.onGround || m.crates <= 0) return;
  m.crates -= 1;
  game.crates.push({
    x: p.x, z: p.z, alt: p.alt - 3,
    vx: Math.sin(p.heading) * p.speed * 0.72,
    vz: Math.cos(p.heading) * p.speed * 0.72,
    landed: false, judged: false,
  });
  audio.drop();
  banner('Crate away', 'Watch the parachute — the wind has opinions.', 1.8);
}

function stepCrates(dt) {
  const m = game.mission;
  for (const crate of game.crates) {
    if (crate.landed) continue;
    crate.vx += (game.wind.x - crate.vx) * dt * 0.45;
    crate.vz += (game.wind.z - crate.vz) * dt * 0.45;
    crate.x += crate.vx * dt;
    crate.z += crate.vz * dt;
    crate.alt -= 6.2 * dt;                       // parachute descent
    const ground = Math.max(terrainH(crate.x, crate.z), 0.5);
    if (crate.alt <= ground + 1) {
      crate.alt = ground + 1;
      crate.landed = true;
      if (crate.judged || !m || m.finished) continue;
      crate.judged = true;
      const o = m.objectives[m.current];
      if (o && o.type === 'drop') {
        const dist = Math.hypot(crate.x - o.x, crate.z - o.z);
        if (dist <= o.r) {
          const accuracy = Math.round((o.r - dist) * 4);
          advanceObjective(300 + accuracy, 'Delivered!', `${Math.round(dist)} m from the door — accuracy bonus ${accuracy}.`);
          audio.good();
        } else if (m.crates > 0) {
          banner('Missed the station', `${Math.round(dist)} m out. ${m.crates} crate(s) left — line up another drop.`, 3.4);
          audio.thud();
        } else {
          // Out of crates: send the pilot back to base for more.
          m.objectives.splice(m.current, 0, {
            type: 'pickup', x: 0, z: 120, alt: 26, r: 130,
            label: 'Low pass over base — collect more crates', done: false,
          });
          banner('Out of crates', 'Back to Kittiwake Base for a fresh load, then try the drop again.', 3.8);
          audio.thud();
        }
      }
    }
  }
}

function checkObjectives(event) {
  const m = game.mission, p = game.plane;
  if (!m || m.finished) return;
  const o = m.objectives[m.current];
  if (!o) return;
  const dist2d = Math.hypot(p.x - o.x, p.z - o.z);
  if (o.type === 'ring') {
    const dist3d = Math.hypot(p.x - o.x, p.z - o.z, p.alt - o.alt);
    if (dist3d < o.r + 16) advanceObjective(500, 'Ring threaded!', '');
  } else if (o.type === 'pickup') {
    if (dist2d < o.r && p.alt < 78 && !p.onGround && p.speed > 24) {
      m.crates = 3;
      advanceObjective(200, 'Crates aboard', 'Three supply crates slung underneath. Space drops one.');
    }
  } else if (o.type === 'land' && event === 'touchdown') {
    if (p.lastTouchdown && p.lastTouchdown.surface === 'glacier') {
      const vs = p.lastTouchdown.vs;
      const points = vs > -1.8 ? 1000 : vs > -3.4 ? 720 : 420;
      advanceObjective(points, 'On the blue ice!', p.lastTouchdown.grade + '.');
    }
  }
}

function handlePlaneEvent(event) {
  const p = game.plane, m = game.mission;
  if (!event) return;
  if (event === 'liftoff') banner('Airborne', 'Follow the gold arrow to your objective.', 2.2);
  if (event === 'touchdown' && p.lastTouchdown) {
    audio.thud();
    const o = m && m.objectives[m.current];
    if (!(o && o.type === 'land' && p.lastTouchdown.surface === 'glacier')) {
      banner('Touchdown', p.lastTouchdown.grade + '. Throttle up and pull back to fly again.', 3);
    }
  }
  if (event === 'crash') { audio.thud(); banner('Heavy impact!', 'The hull took that one. Check the gauge before flying on.', 3.4); }
  if (event === 'splash') { audio.thud(); banner('Into the fjord!', 'Skis and open water do not mix. Hull badly hurt.', 3.4); }
  if (p.hull <= 0 && m && !m.finished) finishMission(true, 'The aeroplane is bent beyond flying. The aurora, unbothered, dances on.');
}

function update(dt) {
  game.t += dt;
  if (game.state !== 'playing') { audio.engine(0, 0, false); return; }
  game.elapsed += dt;
  const p = game.plane;

  if (input.consume('Space')) dropCrate();
  if (input.consume('KeyF')) { p.flaps = !p.flaps; banner(p.flaps ? 'Flaps down' : 'Flaps up', p.flaps ? 'Slower stall, more drag — good for landing.' : '', 1.6); }
  if (input.consume('KeyG')) { p.skis = !p.skis; banner(p.skis ? 'Skis down' : 'Skis up', p.skis ? 'Ready for snow.' : 'A touch faster, but landing will scrape.', 1.6); }
  if (input.consume('KeyC')) game.camera = game.camera === 'chase' ? 'cockpit' : 'chase';
  if (input.consume('KeyP')) { game.state = 'paused'; return; }
  if (input.consume('KeyR')) { beginMission(game.selected); return; }
  if (input.consume('Escape')) { game.state = 'title'; setupTitleScene(); return; }

  // Wind wanders slowly so drops and landings stay interesting.
  game.wind.x = 1.5 + Math.sin(game.t * 0.05) * 1.1;
  game.wind.z = -0.8 + Math.cos(game.t * 0.037) * 0.9;

  const ctrl = input.poll();
  const event = stepPlane(p, ctrl, dt, game.wind);
  handlePlaneEvent(event);
  stepCrates(dt);
  checkObjectives(event);
  audio.engine(p.throttle, p.speed, true);
  if (p.stalled && Math.sin(game.t * 6) > 0.92) audio.alarm();
  if (p.fuel <= 0 && p.onGround && p.speed < 2 && game.mission && !game.mission.finished) {
    finishMission(true, 'Out of fuel and parked in the snow, a long walk from anywhere warm.');
  }
}

// ---------- Title / end overlays ----------
function panelBox(x, y, w, h) {
  ctx.fillStyle = 'rgba(5,12,26,0.78)';
  ctx.strokeStyle = 'rgba(140,200,245,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
}

function drawTitle() {
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(80,255,190,0.65)'; ctx.shadowBlur = 26;
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('NORTHLIGHT RESCUE', W / 2, H * 0.17);
  ctx.restore();
  ctx.fillStyle = '#a8e6c8';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('One ski plane · three night jobs · the aurora for company', W / 2, H * 0.17 + 38);

  const bw = Math.min(880, W * 0.86), bx = W / 2 - bw / 2;
  let by = H * 0.30;
  MISSIONS.forEach((m, i) => {
    const bh = 94;
    panelBox(bx, by, bw, bh);
    if (i === game.selected) {
      ctx.strokeStyle = '#ffc440'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 16); ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === game.selected ? '#ffd24d' : '#eaf3ff';
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${m.name}`, bx + 28, by + 38);
    ctx.fillStyle = '#c4daf2';
    ctx.font = '500 16.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    wrapText(ctx, m.brief, bx + bw / 2, by + 64, bw - 90, 20);
    by += bh + 16;
  });

  panelBox(bx, by + 4, bw, 104);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe2a0';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press 1 / 2 / 3 to choose a job, then ENTER to fly', W / 2, by + 40);
  ctx.fillStyle = '#c4daf2';
  ctx.font = '500 16.5px system-ui, sans-serif';
  ctx.fillText('W/S throttle · ↑/↓ stick (pull back to climb) · A/D bank · mouse-hold steers', W / 2, by + 68);
  ctx.fillText('Space drop crate · F flaps · G skis · C camera · P pause · R restart', W / 2, by + 92);
}

function drawDone() {
  const m = game.mission;
  if (!m) return;
  const bw = Math.min(720, W * 0.84), bx = W / 2 - bw / 2, by = H * 0.24;
  panelBox(bx, by, bw, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = m.failed ? '#ff9a8a' : '#a8e6c8';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(m.failed ? 'JOB UNFINISHED' : 'JOB DONE', W / 2, by + 74);
  ctx.fillStyle = '#eaf3ff';
  ctx.font = '600 21px system-ui, sans-serif';
  if (m.failed) wrapText(ctx, m.failReason, W / 2, by + 118, bw - 90, 27);
  else {
    ctx.fillText(`${m.def.name} complete — the stations sleep warm tonight.`, W / 2, by + 118);
    ctx.fillStyle = '#c4daf2'; ctx.font = '500 17px system-ui, sans-serif';
    ctx.fillText(m.breakdown || '', W / 2, by + 148);
  }
  ctx.fillStyle = '#ffd24d';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText(String(m.score).padStart(5, '0'), W / 2, by + 226);
  ctx.fillStyle = '#c4daf2'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', W / 2, by + 252);
  const secs = Math.floor(game.elapsed);
  ctx.font = '600 17px system-ui, sans-serif'; ctx.fillStyle = '#eaf3ff';
  ctx.fillText(`Time ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} · Hull ${Math.round(game.plane.hull)}% · Fuel ${Math.round(game.plane.fuel)}%`, W / 2, by + 284);
  ctx.fillStyle = '#ffe2a0'; ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('ENTER fly it again · ESC back to the jobs board', W / 2, by + 314);
}

function drawPaused() {
  ctx.fillStyle = 'rgba(3,8,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H * 0.42);
  ctx.fillStyle = '#c4daf2'; ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('P resume · R restart job · ESC jobs board', W / 2, H * 0.42 + 42);
  ctx.font = '500 16.5px system-ui, sans-serif';
  ctx.fillText('W/S throttle · ↑/↓ stick · A/D bank · Space drop · F flaps · G skis · C camera', W / 2, H * 0.42 + 76);
}

// ---------- Composed scenes for screenshots (?shot=...) ----------
function posePlane({ x, z, alt, heading, bank, speed, throttle, pitch = 0.05, flaps = false }) {
  const p = game.plane;
  Object.assign(p, {
    x, z, alt, heading, bank, speed, throttle, pitch,
    vs: 2.4, fuel: 78, hull: 96, onGround: false, stalled: false,
    flaps, skis: true, propAngle: 1.1,
  });
}

function setupShot(name) {
  game.t = 14.6;
  game.elapsed = 214;
  if (name === 'cover' || name === 'title') {
    game.mission = startMission(0);
    game.mission.score = 1250;
    game.mission.bannerUntil = 0;
    posePlane({ x: -540, z: -1220, alt: 196, heading: 0.25, bank: 0.38, speed: 58, throttle: 0.74 });
    const p = game.plane;
    game.shotRing = {
      x: p.x + Math.sin(p.heading) * 500 + Math.cos(p.heading) * 85,
      z: p.z + Math.cos(p.heading) * 500 - Math.sin(p.heading) * 85,
      alt: 208, r: 48, face: p.heading,
    };
    game.state = name === 'title' ? 'title' : 'playing';
  } else if (name === 'rings') {
    game.mission = startMission(0);
    game.mission.objectives[0].done = true;
    game.mission.current = 1;
    game.mission.score = 1750;
    game.mission.bannerUntil = 0;
    game.elapsed = 326;
    posePlane({ x: 415, z: 735, alt: 208, heading: 0.42, bank: -0.40, speed: 56, throttle: 0.7, pitch: 0.02 });
    game.state = 'playing';
  } else if (name === 'landing') {
    game.mission = startMission(2);
    game.mission.objectives[0].done = true;
    game.mission.objectives[1].done = true;
    game.mission.current = 2;
    game.mission.score = 1000;
    game.mission.bannerUntil = 0;
    game.elapsed = 402;
    const dir = { x: Math.sin(GLACIER_STRIP.heading), z: Math.cos(GLACIER_STRIP.heading) };
    posePlane({
      x: GLACIER_STRIP.x - dir.x * 1300, z: GLACIER_STRIP.z - dir.z * 1300,
      alt: GLACIER_STRIP.elev + 104, heading: GLACIER_STRIP.heading,
      bank: 0.16, speed: 38, throttle: 0.36, pitch: -0.03, flaps: true,
    });
    game.plane.vs = -2.6;
    game.state = 'playing';
  }
}

function setupTitleScene() {
  // The jobs board floats over a live-feeling approach to base.
  game.mission = startMission(game.selected);
  game.mission.bannerUntil = 0;
  posePlane({ x: -150, z: -1080, alt: 178, heading: 0.10, bank: 0.34, speed: 58, throttle: 0.74 });
  const p = game.plane;
  game.shotRing = {
    x: p.x + Math.sin(p.heading) * 560, z: p.z + Math.cos(p.heading) * 560,
    alt: 192, r: 48, face: p.heading,
  };
}

if (shot) setupShot(shot);
else setupTitleScene();

// Menu keys are handled outside the flight update.
function menuKeys() {
  if (game.state === 'title') {
    if (input.consume('Digit1')) game.selected = 0;
    if (input.consume('Digit2')) game.selected = 1;
    if (input.consume('Digit3')) game.selected = 2;
    if (input.consume('Enter')) { audio.unlock(); beginMission(game.selected); }
  } else if (game.state === 'done') {
    if (input.consume('Enter') || input.consume('KeyR')) beginMission(game.selected);
    if (input.consume('Escape')) { game.state = 'title'; setupTitleScene(); }
  } else if (game.state === 'paused') {
    if (input.consume('KeyP')) game.state = 'playing';
    if (input.consume('KeyR')) beginMission(game.selected);
    if (input.consume('Escape')) { game.state = 'title'; setupTitleScene(); }
  }
}
addEventListener('pointerdown', () => audio.unlock(), { once: true });
addEventListener('keydown', () => audio.unlock(), { once: true });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) {
    menuKeys();
    if (game.state === 'title') game.t += dt;          // aurora keeps dancing
    else update(dt);
  }
  drawScene(ctx, W, H, game);
  if (game.state === 'playing' || game.state === 'paused' || game.state === 'done') {
    drawHUD(ctx, W, H, game);
  }
  if (game.state === 'title') drawTitle();
  if (game.state === 'done') drawDone();
  if (game.state === 'paused') drawPaused();
}
requestAnimationFrame(frame);

// Hooks for headless play-testing and curious pilots in the console.
window.__game = {
  game, beginMission, dropCrate,
  step(dt, ctrl = { pitchIn: 0, bankIn: 0, throttleDelta: 0 }) {
    const event = stepPlane(game.plane, ctrl, dt, game.wind);
    handlePlaneEvent(event);
    stepCrates(dt);
    checkObjectives(event);
    game.t += dt; game.elapsed += dt;
    return event;
  },
};
document.title = 'Northlight Rescue — arctic aurora flight';
