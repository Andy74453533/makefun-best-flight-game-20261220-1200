// The valley: a pine canyon running north, a reservoir in the south-west,
// benches rising east and west, a village bench and a dirt strip.
import { WORLD, clamp } from './config.js';
import { fbm, mulberry32 } from './random.js';

export function lakeFactor(x, y) {
  const dx = (x - WORLD.lake.x) / WORLD.lake.rx;
  const dy = (y - WORLD.lake.y) / WORLD.lake.ry;
  return dx * dx + dy * dy; // < 1 inside the reservoir
}
export function isWater(x, y) { return lakeFactor(x, y) < 0.92; }

export function terrainHeight(x, y) {
  // Canyon walls rise away from the central north-south valley floor.
  const wall = Math.pow(clamp((Math.abs(x) - 700) / 2200, 0, 1), 1.6) * 520;
  const hills = fbm(x / 900 + 3, y / 900) * 190;
  const detail = fbm(x / 260, y / 260 + 5) * 42;
  let h = 18 + wall + hills + detail;
  // Flatten the village bench and the dirt strip so they read as settled ground.
  const dv = Math.hypot(x - WORLD.village.x, y - WORLD.village.y);
  h = h * clamp(dv / 620, 0, 1) + 128 * (1 - clamp(dv / 620, 0, 1));
  const ds = Math.hypot(x - WORLD.strip.x, y - WORLD.strip.y);
  h = h * clamp(ds / 560, 0, 1) + 132 * (1 - clamp(ds / 560, 0, 1));
  // Carve the reservoir bowl down to water level (0).
  const lf = lakeFactor(x, y);
  if (lf < 1.35) {
    const t = clamp((lf - 0.82) / 0.53, 0, 1);
    h = -6 * (1 - t) + h * t * t;
  }
  return h;
}

// Colour of a ground patch at golden hour: pine green, dry grass, rock, sand shore.
export function groundColor(x, y, h, shade) {
  if (isWater(x, y)) return null; // water drawn separately with sparkle
  const n = fbm(x / 420 + 11, y / 420);
  let r, g, b;
  if (h < 14) { r = 196; g = 164; b = 112; }                    // sandy shore
  else if (h > 430) { r = 148; g = 128; b = 116; }              // bare rock
  else if (n > 0.58) { r = 62; g = 96; b = 52; }                 // dense pine
  else if (n > 0.42) { r = 96; g = 118; b = 58; }                // mixed forest
  else { r = 158; g = 138; b = 74; }                             // dry grass
  const warm = 1 + shade * 0.16;
  return `rgb(${Math.round(r * warm)},${Math.round(g * (1 + shade * 0.05))},${Math.round(b * (1 - shade * 0.1))})`;
}

// Scattered pines, houses and rocks — fixed at load from a seed.
export function buildScatter(seed = 7) {
  const rnd = mulberry32(seed);
  const trees = [], houses = [], rocks = [];
  for (let i = 0; i < 2600 && trees.length < 900; i++) {
    const x = (rnd() * 2 - 1) * 3200, y = (rnd() * 2 - 1) * 3200;
    const h = terrainHeight(x, y);
    if (h < 16 || h > 460 || isWater(x, y)) continue;
    if (Math.hypot(x - WORLD.village.x, y - WORLD.village.y) < 300) continue;
    if (Math.hypot(x - WORLD.strip.x, y - WORLD.strip.y) < 340) continue;
    trees.push({ x, y, h, s: 0.7 + rnd() * 0.9 });
  }
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = 40 + rnd() * 230;
    const x = WORLD.village.x + Math.cos(a) * d, y = WORLD.village.y + Math.sin(a) * d * 0.8;
    houses.push({ x, y, h: terrainHeight(x, y), s: 0.8 + rnd() * 0.7, tone: rnd() });
  }
  for (let i = 0; i < 140; i++) {
    const x = (rnd() * 2 - 1) * 3200, y = (rnd() * 2 - 1) * 3200;
    const h = terrainHeight(x, y);
    if (h < 20 || isWater(x, y)) continue;
    rocks.push({ x, y, h, s: 0.5 + rnd() * 1.4 });
  }
  return { trees, houses, rocks };
}
