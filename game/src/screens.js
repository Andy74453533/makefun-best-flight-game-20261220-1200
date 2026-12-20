// Title, help, pause, win and lose overlays drawn over the live valley.
import { COLORS } from './config.js';

function dim(ctx, cam, alpha = 0.45) {
  ctx.fillStyle = `rgba(16,10,8,${alpha})`;
  ctx.fillRect(0, 0, cam.w, cam.h);
}
function card(ctx, cam, w, h) {
  const x = cam.w / 2 - w / 2, y = cam.h / 2 - h / 2;
  ctx.fillStyle = 'rgba(24,16,12,.88)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,.55)'; ctx.lineWidth = 2; ctx.stroke();
  return { x, y, w, h };
}

export function drawTitle(ctx, cam, time) {
  dim(ctx, cam, 0.30);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.amber;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('CINDERHAWK', cam.w / 2, cam.h * 0.20);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('— FIRELINE SKIMMER —', cam.w / 2, cam.h * 0.20 + 38);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,247,234,.92)';
  const lines = [
    'Two wildfire fronts are racing the dusk toward the village.',
    'Scoop water from the reservoir, douse both fronts, drop a rescue',
    'flare for the stranded trail crew, then land before dark.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, cam.w / 2, cam.h * 0.20 + 78 + i * 24));
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2);
  ctx.fillStyle = `rgba(255,196,96,${pulse})`;
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to fly', cam.w / 2, cam.h * 0.80);
  ctx.fillStyle = 'rgba(255,247,234,.75)';
  ctx.font = '500 14px system-ui, sans-serif';
  ctx.fillText('W/S pitch · A/D bank · Shift/C throttle · SPACE scoop & drop · F flare · mouse steers · H help', cam.w / 2, cam.h * 0.80 + 30);
}

export function drawHelp(ctx, cam) {
  dim(ctx, cam, 0.55);
  const { x, y, w } = card(ctx, cam, Math.min(640, cam.w - 40), 470);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.amber; ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('HOW TO FLY THE CINDERHAWK', cam.w / 2, y + 46);
  const rows = [
    ['W / S or ↑ / ↓', 'Pitch — climb and descend'],
    ['A / D or ← / →', 'Bank — turn left and right'],
    ['Mouse', 'Steer: move off-centre to bank and pitch'],
    ['Shift / C', 'Throttle up / down (watch the stall!)'],
    ['Hold SPACE / click', 'Skim the reservoir to SCOOP · over fire to DROP'],
    ['F', 'Drop the rescue flare over the crew beacon'],
    ['P · R · M · H', 'Pause · restart · mute · this help'],
  ];
  ctx.font = '500 16px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    const ry = y + 92 + i * 34;
    ctx.textAlign = 'right'; ctx.fillStyle = COLORS.cyan;
    ctx.fillText(k, x + w * 0.42, ry);
    ctx.textAlign = 'left'; ctx.fillStyle = COLORS.ink;
    ctx.fillText(v, x + w * 0.46, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,247,234,.85)'; ctx.font = '500 14.5px system-ui, sans-serif';
  const tips = [
    'Scoop low and fast over the buoys; drop low over the flames for a full hit.',
    'Fires grow and the east front creeps toward the village — do not dawdle.',
    'Land gently: slow, flat, on the dirt strip or the reservoir.',
    'Press H or ENTER to return.',
  ];
  tips.forEach((l, i) => ctx.fillText(l, cam.w / 2, y + 92 + rows.length * 34 + 22 + i * 22));
}

export function drawPause(ctx, cam) {
  dim(ctx, cam, 0.5);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink; ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', cam.w / 2, cam.h / 2 - 8);
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('Press P to resume · R to restart', cam.w / 2, cam.h / 2 + 30);
}

export function drawEnd(ctx, cam, state) {
  dim(ctx, cam, 0.52);
  const { y } = card(ctx, cam, Math.min(620, cam.w - 40), 360);
  ctx.textAlign = 'center';
  const won = state.mode === 'won';
  ctx.fillStyle = won ? COLORS.green : COLORS.red;
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText(won ? 'VALLEY SAVED ✈' : 'MISSION LOST', cam.w / 2, y + 66);
  ctx.fillStyle = COLORS.ink; ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText(state.endReason, cam.w / 2, y + 102);
  const rows = [
    ['Final score', `${state.score}`],
    ['Fires extinguished', `${state.fires.filter((f) => f.out).length} / 2`],
    ['Crew flare', state.flareDropped ? 'delivered ✓' : 'not delivered'],
    ['Village integrity', `${Math.round(state.villageHp)}%`],
    ['Hull remaining', `${Math.round(state.plane.hull)}%`],
  ];
  ctx.font = '500 16.5px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    const ry = y + 146 + i * 30;
    ctx.textAlign = 'right'; ctx.fillStyle = COLORS.dim; ctx.fillText(k, cam.w / 2 - 14, ry);
    ctx.textAlign = 'left'; ctx.fillStyle = COLORS.ink; ctx.fillText(v, cam.w / 2 + 14, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.amber; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('Press R or ENTER to fly again', cam.w / 2, y + 146 + rows.length * 30 + 26);
}
