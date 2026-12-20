// The Cinderhawk itself, drawn in chase view: high wing, twin booms feel,
// orange-and-cream fire-service livery, spinning props, scoop spray,
// drop doors, navigation strobes. Banks and pitches with the flight model.
import { clamp } from './config.js';

export function drawAircraft(ctx, cam, plane, time) {
  const cx = cam.cx;
  const cy = cam.h * 0.66 - plane.pitch * cam.h * 0.035 + Math.sin(time * 2.1) * 2;
  const S = cam.h / 720; // scale unit
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.62);
  ctx.scale(S, S);

  // Soft shadow blob is drawn on the ground by main; here: the airframe.
  // Wings (slight dihedral, foreshortened by pitch).
  const wingY = -6 + plane.pitch * 10;
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, '#d95f26'); wing.addColorStop(0.5, '#f4e7cf'); wing.addColorStop(1, '#d95f26');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-218, wingY + 16); ctx.lineTo(-52, wingY - 8); ctx.lineTo(52, wingY - 8);
  ctx.lineTo(218, wingY + 16); ctx.lineTo(206, wingY + 30); ctx.lineTo(-206, wingY + 30);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,20,.55)'; ctx.lineWidth = 2; ctx.stroke();
  // Wing tip tanks + nav lights.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.ellipse(side * 208, wingY + 24, 15, 8, side * 0.2, 0, 7); ctx.fill();
    const strobe = Math.sin(time * 6 + (side > 0 ? 0 : 2)) > 0.82;
    ctx.fillStyle = side < 0 ? '#ff4d4d' : '#52ff8a';
    ctx.globalAlpha = strobe ? 1 : 0.55;
    ctx.beginPath(); ctx.arc(side * 220, wingY + 18, strobe ? 6 : 4, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Engine nacelles + prop discs.
  for (const side of [-1, 1]) {
    const ex = side * 96;
    ctx.fillStyle = '#efe3c8';
    ctx.beginPath(); ctx.ellipse(ex, wingY + 26, 21, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c24e1e';
    ctx.beginPath(); ctx.ellipse(ex, wingY + 30, 21, 8, 0, 0, Math.PI); ctx.fill();
    const propR = 40;
    ctx.fillStyle = 'rgba(30,26,24,.20)';
    ctx.beginPath(); ctx.ellipse(ex, wingY + 22, propR, propR * 0.92, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(40,34,30,.5)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = time * (14 + plane.throttle * 26) + i * (Math.PI * 2 / 3) + (side > 0 ? 1 : 0);
      ctx.beginPath();
      ctx.moveTo(ex, wingY + 22);
      ctx.lineTo(ex + Math.cos(a) * propR, wingY + 22 + Math.sin(a) * propR * 0.92);
      ctx.stroke();
    }
    ctx.fillStyle = '#33302c';
    ctx.beginPath(); ctx.arc(ex, wingY + 22, 6, 0, 7); ctx.fill();
  }
  // Fuselage / boat hull.
  const hull = ctx.createLinearGradient(0, -34, 0, 66);
  hull.addColorStop(0, '#f7ecd2'); hull.addColorStop(0.55, '#f0b26a'); hull.addColorStop(1, '#c95a24');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-30, -18);
  ctx.quadraticCurveTo(-36, 26, -17, 58);
  ctx.quadraticCurveTo(0, 70, 17, 58);
  ctx.quadraticCurveTo(36, 26, 30, -18);
  ctx.quadraticCurveTo(0, -34, -30, -18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,20,.5)'; ctx.stroke();
  // Cockpit glass with lit instruments hinted inside.
  const glass = ctx.createLinearGradient(0, -30, 0, 6);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(1, '#2c5a74');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-22, -16); ctx.quadraticCurveTo(0, -32, 22, -16);
  ctx.quadraticCurveTo(20, 2, 0, 4); ctx.quadraticCurveTo(-20, 2, -22, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(140,255,190,.9)';
  for (let i = -2; i <= 2; i++) ctx.fillRect(i * 7 - 2, -6, 4, 3);
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(-9, -18, 9, 4, -0.5, 0, 7); ctx.fill();
  // Cheatline + registration.
  ctx.fillStyle = '#b33f16';
  ctx.fillRect(-29, 16, 58, 7);
  ctx.fillStyle = '#fff3da';
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('CINDERHAWK', 0, 42);
  // Tail fin rising behind the wing line.
  ctx.fillStyle = '#d95f26';
  ctx.beginPath();
  ctx.moveTo(-7, -14); ctx.lineTo(0, -62 - plane.pitch * 8); ctx.lineTo(9, -14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f7ecd2';
  ctx.beginPath();
  ctx.moveTo(-4, -34); ctx.lineTo(0, -58 - plane.pitch * 8); ctx.lineTo(5, -34);
  ctx.closePath(); ctx.fill();
  // Tailplane.
  ctx.fillStyle = '#e8d9ba';
  ctx.beginPath();
  ctx.moveTo(-74, 52); ctx.lineTo(74, 52); ctx.lineTo(64, 64); ctx.lineTo(-64, 64);
  ctx.closePath(); ctx.fill();
  // Drop doors open while releasing water.
  if (plane.dropping) {
    ctx.fillStyle = '#7a3410';
    ctx.beginPath();
    ctx.moveTo(-16, 56); ctx.lineTo(-34, 84); ctx.lineTo(-6, 66); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, 56); ctx.lineTo(34, 84); ctx.lineTo(6, 66); ctx.closePath(); ctx.fill();
  }
  // Scoop probes down while skimming.
  if (plane.scooping) {
    ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 14, 52); ctx.lineTo(side * 20, 88); ctx.stroke();
    }
  }
  ctx.restore();

  // Spray rooster-tail while scooping (screen space, behind the hull).
  if (plane.scooping || plane.splash > 0.25) {
    const a = clamp(plane.splash + (plane.scooping ? 0.7 : 0), 0, 1);
    for (let i = 0; i < 26; i++) {
      const t = (i / 26 + (time * 1.6) % (1 / 26)) ;
      const sx = cx + Math.sin(i * 12.9) * 120 * S * t;
      const sy = cy + (66 + t * 150) * S - Math.sin(t * Math.PI) * 46 * S;
      ctx.fillStyle = `rgba(220,244,255,${a * (1 - t) * 0.8})`;
      ctx.beginPath(); ctx.arc(sx, sy, (3 + t * 15) * S, 0, 7); ctx.fill();
    }
  }
}
