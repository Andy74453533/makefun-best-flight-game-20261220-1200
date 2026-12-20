// Flight model for the Cinderhawk amphibious water-bomber: throttle, pitch,
// banked turns, stall, wind gusts, fuel burn, hull damage, scoop & drop.
import { PLANE, WORLD, clamp, lerp, wrapAngle } from './config.js';
import { terrainHeight, isWater } from './terrain.js';

export function newPlane() {
  return {
    x: -300, y: -2600, alt: 420, heading: 0.25, speed: 58,
    throttle: PLANE.cruiseThrottle, pitch: 0, bank: 0, vy: 0,
    fuel: 100, hull: 100, tank: 0, scooping: false, dropping: false,
    stalled: false, grounded: false, splash: 0,
  };
}

// Wind: a slow veering breeze plus gust pulses the pilot feels as drift.
export function windAt(time) {
  const dir = 2.4 + Math.sin(time / 47) * 0.5;
  const gust = Math.max(0, Math.sin(time / 6.3) + Math.sin(time / 2.7) * 0.6 - 0.9) * 7;
  return { x: Math.cos(dir) * (4 + gust), y: Math.sin(dir) * (4 + gust), gust };
}

export function stepPlane(p, axes, dt, time, events) {
  p.throttle = clamp(p.throttle + axes.throttle * dt * 0.55, 0, 1);
  p.bank = lerp(p.bank, axes.bank, 1 - Math.exp(-dt * 3.2));
  p.pitch = lerp(p.pitch, axes.pitch, 1 - Math.exp(-dt * 2.6));

  // Speed chases a throttle/pitch equilibrium; climbing bleeds speed.
  const target = 16 + p.throttle * (PLANE.maxSpeed - 16) - p.pitch * 17;
  p.speed = lerp(p.speed, target, 1 - Math.exp(-dt * 0.55));
  p.stalled = p.speed < PLANE.stallSpeed && !p.grounded;

  // Banked turn; a stall makes the nose drop and controls mushy.
  const authority = p.stalled ? 0.35 : 1;
  p.heading = wrapAngle(p.heading + p.bank * PLANE.turnRate * authority * dt
    * clamp(p.speed / 55, 0.4, 1.25));

  let climb = p.pitch * PLANE.climbRate * clamp(p.speed / 50, 0.25, 1.15);
  if (p.stalled) climb = -17;
  // Scooping drag: skimming the reservoir pulls the nose level and slows you.
  const overWater = isWater(p.x, p.y);
  const agl = p.alt - terrainHeight(p.x, p.y);
  p.scooping = axes.action && overWater && agl < 26 && p.speed > 36 && p.tank < 100;
  p.dropping = axes.action && !p.scooping && p.tank > 0 && !p.grounded;
  if (p.scooping) {
    p.tank = clamp(p.tank + PLANE.scoopRate * dt, 0, 100);
    p.speed = Math.max(38, p.speed - 9 * dt);
    climb = lerp(climb, (14 - agl) * 0.8, 0.6); // settle onto the step
    p.splash = 1;
    if (p.tank >= 100) events.push('tank-full');
  }
  if (p.dropping) p.tank = clamp(p.tank - PLANE.dropRate * dt, 0, 100);

  p.vy = lerp(p.vy, climb, 1 - Math.exp(-dt * 2.2));
  p.alt += p.vy * dt;

  const wind = windAt(time);
  p.x += (Math.sin(p.heading) * p.speed + wind.x) * dt;
  p.y += (Math.cos(p.heading) * p.speed + wind.y) * dt;
  p.fuel = clamp(p.fuel - PLANE.fuelBurn * (0.25 + p.throttle) * dt, 0, 100);
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.2);
  p.splash = Math.max(0, p.splash - dt * 2);

  // Soft boundary: a firm "turn back" push instead of an invisible wall.
  const r = Math.hypot(p.x, p.y);
  if (r > WORLD.bounds) {
    const toCentre = Math.atan2(-p.x, -p.y);
    p.heading = wrapAngle(p.heading + wrapAngle(toCentre - p.heading) * dt * 0.8);
    events.push('boundary');
  }
  return { agl, overWater, wind };
}

// Ground contact: gentle + slow + flat = touchdown; anything else hurts.
export function groundContact(p) {
  const ground = terrainHeight(p.x, p.y);
  const agl = p.alt - ground;
  if (agl > 6) { p.grounded = false; return null; }
  const gentle = p.vy > -7 && Math.abs(p.bank) < 0.45;
  const slow = p.speed < 52;
  const onWater = isWater(p.x, p.y);
  const nearStrip = Math.hypot(p.x - WORLD.strip.x, p.y - WORLD.strip.y) < 520;
  if (gentle && (onWater || nearStrip || p.speed < 40)) {
    p.alt = ground + 5; p.vy = 0; p.grounded = true;
    p.speed = Math.max(0, p.speed - 14 * (1 / 60));
    return slow ? 'touchdown' : 'fast-touchdown';
  }
  if (!p.grounded) {
    const severity = clamp((-p.vy - 4) * 3 + Math.max(0, p.speed - 55), 4, 60);
    p.hull = clamp(p.hull - severity, 0, 100);
    p.alt = ground + 26; p.vy = Math.abs(p.vy) * 0.35; p.speed *= 0.72;
    return 'impact';
  }
  return null;
}
