// Cinderhawk — Fireline Skimmer. Game loop, mission progression, scoring,
// particles and deterministic ?shot= scenes for screenshots.
import { WORLD, clamp } from './config.js';
import { buildScatter, terrainHeight } from './terrain.js';
import { newPlane, stepPlane, groundContact } from './flight.js';
import { newFires, PHASES, objectiveFor, stepFires } from './missions.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { Camera, Particles, drawSky, drawTerrain, drawScatter, drawStrip, drawFires, drawMarkers } from './world-render.js';
import { drawAircraft } from './aircraft.js';
import { drawHud } from './hud.js';
import { drawTitle, drawHelp, drawPause, drawEnd } from './screens.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const cam = new Camera(innerWidth, innerHeight);
const input = new Input(canvas);
const audio = new AudioEngine();
const scatter = buildScatter(7);
const particles = new Particles();

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

let state;
function reset(mode = 'title') {
  state = {
    mode, plane: newPlane(), fires: newFires(), phaseIndex: 0,
    score: 0, time: 0, timeLeft: 420, villageHp: 100,
    flareDropped: false, flare: null, message: '', messageT: 0,
    warning: '', endReason: '', showHelp: false, landed: false,
    wind: { x: 0, y: 0, gust: 0 }, hitScore: 0,
  };
  particles.list.length = 0;
  say(mode === 'title' ? '' : 'Scoop water from the reservoir — follow the blue marker');
}
function say(msg, seconds = 4) {
  state.message = msg; state.messageT = seconds;
  if (msg) statusEl.textContent = msg;
}
reset();

function advancePhase(reason, points) {
  state.score += points;
  state.phaseIndex += 1;
  audio.chime();
  if (state.phaseIndex < PHASES.length) say(`${reason}  +${points} — ${PHASES[state.phaseIndex].title}`);
}

function update(dt) {
  const p = state.plane;
  state.time += dt;
  state.messageT = Math.max(0, state.messageT - dt);
  if (state.messageT === 0) state.message = '';

  if (input.hit('m')) { audio.ensure(); say(audio.toggleMute() ? 'Sound muted' : 'Sound on', 2); }
  if (input.hit('h')) state.showHelp = !state.showHelp;

  if (state.mode === 'title') {
    // Gentle autopilot orbit behind the title so the valley is alive.
    p.heading += dt * 0.07; p.alt = 520 + Math.sin(state.time / 5) * 40;
    p.x += Math.sin(p.heading) * 34 * dt; p.y += Math.cos(p.heading) * 34 * dt;
    p.bank = 0.35; p.pitch = 0;
    if (input.hit('enter', ' ', 'mouse')) { audio.ensure(); reset('playing'); }
    particles.update(dt);
    return;
  }
  if (state.mode === 'won' || state.mode === 'lost') {
    if (input.hit('r', 'enter')) { audio.ensure(); reset('playing'); }
    particles.update(dt);
    return;
  }
  if (input.hit('p')) state.mode = state.mode === 'paused' ? 'playing' : 'paused';
  if (state.mode === 'paused') return;
  if (input.hit('r')) { reset('playing'); return; }
  if (state.showHelp) return;

  state.timeLeft -= dt;
  const axes = input.axes();
  const events = [];
  const env = stepPlane(p, axes, dt, state.time, events);
  state.wind = env.wind;
  state.warning = events.includes('boundary') ? '⚠ TURN BACK — LEAVING THE VALLEY'
    : p.fuel < 20 ? '⚠ LOW FUEL' : p.hull < 35 ? '⚠ HULL CRITICAL' : '';

  // Ground contact / landing.
  const contact = groundContact(p);
  if (contact === 'impact') { audio.thud(); say('Hard impact! Hull damaged', 3); state.score = Math.max(0, state.score - 60); }
  if ((contact === 'touchdown' || contact === 'fast-touchdown') && !state.landed) {
    if (PHASES[state.phaseIndex]?.id === 'land' && p.speed < 46) {
      state.landed = true;
      state.score += 500 + Math.round(state.villageHp) * 4 + Math.round(p.hull) * 2
        + Math.round(Math.max(0, state.timeLeft)) ;
      state.mode = 'won';
      state.endReason = 'Both fronts out, crew supplied, and you are home before dark.';
      audio.chime();
    } else if (p.speed < 30) {
      say('Touched down — throttle up (Shift) and pitch up to take off again', 4);
    }
  }
  if (p.grounded && p.throttle > 0.72 && axes.pitch > 0.3 && p.speed > 34) {
    p.alt += 30 * dt; p.grounded = false; say('Airborne again', 2);
  }

  // Fires + water hits.
  const fireEvents = stepFires(state.fires, p, dt, WORLD.village);
  for (const ev of fireEvents) {
    if (ev === 'village-threatened') {
      state.villageHp = clamp(state.villageHp - dt * 2.4, 0, 100);
      state.warning = '🔥 THE EAST FRONT IS AT THE VILLAGE!';
    } else if (ev.type === 'water-hit') {
      state.hitScore += ev.amount * 2.2;
      if (state.hitScore >= 10) { state.score += Math.floor(state.hitScore); state.hitScore %= 10; }
      for (let i = 0; i < 3; i++) {
        particles.spawn(p.x + (Math.random() - 0.5) * 160, p.y + (Math.random() - 0.5) * 160,
          terrainHeight(p.x, p.y) + 40 + Math.random() * 60,
          0, 0, 26 + Math.random() * 30, 1.1, 22, 'rgba(235,240,240,.8)');
      }
    } else if (ev.type === 'fire-out') {
      say(`${ev.fire.name} is OUT!`, 4);
    }
  }

  // Drop curtain + scoop spray particles.
  if (p.dropping) {
    for (let i = 0; i < 7; i++) {
      particles.spawn(p.x + (Math.random() - 0.5) * 46, p.y + (Math.random() - 0.5) * 46,
        p.alt - 12, Math.sin(p.heading) * p.speed * 0.55, Math.cos(p.heading) * p.speed * 0.55,
        -26, 1.5, 10, 'rgba(150,215,255,.62)', 42);
    }
  }
  if (p.scooping) {
    for (let i = 0; i < 5; i++) {
      particles.spawn(p.x - Math.sin(p.heading) * 40 + (Math.random() - 0.5) * 60,
        p.y - Math.cos(p.heading) * 40 + (Math.random() - 0.5) * 60, 8,
        -Math.sin(p.heading) * 18, -Math.cos(p.heading) * 18, 20 + Math.random() * 22,
        0.8, 13, 'rgba(225,246,255,.9)', 38);
    }
  }
  // Embers rising off live fronts.
  for (const f of state.fires) {
    if (!f.out && Math.random() < 0.55) {
      particles.spawn(f.x + (Math.random() - 0.5) * f.radius * 1.6,
        f.y + (Math.random() - 0.5) * f.radius * 1.6,
        terrainHeight(f.x, f.y) + 30, 6, 4, 34 + Math.random() * 40,
        1.6, 7, 'rgba(255,150,60,.9)');
    }
  }

  // Flare drop.
  if (axes.flare && !state.flareDropped) {
    state.flare = { x: p.x, y: p.y, z: p.alt, vz: -6 };
    say('Flare away…', 2.5);
  }
  if (state.flare) {
    const fl = state.flare;
    fl.z += fl.vz * dt; fl.vz = Math.max(-16, fl.vz - 4 * dt);
    fl.x += state.wind.x * dt * 0.6; fl.y += state.wind.y * dt * 0.6;
    particles.spawn(fl.x, fl.y, fl.z, 0, 0, 2, 0.5, 10, 'rgba(255,120,60,.95)');
    if (fl.z <= terrainHeight(fl.x, fl.y) + 6) {
      const d = Math.hypot(fl.x - WORLD.crew.x, fl.y - WORLD.crew.y);
      state.flare = null;
      if (d < 420) {
        state.flareDropped = true;
        if (PHASES[state.phaseIndex]?.id === 'flare') advancePhase('Crew supplied — they are waving!', 600);
        else { state.score += 300; say('Crew supplied early! +300', 4); }
      } else say(`Flare landed ${Math.round(d)} m from the crew — try again with F`, 4);
    }
  }

  // Phase progression.
  const phaseId = PHASES[state.phaseIndex]?.id;
  if ((phaseId === 'scoop1' || phaseId === 'scoop2') && p.tank >= 92) {
    advancePhase('Tank full', 250);
  } else if (phaseId === 'drop1' && state.fires[0].out) {
    advancePhase('West front extinguished', 800);
  } else if (phaseId === 'drop2' && state.fires[1].out) {
    advancePhase('East front extinguished — village safe', 1000);
  }

  // Lose conditions.
  if (p.hull <= 0) lose('The Cinderhawk broke up. The valley needed a gentler hand.');
  else if (state.villageHp <= 0) lose('The east front reached the village. Scoop faster next time.');
  else if (state.timeLeft <= 0) lose('Darkness fell over the canyon and flying became impossible.');

  particles.update(dt);
  const fireNear = clamp(1 - Math.min(...state.fires.filter((f) => !f.out)
    .map((f) => Math.hypot(p.x - f.x, p.y - f.y)), 4000) / 900, 0, 1);
  audio.update({ throttle: p.throttle, speed: p.speed, scooping: p.scooping,
    dropping: p.dropping, fireNear, running: state.mode === 'playing' });
}
function lose(reason) {
  if (state.mode !== 'playing') return;
  state.mode = 'lost'; state.endReason = reason; audio.thud();
}

function draw() {
  const p = state.plane;
  cam.frame(p);
  drawSky(ctx, cam, state.time);
  drawTerrain(ctx, cam, state.time);
  drawStrip(ctx, cam, state.time);
  drawScatter(ctx, cam, scatter);
  drawFires(ctx, cam, state.fires, state.time);
  const objective = state.mode === 'playing' || state.mode === 'paused'
    ? objectiveFor(state.phaseIndex, state.fires) : null;
  drawMarkers(ctx, cam, objective, p, state.time, state.flareDropped);
  particles.draw(ctx, cam);
  // Ground shadow under the aircraft helps judge height.
  const sh = cam.project(p.x, p.y, terrainHeight(p.x, p.y) + 2);
  if (sh && state.mode !== 'title') {
    const r = clamp(sh.scale * 52, 6, 120);
    ctx.fillStyle = 'rgba(20,14,10,.34)';
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, r, r * 0.3, 0, 0, 7); ctx.fill();
  }
  drawAircraft(ctx, cam, p, state.time);

  if (state.mode === 'title') drawTitle(ctx, cam, state.time);
  else {
    drawHud(ctx, cam, {
      plane: p, phase: PHASES[state.phaseIndex] || null, score: state.score,
      timeLeft: state.timeLeft, villageHp: state.villageHp, wind: state.wind,
      message: state.message, warning: state.warning, fires: state.fires,
      objective, time: state.time, muted: audio.muted,
    });
    if (state.mode === 'paused') drawPause(ctx, cam);
    if (state.mode === 'won' || state.mode === 'lost') drawEnd(ctx, cam, state);
  }
  if (state.showHelp) drawHelp(ctx, cam);
}

// ---- Deterministic screenshot scenes (?shot=cover|drop|canyon|land) ----
function applyShot(name) {
  reset('playing');
  const p = state.plane;
  if (name === 'cover') {
    // Skimming the reservoir toward the west-front smoke, tank filling.
    p.x = WORLD.lake.x - 260; p.y = WORLD.lake.y - 420; p.alt = 30;
    p.heading = 0.42; p.speed = 57; p.throttle = 0.78; p.bank = 0.16; p.pitch = 0.05;
    p.tank = 64; p.scooping = true; p.splash = 1;
    state.score = 1250; state.timeLeft = 352;
    say('Scooping — tank filling…', 99);
  } else if (name === 'drop') {
    p.x = state.fires[1].x - 500; p.y = state.fires[1].y - 980;
    p.alt = terrainHeight(p.x, p.y) + 310; p.heading = 0.47; p.speed = 62;
    p.throttle = 0.7; p.bank = -0.2; p.pitch = -0.28; p.tank = 58; p.dropping = true;
    state.phaseIndex = 3; state.fires[0].out = true; state.fires[0].intensity = 0;
    state.score = 3400; state.timeLeft = 268;
    for (let i = 0; i < 130; i++) {
      particles.spawn(p.x + (Math.random() - 0.5) * 90 + i * 2.4,
        p.y + (Math.random() - 0.5) * 90 + i * 4.4, p.alt - 14 - i * 2.1,
        8, 14, -30, 2.4, 10, 'rgba(150,215,255,.60)', 10);
    }
    say('Water away — east front taking the hit!', 99);
  } else if (name === 'canyon') {
    p.x = WORLD.crew.x + 420; p.y = WORLD.crew.y - 780;
    p.alt = terrainHeight(p.x, p.y) + 330; p.heading = -0.48; p.speed = 55;
    p.throttle = 0.64; p.bank = 0.3; p.pitch = 0.1; p.tank = 12;
    state.phaseIndex = 4; state.fires.forEach((f) => { f.out = true; f.intensity = 0; });
    state.score = 4950; state.timeLeft = 191;
    say('Crew beacon ahead — press F to drop the flare', 99);
  } else if (name === 'land') {
    p.x = WORLD.strip.x - 60; p.y = WORLD.strip.y - 1150;
    p.alt = terrainHeight(WORLD.strip.x, WORLD.strip.y) + 190;
    p.heading = 0.05; p.speed = 44; p.throttle = 0.34; p.bank = 0.05; p.pitch = -0.16;
    state.phaseIndex = 5; state.fires.forEach((f) => { f.out = true; f.intensity = 0; });
    state.flareDropped = true; state.score = 5600; state.timeLeft = 142;
    say('Final approach — dirt strip ahead, keep her gentle', 99);
  }
  state.wind = { x: -3.4, y: -2.1, gust: 3.1 }; // plausible HUD wind in stills
  state.time = 26.4; // fixed golden-hour moment, strobes lit
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shot) update(dt);
  else { state.time += dt * 0.25; particles.update(dt * 0.4); }
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
