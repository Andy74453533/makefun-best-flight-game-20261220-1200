// Mission chain: scoop → douse the west front → scoop → douse the east
// front before it reaches the village → flare for the stranded crew → land.
import { WORLD, clamp } from './config.js';

export function newFires() {
  return [
    { id: 'west', name: 'West front', x: -650, y: 350, radius: 190, intensity: 72, out: false },
    { id: 'east', name: 'East front', x: 880, y: 180, radius: 210, intensity: 84, out: false },
  ];
}

export const PHASES = [
  { id: 'scoop1', title: 'SCOOP WATER', detail: 'Skim the reservoir low & hold SPACE / mouse to fill the tank' },
  { id: 'drop1', title: 'DOUSE THE WEST FRONT', detail: 'Fly over the flames and hold SPACE to drop your load' },
  { id: 'scoop2', title: 'SCOOP AGAIN', detail: 'Back to the reservoir — the east front is marching on the village' },
  { id: 'drop2', title: 'DOUSE THE EAST FRONT', detail: 'Save the village: drop on the east flames' },
  { id: 'flare', title: 'RESCUE FLARE', detail: 'Press F over the stranded crew beacon in the NW canyon' },
  { id: 'land', title: 'LAND & REPORT', detail: 'Touch down gently on the dirt strip (or the reservoir)' },
];

export function objectiveFor(phaseIndex, fires) {
  switch (PHASES[phaseIndex]?.id) {
    case 'scoop1': case 'scoop2': return { x: WORLD.lake.x, y: WORLD.lake.y, label: 'RESERVOIR', color: '#7fe3ff' };
    case 'drop1': return { x: fires[0].x, y: fires[0].y, label: 'WEST FRONT', color: '#ff8a3c' };
    case 'drop2': return { x: fires[1].x, y: fires[1].y, label: 'EAST FRONT', color: '#ff5a3c' };
    case 'flare': return { x: WORLD.crew.x, y: WORLD.crew.y, label: 'CREW BEACON', color: '#ffe27a' };
    case 'land': return { x: WORLD.strip.x, y: WORLD.strip.y, label: 'DIRT STRIP', color: '#8fe388' };
    default: return null;
  }
}

// Fires grow and creep toward the village; water dropped overhead knocks
// intensity down. Returns events for score/messages.
export function stepFires(fires, plane, dt, village) {
  const events = [];
  for (const f of fires) {
    if (f.out) continue;
    f.intensity = clamp(f.intensity + dt * 0.55, 0, 130);
    f.radius = 150 + f.intensity * 1.1;
    if (f.id === 'east') { // marches on the village
      const dx = village.x - f.x, dy = village.y - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const creep = dt * 2.6 * (f.intensity / 100);
      f.x += (dx / d) * creep; f.y += (dy / d) * creep;
      if (d < 330) events.push('village-threatened');
    }
    if (plane.dropping) {
      const d = Math.hypot(plane.x - f.x, plane.y - f.y);
      const reach = f.radius + 130;
      if (d < reach && plane.alt < 720) {
        const hit = (1 - d / reach) * 46 * dt;
        f.intensity = clamp(f.intensity - hit, 0, 130);
        events.push({ type: 'water-hit', fire: f, amount: hit });
        if (f.intensity <= 4) { f.out = true; f.intensity = 0; events.push({ type: 'fire-out', fire: f }); }
      }
    }
  }
  return events;
}
