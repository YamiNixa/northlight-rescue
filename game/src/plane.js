// Northlight Rescue — the ski plane and how it flies.
// A forgiving arcade model with real consequences: energy trades between
// speed and height, bank makes the turn, slow flight stalls, and the
// ground grades every arrival.

import { surfaceAt } from './world.js';

export function createPlane() {
  return {
    x: 0, z: -300, alt: 4.6,          // parked on Kittiwake Base, facing north
    heading: 0, speed: 0, vs: 0,       // m/s, m/s vertical
    bank: 0, pitch: 0,                // radians, visual + turn input
    throttle: 0, flaps: false, skis: true,
    fuel: 100, hull: 100,
    onGround: true, stalled: false, propAngle: 0,
    lastTouchdown: null,               // {grade, vs, surface}
  };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ctrl: {pitchIn, bankIn, throttleDelta} each roughly -1..1
// wind: {x, z, gust} metres/second of moving air
// Returns an event string when something notable happens this step.
export function stepPlane(p, ctrl, dt, wind) {
  let event = null;
  p.propAngle += dt * (4 + p.throttle * 46);
  p.throttle = clamp(p.throttle + ctrl.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);
  p.fuel = Math.max(0, p.fuel - dt * (0.02 + p.throttle * 0.115));

  const dragExtra = (p.flaps ? 7 : 0) + (p.skis ? 0 : 0) + (p.onGround ? 6 : 0);
  const cruise = 16 + p.throttle * 60 - dragExtra;      // target airspeed
  p.speed += (cruise - p.speed) * Math.min(1, dt * (p.onGround ? 0.5 : 0.32));

  // Bank rolls toward the stick, springs back toward level when released.
  const bankTarget = ctrl.bankIn * 0.95;
  p.bank += (bankTarget - p.bank) * Math.min(1, dt * 3.2);
  if (!p.onGround && p.speed > 8) {
    p.heading += Math.tan(p.bank) * 14.5 / Math.max(24, p.speed) * dt;
  } else if (p.onGround && p.speed > 4) {
    p.heading += ctrl.bankIn * 0.22 * dt;               // taxi steering
  }

  const stallSpeed = p.flaps ? 21 : 27;
  p.stalled = !p.onGround && p.speed < stallSpeed;

  if (p.onGround) {
    p.pitch += ((ctrl.pitchIn > 0.25 && p.speed > 29 ? 0.22 : 0) - p.pitch) * Math.min(1, dt * 3);
    p.vs = 0;
    const ground = surfaceAt(p.x, p.z);
    p.alt = ground.h + 1.6;
    if (ctrl.pitchIn > 0.25 && p.speed > 30) {
      p.onGround = false;
      p.vs = 3.2;
      p.alt += 1.4;                     // clear of the snow, unambiguously flying
      event = 'liftoff';
    }
  } else {
    // Pitch stick asks for a climb rate; the wing can only give what
    // airspeed allows, and climbing bleeds speed (and diving gains it).
    const authority = clamp((p.speed - 14) / 34, 0, 1);
    let wantVs = ctrl.pitchIn * 13 * authority;
    if (p.stalled) wantVs = Math.min(wantVs, -7.5);      // nose drops away
    p.vs += (wantVs - p.vs) * Math.min(1, dt * 1.7);
    p.speed = clamp(p.speed - p.vs * dt * 0.55, 6, 92);  // energy trade
    p.pitch += (clamp(p.vs / Math.max(20, p.speed), -0.5, 0.45) - p.pitch) * Math.min(1, dt * 2.6);
    p.alt += p.vs * dt;
    if (p.alt > 950) { p.alt = 950; p.vs = Math.min(p.vs, 0); }
  }

  // Move through the air, plus whatever the wind is doing.
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  const gust = wind.gust * 0.45 * Math.sin(performance.now() * 0.0011 + p.x * 0.002);
  p.x += (fx * p.speed + wind.x + gust) * dt;
  p.z += (fz * p.speed + wind.z) * dt;
  p.x = clamp(p.x, -5200, 5200);
  p.z = clamp(p.z, -4200, 7200);

  // Ground contact: grade it, roll on it, or bend the aeroplane on it.
  if (!p.onGround && p.vs <= 1) {
    const ground = surfaceAt(p.x, p.z);
    if (p.alt <= ground.h + 1.6) {
      const gentle = p.vs > -3.4 && p.speed < 46 && Math.abs(p.bank) < 0.35;
      const firm = p.vs > -6.5 && p.speed < 58;
      const prepared = ground.type === 'runway' || ground.type === 'glacier';
      p.lastTouchdown = {
        vs: p.vs, speed: p.speed, surface: ground.type,
        grade: gentle && prepared ? 'Silk — the skis barely whispered'
          : gentle ? 'Soft snow landing'
          : firm && prepared ? 'Firm arrival, everything still attached'
          : firm ? 'Rough — snow spray everywhere'
          : 'Heavy impact!',
      };
      if (ground.type === 'water') {
        p.hull = Math.max(0, p.hull - 55);
        event = 'splash';
      } else if (!firm) {
        p.hull = Math.max(0, p.hull - (prepared ? 34 : 48));
        event = 'crash';
      } else {
        if (!gentle) p.hull = Math.max(0, p.hull - 9);
        if (!p.skis && prepared) { p.hull = Math.max(0, p.hull - 14); p.lastTouchdown.grade = 'Belly scrape — skis were up!'; }
        event = 'touchdown';
      }
      p.onGround = true;
      p.alt = ground.h + 1.6;
      p.vs = 0;
      p.bank *= 0.3;
      if (event === 'crash' || event === 'splash') p.speed *= 0.25;
    }
  }
  return event;
}

export function headingDeg(p) {
  return ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
}
