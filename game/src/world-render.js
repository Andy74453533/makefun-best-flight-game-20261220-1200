// Chase-view renderer: perspective projection of a sampled terrain mesh,
// reservoir, pines, village, dirt strip, fire fronts with smoke columns,
// water-drop curtain, rescue beacon and the objective marker. Canvas 2D.
import { WORLD, clamp } from './config.js';
import { terrainHeight, groundColor, isWater } from './terrain.js';
import { mulberry32 } from './random.js';

export class Camera {
  constructor(w, h) { this.resize(w, h); }
  resize(w, h) { this.w = w; this.h = h; this.cx = w / 2; this.f = h * 0.95; }
  // Place camera behind/above the plane, looking along its heading.
  frame(plane) {
    const back = 95, up = 34;
    this.x = plane.x - Math.sin(plane.heading) * back;
    this.y = plane.y - Math.cos(plane.heading) * back;
    this.alt = Math.max(plane.alt + up, terrainHeight(this.x, this.y) + 26);
    this.heading = plane.heading;
    this.horizon = this.h * (0.44 + plane.pitch * 0.10);
    this.fx = Math.sin(this.heading); this.fy = Math.cos(this.heading);
    this.rx = Math.cos(this.heading); this.ry = -Math.sin(this.heading);
  }
  project(x, y, z) {
    const dx = x - this.x, dy = y - this.y;
    const depth = dx * this.fx + dy * this.fy;
    if (depth < 8) return null;
    const lat = dx * this.rx + dy * this.ry;
    return {
      x: this.cx + (lat / depth) * this.f,
      y: this.horizon - ((z - this.alt) / depth) * this.f,
      depth, scale: this.f / depth,
    };
  }
}

export function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.horizon + cam.h * 0.22);
  g.addColorStop(0, '#2c3e63'); g.addColorStop(0.45, '#7a5a72');
  g.addColorStop(0.78, '#e08a52'); g.addColorStop(1, '#f7b267');
  ctx.fillStyle = g; ctx.fillRect(0, 0, cam.w, cam.h);
  // Low sun, fixed in the west so turning swings it across the sky.
  const sunBearing = -1.25;
  let rel = sunBearing - cam.heading;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  if (Math.abs(rel) < 1.2) {
    const sx = cam.cx + Math.tan(rel) * cam.f, sy = cam.horizon - cam.h * 0.10;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, cam.h * 0.42);
    glow.addColorStop(0, 'rgba(255,214,150,.95)');
    glow.addColorStop(0.18, 'rgba(255,170,90,.45)');
    glow.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, cam.w, cam.h * 0.75);
    ctx.fillStyle = '#ffe9bf';
    ctx.beginPath(); ctx.arc(sx, sy, cam.h * 0.035, 0, 7); ctx.fill();
  }
  // Drifting smoke haze bands.
  ctx.fillStyle = 'rgba(70,52,58,.20)';
  for (let i = 0; i < 4; i++) {
    const y = cam.horizon - cam.h * (0.06 + i * 0.07) + Math.sin(time / 9 + i * 2) * 4;
    ctx.beginPath(); ctx.ellipse(cam.w * (0.3 + i * 0.16), y, cam.w * 0.42, cam.h * 0.022, 0, 0, 7); ctx.fill();
  }
}

// Terrain mesh sampled in camera space: rows of increasing depth.
export function drawTerrain(ctx, cam, time) {
  const rows = [];
  let depth = 30;
  while (depth < 4600) { rows.push(depth); depth *= 1.16; depth += 14; }
  const cols = 26;
  const pt = (d, c) => {
    const lat = (c / cols - 0.5) * d * 2.5;
    const x = cam.x + cam.fx * d + cam.rx * lat;
    const y = cam.y + cam.fy * d + cam.ry * lat;
    return { x, y, h: terrainHeight(x, y), lat, d };
  };
  let prev = null;
  for (let ri = rows.length - 1; ri >= 0; ri--) {
    const d = rows[ri];
    const row = [];
    for (let c = 0; c <= cols; c++) row.push(pt(d, c));
    if (prev) {
      for (let c = 0; c < cols; c++) {
        const a = row[c], b = row[c + 1], e = prev[c + 1], f2 = prev[c];
        const pa = cam.project(a.x, a.y, a.h), pb = cam.project(b.x, b.y, b.h);
        const pe = cam.project(e.x, e.y, e.h), pf = cam.project(f2.x, f2.y, f2.h);
        if (!pa || !pb || !pe || !pf) continue;
        const mx = (a.x + e.x) / 2, my = (a.y + e.y) / 2, mh = (a.h + e.h) / 2;
        const slopeShade = clamp((e.h - a.h) / 90, -1, 1);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pe.x, pe.y); ctx.lineTo(pf.x, pf.y);
        ctx.closePath();
        if (isWater(mx, my)) {
          const sparkle = 0.5 + 0.5 * Math.sin(time * 2.2 + mx / 90 + my / 70);
          ctx.fillStyle = `rgb(${Math.round(38 + sparkle * 46)},${Math.round(96 + sparkle * 40)},${Math.round(128 + sparkle * 34)})`;
        } else {
          ctx.fillStyle = groundColor(mx, my, mh, slopeShade) || '#567';
        }
        ctx.fill();
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.4; ctx.stroke(); // close AA seams
        // Golden-hour distance haze.
        const haze = clamp((d - 900) / 3600, 0, 0.62);
        if (haze > 0.02) { ctx.fillStyle = `rgba(226,150,96,${haze})`; ctx.fill(); }
      }
    }
    prev = row;
  }
}

function billboard(ctx, cam, x, y, z, draw) {
  const p = cam.project(x, y, z);
  if (!p || p.x < -160 || p.x > cam.w + 160 || p.y < -220 || p.y > cam.h + 160) return null;
  draw(p);
  return p;
}

export function drawScatter(ctx, cam, scatter) {
  const items = [];
  for (const t of scatter.trees) items.push({ ...t, kind: 'tree' });
  for (const hse of scatter.houses) items.push({ ...hse, kind: 'house' });
  for (const r of scatter.rocks) items.push({ ...r, kind: 'rock' });
  items.sort((a, b) => ((b.x - cam.x) ** 2 + (b.y - cam.y) ** 2) - ((a.x - cam.x) ** 2 + (a.y - cam.y) ** 2));
  for (const it of items) {
    const d = Math.hypot(it.x - cam.x, it.y - cam.y);
    if (d > 2900) continue;
    billboard(ctx, cam, it.x, it.y, it.h, (p) => {
      const s = p.scale * it.s;
      if (it.kind === 'tree') {
        const th = 26 * s;
        if (th < 2.5) return;
        ctx.fillStyle = 'rgba(38,64,40,.92)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - th); ctx.lineTo(p.x - th * 0.30, p.y); ctx.lineTo(p.x + th * 0.30, p.y);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(58,92,52,.9)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - th * 1.12); ctx.lineTo(p.x - th * 0.20, p.y - th * 0.34);
        ctx.lineTo(p.x + th * 0.20, p.y - th * 0.34); ctx.closePath(); ctx.fill();
      } else if (it.kind === 'house') {
        const w = 30 * s, hh = 15 * s;
        if (w < 3) return;
        ctx.fillStyle = it.tone > 0.5 ? '#e8dcc4' : '#d9c2a0';
        ctx.fillRect(p.x - w / 2, p.y - hh, w, hh);
        ctx.fillStyle = '#8a4a34';
        ctx.beginPath();
        ctx.moveTo(p.x - w * 0.62, p.y - hh); ctx.lineTo(p.x, p.y - hh * 1.75);
        ctx.lineTo(p.x + w * 0.62, p.y - hh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,196,96,.95)'; // lit windows at dusk
        ctx.fillRect(p.x - w * 0.28, p.y - hh * 0.62, Math.max(1.4, w * 0.13), Math.max(1.4, hh * 0.3));
        ctx.fillRect(p.x + w * 0.16, p.y - hh * 0.62, Math.max(1.4, w * 0.13), Math.max(1.4, hh * 0.3));
      } else {
        const w = 13 * s;
        if (w < 2) return;
        ctx.fillStyle = 'rgba(128,112,100,.9)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y - w * 0.3, w * 0.6, w * 0.38, 0, 0, 7); ctx.fill();
      }
    });
  }
}

// Dirt strip with threshold markers and edge lights; the landing target.
export function drawStrip(ctx, cam, time) {
  const { x, y, length, width } = WORLD.strip;
  const corners = [[-width / 2, -length / 2], [width / 2, -length / 2], [width / 2, length / 2], [-width / 2, length / 2]]
    .map(([lx, ly]) => cam.project(x + lx, y + ly, terrainHeight(x + lx, y + ly) + 2));
  if (corners.some((c) => !c)) return;
  ctx.beginPath();
  corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
  ctx.closePath();
  ctx.fillStyle = '#a98a5f'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,.85)'; ctx.lineWidth = 2; ctx.stroke();
  // Centreline dashes + pulsing edge lights.
  for (let i = -4; i <= 4; i++) {
    const p = cam.project(x, y + i * 95, terrainHeight(x, y + i * 95) + 3);
    if (!p) continue;
    ctx.fillStyle = 'rgba(255,248,225,.9)';
    const s = Math.max(1.5, p.scale * 7);
    ctx.fillRect(p.x - s / 2, p.y - s / 4, s, s / 2);
  }
  const pulse = 0.55 + 0.45 * Math.sin(time * 4);
  for (let i = -4; i <= 4; i++) {
    for (const side of [-1, 1]) {
      const p = cam.project(x + side * width / 2, y + i * 105, terrainHeight(x, y + i * 105) + 6);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,190,80,${pulse})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 4), 0, 7); ctx.fill();
    }
  }
}

// Fire fronts: flame tongues, ember glow, leaning smoke columns.
export function drawFires(ctx, cam, fires, time) {
  const rnd = mulberry32(99);
  for (const f of fires) {
    if (f.out) {
      // Scorched patch + thin steam where the front died.
      billboard(ctx, cam, f.x, f.y, terrainHeight(f.x, f.y), (p) => {
        const r = f.radius * p.scale;
        ctx.fillStyle = 'rgba(40,34,30,.55)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, 7); ctx.fill();
      });
      continue;
    }
    const baseH = terrainHeight(f.x, f.y);
    // Smoke column first (behind flames), leaning with the wind.
    for (let i = 9; i >= 0; i--) {
      const t = i / 9;
      const sx = f.x + t * 260 + Math.sin(time * 0.7 + i) * 26;
      const sy = f.y + t * 150;
      billboard(ctx, cam, sx, sy, baseH + 90 + t * 560, (p) => {
        const r = (46 + t * 150) * p.scale * (0.8 + f.intensity / 160);
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r);
        g.addColorStop(0, `rgba(52,44,46,${0.34 - t * 0.16})`);
        g.addColorStop(1, 'rgba(52,44,46,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      });
    }
    // Flame tongues scattered over the front disc.
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * f.radius;
      const fx = f.x + Math.cos(a) * d, fy = f.y + Math.sin(a) * d;
      const fh = terrainHeight(fx, fy);
      const flick = 0.72 + 0.28 * Math.sin(time * 11 + i * 1.7);
      billboard(ctx, cam, fx, fy, fh, (p) => {
        const hgt = (34 + f.intensity * 0.55) * p.scale * flick;
        const wdt = hgt * 0.42;
        if (hgt < 3) return;
        const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y - hgt);
        g.addColorStop(0, 'rgba(255,84,32,.92)');
        g.addColorStop(0.55, 'rgba(255,150,44,.88)');
        g.addColorStop(1, 'rgba(255,220,110,.15)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(p.x - wdt / 2, p.y);
        ctx.quadraticCurveTo(p.x - wdt * 0.18, p.y - hgt * 0.62, p.x + Math.sin(time * 7 + i) * wdt * 0.16, p.y - hgt);
        ctx.quadraticCurveTo(p.x + wdt * 0.22, p.y - hgt * 0.6, p.x + wdt / 2, p.y);
        ctx.closePath(); ctx.fill();
      });
    }
    // Ground glow.
    billboard(ctx, cam, f.x, f.y, baseH + 4, (p) => {
      const r = f.radius * 1.15 * p.scale;
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r);
      g.addColorStop(0, 'rgba(255,110,40,.34)'); g.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, 7); ctx.fill();
    });
  }
}

// Reservoir scoop lane markers + crew beacon + objective diamond.
export function drawMarkers(ctx, cam, objective, plane, time, flareDropped) {
  // Buoy line across the reservoir showing the scoop lane.
  for (let i = -3; i <= 3; i++) {
    const x = WORLD.lake.x + i * 190, y = WORLD.lake.y;
    billboard(ctx, cam, x, y, 4, (p) => {
      const s = Math.max(2, p.scale * 9);
      ctx.fillStyle = i % 2 ? '#ffdf6b' : '#ff7a4d';
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.4, s * 0.42, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.fillRect(p.x - s * 0.06, p.y - s * 1.25, s * 0.12, s * 0.9);
    });
  }
  // Crew beacon: strobe + light pillar until the flare lands.
  if (!flareDropped) {
    const { x, y } = WORLD.crew;
    const h = terrainHeight(x, y);
    const a = cam.project(x, y, h), b = cam.project(x, y, h + 420);
    if (a && b) {
      const strobe = (Math.sin(time * 5) > 0.55) ? 0.85 : 0.18;
      ctx.strokeStyle = `rgba(255,226,122,${strobe * 0.5})`;
      ctx.lineWidth = Math.max(2, a.scale * 7);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = `rgba(255,240,170,${strobe})`;
      ctx.beginPath(); ctx.arc(a.x, a.y - 6, Math.max(3, a.scale * 11), 0, 7); ctx.fill();
    }
  }
  if (!objective) return;
  const oh = terrainHeight(objective.x, objective.y);
  const p = cam.project(objective.x, objective.y, oh + 150 + Math.sin(time * 2.4) * 18);
  const dist = Math.round(Math.hypot(plane.x - objective.x, plane.y - objective.y));
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (p && p.x > -80 && p.x < cam.w + 80 && p.y > -60 && p.y < cam.h + 60) {
    const s = clamp(p.scale * 26, 11, 30);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = objective.color; ctx.strokeStyle = 'rgba(20,12,8,.8)'; ctx.lineWidth = 2;
    ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    ctx.fillStyle = 'rgba(18,12,10,.66)';
    const label = `${objective.label} · ${dist} m`;
    const tw = ctx.measureText(label).width + 16;
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y + s * 0.75, tw, 22, 6); ctx.fill();
    ctx.fillStyle = '#fff7ea'; ctx.fillText(label, p.x, p.y + s * 0.75 + 15);
  } else {
    // Off-screen: edge arrow pointing toward the objective.
    const bearing = Math.atan2(objective.x - plane.x, objective.y - plane.y);
    let rel = bearing - plane.heading;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const ex = clamp(cam.cx + Math.tan(clamp(rel, -1.2, 1.2)) * cam.f * 0.8, 56, cam.w - 56);
    const ey = rel > 2.4 || rel < -2.4 ? cam.h - 120 : 108;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(rel);
    ctx.fillStyle = objective.color;
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(12, 12); ctx.lineTo(-12, 12); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff7ea';
    ctx.fillText(`${objective.label} ${dist} m`, ex, ey + 32);
  }
}

// Particle pool: spray, drop curtain, steam, embers, flare.
export class Particles {
  constructor() { this.list = []; }
  spawn(x, y, z, vx, vy, vz, life, size, color, gravity = 0) {
    if (this.list.length > 900) this.list.splice(0, 60);
    this.list.push({ x, y, z, vx, vy, vz, life, max: life, size, color, gravity });
  }
  update(dt) {
    for (const p of this.list) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vz -= p.gravity * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx, cam) {
    for (const p of this.list) {
      const s = cam.project(p.x, p.y, p.z);
      if (!s) continue;
      const r = clamp(p.size * s.scale, 1, 24);
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
