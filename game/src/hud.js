// HUD: objective banner, compass strip, speed/altitude tapes, gauges for
// throttle/fuel/hull/water, village integrity, minimap chart, warnings.
import { WORLD, COLORS, clamp } from './config.js';
import { isWater } from './terrain.js';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = COLORS.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,180,.28)'; ctx.lineWidth = 1; ctx.stroke();
}
function gauge(ctx, x, y, w, label, value, color, warnBelow = -1) {
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim; ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fill();
  const v = clamp(value, 0, 100);
  ctx.fillStyle = v < warnBelow ? COLORS.red : color;
  if (v > 0) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * v / 100), 10, 5); ctx.fill(); }
  ctx.fillStyle = COLORS.ink; ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(v)}`, x + w, y - 4);
}

export function drawHud(ctx, cam, state) {
  const { plane, phase, score, timeLeft, villageHp, wind, message, muted } = state;
  const W = cam.w, H = cam.h;
  ctx.textAlign = 'center';

  // Objective banner.
  if (phase) {
    const bw = Math.min(620, W - 40);
    panel(ctx, W / 2 - bw / 2, 14, bw, 58);
    ctx.fillStyle = COLORS.amber;
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(phase.title, W / 2, 38);
    ctx.fillStyle = COLORS.ink;
    ctx.font = '500 13.5px system-ui, sans-serif';
    ctx.fillText(phase.detail, W / 2, 59);
  }

  // Compass strip with heading.
  const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  panel(ctx, W / 2 - 150, 80, 300, 30);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(W / 2 - 150, 80, 300, 30, 10); ctx.clip();
  ctx.font = '700 12px system-ui, sans-serif';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round((headingDeg + d) / 15) * 15;
    const off = ((deg - headingDeg + 540) % 360) - 180;
    const x = W / 2 + off * 4.4;
    const norm = ((deg % 360) + 360) % 360;
    ctx.fillStyle = names[norm] ? COLORS.amber : COLORS.dim;
    ctx.fillText(names[norm] || `${norm}`, x, 99);
  }
  ctx.restore();
  ctx.fillStyle = COLORS.cyan;
  ctx.beginPath(); ctx.moveTo(W / 2, 112); ctx.lineTo(W / 2 - 6, 120); ctx.lineTo(W / 2 + 6, 120); ctx.closePath(); ctx.fill();

  // Score + clock, top-left. Village + wind, top-right.
  panel(ctx, 14, 14, 196, 74);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.dim; ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('SCORE', 28, 36); ctx.fillText('DAYLIGHT LEFT', 28, 66);
  ctx.fillStyle = COLORS.ink; ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`${score}`, 96, 38);
  const mm = Math.floor(Math.max(0, timeLeft) / 60), ss = Math.floor(Math.max(0, timeLeft) % 60);
  ctx.fillStyle = timeLeft < 45 ? COLORS.red : COLORS.ink;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, 128, 68);

  panel(ctx, W - 224, 14, 210, 74);
  gauge(ctx, W - 208, 40, 178, 'VILLAGE', villageHp, COLORS.green, 35);
  ctx.textAlign = 'left'; ctx.fillStyle = COLORS.dim; ctx.font = '600 11px system-ui, sans-serif';
  const windKmh = Math.round(Math.hypot(wind.x, wind.y) * 3.6);
  ctx.fillText(`WIND ${windKmh} km/h${wind.gust > 2.5 ? ' · GUSTING' : ''}${muted ? ' · MUTED (M)' : ''}`, W - 208, 76);

  // Speed + altitude tapes, left and right of the aircraft.
  const tape = (x, label, value, unit, frac, color) => {
    panel(ctx, x, H * 0.36, 104, 128);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.dim; ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(label, x + 52, H * 0.36 + 22);
    ctx.fillStyle = color; ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(`${Math.round(value)}`, x + 52, H * 0.36 + 56);
    ctx.fillStyle = COLORS.dim; ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(unit, x + 52, H * 0.36 + 74);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(x + 16, H * 0.36 + 88, 72, 9, 4); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x + 16, H * 0.36 + 88, Math.max(6, 72 * clamp(frac, 0, 1)), 9, 4); ctx.fill();
    ctx.fillStyle = COLORS.dim; ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText(`HDG ${String(Math.round(headingDeg)).padStart(3, '0')}°`, x + 52, H * 0.36 + 116);
  };
  tape(14, 'AIRSPEED', plane.speed * 3.6, 'km/h', plane.speed / 95,
    plane.stalled ? COLORS.red : COLORS.cyan);
  tape(W - 118, 'ALTITUDE', plane.alt, 'metres', plane.alt / 900, COLORS.amber);

  // Bottom-left gauges: throttle, fuel, hull, water tank.
  panel(ctx, 14, H - 158, 232, 144);
  gauge(ctx, 30, H - 122, 200, 'THROTTLE  (Shift / C)', plane.throttle * 100, COLORS.amber);
  gauge(ctx, 30, H - 92, 200, 'FUEL', plane.fuel, '#e8c97a', 22);
  gauge(ctx, 30, H - 62, 200, 'HULL', plane.hull, COLORS.green, 35);
  gauge(ctx, 30, H - 32, 200, plane.scooping ? 'WATER — SCOOPING!' : plane.dropping ? 'WATER — DROPPING!' : 'WATER TANK  (hold SPACE)',
    plane.tank, COLORS.cyan);

  // Minimap chart, bottom-right.
  drawMinimap(ctx, W - 196, H - 196, 182, state);

  // Centre warnings + transient message.
  ctx.textAlign = 'center';
  if (plane.stalled) {
    ctx.fillStyle = COLORS.red; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('⚠ STALL — NOSE DOWN, ADD POWER', W / 2, H * 0.30);
  } else if (state.warning) {
    ctx.fillStyle = COLORS.amber; ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(state.warning, W / 2, H * 0.30);
  }
  if (message) {
    ctx.font = '700 19px system-ui, sans-serif';
    const tw = ctx.measureText(message).width + 34;
    panel(ctx, W / 2 - tw / 2, H * 0.80, tw, 38, 19);
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(message, W / 2, H * 0.80 + 25);
  }
  // Controls hint, bottom centre.
  ctx.fillStyle = 'rgba(255,247,234,.62)'; ctx.font = '500 12px system-ui, sans-serif';
  ctx.fillText('W/S pitch · A/D bank · Shift/C throttle · SPACE scoop/drop · F flare · mouse steers · P pause · H help', W / 2, H - 14);
}

function drawMinimap(ctx, x, y, size, state) {
  const { plane, fires, objective } = state;
  panel(ctx, x, y, size, size);
  const scale = size / 7200;
  const mx = (wx) => x + size / 2 + wx * scale;
  const my = (wy) => y + size / 2 - wy * scale;
  // Reservoir blob.
  ctx.fillStyle = 'rgba(80,160,200,.85)';
  ctx.beginPath();
  ctx.ellipse(mx(WORLD.lake.x), my(WORLD.lake.y), WORLD.lake.rx * scale, WORLD.lake.ry * scale, 0, 0, 7);
  ctx.fill();
  // Village + strip + crew.
  ctx.fillStyle = '#ffe9bf';
  ctx.fillRect(mx(WORLD.village.x) - 4, my(WORLD.village.y) - 4, 8, 8);
  ctx.fillStyle = COLORS.green;
  ctx.fillRect(mx(WORLD.strip.x) - 2, my(WORLD.strip.y) - 9, 4, 18);
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath(); ctx.arc(mx(WORLD.crew.x), my(WORLD.crew.y), 3.5, 0, 7); ctx.fill();
  // Fires.
  for (const f of fires) {
    if (f.out) { ctx.fillStyle = 'rgba(120,110,100,.8)'; }
    else ctx.fillStyle = `rgba(255,${Math.round(120 - f.intensity * 0.4)},40,.95)`;
    ctx.beginPath(); ctx.arc(mx(f.x), my(f.y), Math.max(3, f.radius * scale), 0, 7); ctx.fill();
  }
  // Objective ring.
  if (objective) {
    ctx.strokeStyle = objective.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx(objective.x), my(objective.y), 9 + Math.sin(state.time * 4) * 2, 0, 7); ctx.stroke();
  }
  // Plane wedge.
  ctx.save();
  ctx.translate(mx(plane.x), my(plane.y));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.dim; ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CHART · N↑', x + 10, y + 16);
  if (isWater(plane.x, plane.y)) {
    ctx.fillStyle = COLORS.cyan; ctx.fillText('OVER WATER', x + 10, y + size - 10);
  }
}
