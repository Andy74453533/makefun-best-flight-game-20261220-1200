// Cinderhawk — Fireline Skimmer: shared constants for the valley and the aircraft.
export const WORLD = {
  // Reservoir (scoop + water landing) centred south-west of the valley.
  lake: { x: -1400, y: -1500, rx: 950, ry: 620 },
  // Village the fires are marching toward, on the east bench.
  village: { x: 1500, y: 500 },
  // Dirt strip north of the village: the final landing target.
  strip: { x: 1500, y: 1650, heading: 0, length: 900, width: 90 },
  // Stranded trail crew awaiting a supply flare, in the north-west canyon.
  crew: { x: -1700, y: 1700 },
  bounds: 3400, // soft turn-back radius from origin, metres
};
export const PLANE = {
  stallSpeed: 34,      // m/s
  maxSpeed: 92,
  cruiseThrottle: 0.62,
  turnRate: 0.55,      // rad/s at full bank
  climbRate: 26,       // m/s at full pitch input
  tankCapacity: 100,   // percent units
  scoopRate: 26,       // tank % per second while skimming
  dropRate: 55,        // tank % per second while dropping
  fuelBurn: 0.55,      // % per second at full throttle
};
export const COLORS = {
  ink: '#fff7ea', dim: 'rgba(255,247,234,.72)', amber: '#ffb454',
  cyan: '#7fe3ff', red: '#ff5a3c', green: '#8fe388', panel: 'rgba(18,14,12,.62)',
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
