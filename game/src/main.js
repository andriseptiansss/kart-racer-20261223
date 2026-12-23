// Harbor Hustle Kart Cup: race flow, input, camera, particles, and the
// staged ?shot= scenes the screenshots are taken from.
import { VIEW_W, VIEW_H, TOTAL_LAPS, BOOST_PADS } from './config.js';
import { track, pointAt } from './track.js';
import { makeKart, stepKart, aiInput, collideKarts, angleWrap, TOP_SPEED } from './kart.js';
import { makeItemBoxes, useItem, stepItems, itemLabel } from './items.js';
import { draw, BUTTONS } from './render.js';
import { initAudio, engineSound, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

let seed = 987654321;
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const state = {
  phase: 'title', time: 0, raceTime: 0, count: 0, lastCountShown: 4,
  karts: [], boxes: [], slicks: [], projectiles: [], particles: [],
  standings: [], message: '', messageT: 0,
  camera: { x: 0, y: 430, zoom: 0.92 },
  muted: false, gullTimer: 9,
};
const keys = new Set();
const pointer = { down: false, x: 0, y: 0, downAt: 0 };
const padCooldown = new Map();

function resetRace(toTitle = false) {
  seed = 987654321;
  state.karts = Array.from({ length: 8 }, (_, i) => makeKart(i, i === 0 ? 5 : i <= 5 ? i - 1 : i));
  // Player starts 6th on the grid: places to gain, boxes treat you kindly.
  state.boxes = makeItemBoxes();
  state.slicks = []; state.projectiles = []; state.particles = [];
  state.raceTime = 0; state.message = ''; state.messageT = 0;
  padCooldown.clear();
  updateStandings();
  const p = state.karts[0];
  state.camera = { x: p.x + 90, y: p.y, zoom: 0.98 };
  state.phase = toTitle ? 'title' : 'count';
  state.count = 3.4; state.lastCountShown = 4;
}

function updateStandings() {
  state.standings = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  state.standings.forEach((k, i) => { k.place = i + 1; });
}

function say(message, seconds = 2.2) {
  state.message = message;
  state.messageT = seconds;
}

function spawnParticles(x, y, count, colors, speed, life, r = 4) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
      life: life * (0.6 + rng() * 0.7), maxLife: life,
      color: colors[Math.floor(rng() * colors.length)], r: r * (0.6 + rng()),
    });
  }
}

function playerInput() {
  const input = { throttle: 0, steer: 0, drift: false };
  if (keys.has('KeyW') || keys.has('ArrowUp')) input.throttle = 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) input.throttle = -1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) input.steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) input.steer += 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight')) input.drift = true;
  if (pointer.down && performance.now() - pointer.downAt > 180 && state.phase === 'race') {
    const p = state.karts[0];
    const wx = state.camera.x + (pointer.x - VIEW_W / 2) / state.camera.zoom;
    const wy = state.camera.y + (pointer.y - VIEW_H / 2) / state.camera.zoom;
    const diff = angleWrap(Math.atan2(wy - p.y, wx - p.x) - p.angle);
    input.steer = Math.max(-1, Math.min(1, diff * 2.2));
    if (Math.abs(diff) < 1.25) input.throttle = 1;
    if (Math.abs(diff) > 0.75 && p.speed > 230) input.drift = true;
  }
  return input;
}

function tryUseItem(k) {
  const used = useItem(k, state);
  if (used && k.i === 0) {
    sfx.useItem();
    if (used === 'chili') sfx.boost();
    say(itemLabel(used).toUpperCase() + '!', 1.1);
  }
  return used;
}

function stepRace(dt) {
  state.raceTime += dt;
  const player = state.karts[0];
  const prevLap = player.lap;

  for (const k of state.karts) {
    if (k.finished) continue;
    const input = k.i === 0 ? playerInput() : aiInput(k, dt, player.progress, rng);
    stepKart(k, input, dt, state.raceTime);
    // Boost pads.
    const cool = (padCooldown.get(k.i) || 0) - dt;
    padCooldown.set(k.i, cool);
    if (cool <= 0) {
      for (const pad of BOOST_PADS) {
        const p = pointAt(pad.at, pad.lane);
        if (Math.hypot(k.x - p.x, k.y - p.y) < 52) {
          k.boost = Math.max(k.boost, 0.95);
          padCooldown.set(k.i, 2.5);
          if (k.i === 0) { sfx.boost(); say('BOOST PAD!', 0.9); }
          spawnParticles(k.x, k.y, 12, ['#ff7518', '#ffd23f', '#fff3d6'], 130, 0.5);
          break;
        }
      }
    }
    // Rivals use what they pick up, after a human-ish pause.
    if (k.i !== 0 && k.item) {
      k.itemTimer = (k.itemTimer ?? (1 + rng() * 2.5)) - dt;
      if (k.itemTimer <= 0) { tryUseItem(k); k.itemTimer = null; }
    }
    if (k.drift && k.speed > 180) {
      spawnParticles(k.x - Math.cos(k.angle) * 24, k.y - Math.sin(k.angle) * 24,
        2, k.driftCharge > 0.55 ? ['#ff7518', '#ffd23f'] : ['#cfe6ff', '#fff'], 70, 0.4, 3.4);
    }
    if (k.surface === 'grass' && Math.abs(k.speed) > 90) {
      spawnParticles(k.x, k.y + 10, 1, ['#7a5a33', '#4e9b47'], 60, 0.55, 4.5);
    }
    if (!k.finished && k.progress >= TOTAL_LAPS) {
      k.finished = true;
      k.finishTime = state.raceTime;
      if (k.i === 0) finishRace();
    }
  }
  collideKarts(state.karts);

  for (const event of stepItems(state, state.karts, dt, rng)) {
    if (event === 'pickup') { sfx.pickup(); say(itemLabel(player.item).toUpperCase() + '!', 1.4); }
    if (event === 'hit') { sfx.hit(); say('SPUN OUT!', 1.4); }
    if (event === 'rivalHit') sfx.rivalHit();
  }
  updateStandings();

  if (player.lap > prevLap && player.lap <= TOTAL_LAPS) {
    sfx.lap();
    say(player.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${player.lap}!`, 2.0);
  }
  // Wrong way: nose against the road direction at speed.
  const road = pointAt(player.progress, 0);
  if (player.speed > 120 && Math.cos(player.angle - road.angle) < -0.55) {
    if (state.messageT <= 0) say('WRONG WAY!', 0.8);
  }
  state.gullTimer -= dt;
  if (state.gullTimer <= 0) { state.gullTimer = 14 + rng() * 16; sfx.gull(); }
}

function finishRace() {
  state.phase = 'finish';
  sfx.finish();
  const p = state.karts[0];
  spawnParticles(p.x, p.y - 30, 90, ['#ffd23f', '#e63b2e', '#2e9be6', '#37b24d', '#f15bb5'], 260, 1.6, 5);
  updateStandings();
}

function stepParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 130 * dt; p.vx *= Math.pow(0.4, dt);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

function update(dt) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  stepParticles(dt);
  if (state.phase === 'count') {
    state.count -= dt;
    const shown = Math.ceil(state.count);
    if (shown !== state.lastCountShown && shown >= 1 && shown <= 3) {
      state.lastCountShown = shown; sfx.countBeep();
    }
    if (state.count <= 0) {
      state.phase = 'race';
      state.karts.forEach((k) => { k.lapStart = 0; });
      say('GO!', 0.9);
      sfx.goBeep();
    }
  } else if (state.phase === 'race') {
    stepRace(dt);
  }
  // Camera leans ahead of the player, eases back on the title screen.
  const p = state.karts[0];
  const lookX = p.x + Math.cos(p.angle) * Math.min(150, Math.abs(p.speed) * 0.34);
  const lookY = p.y + Math.sin(p.angle) * Math.min(110, Math.abs(p.speed) * 0.26);
  const ease = Math.min(1, dt * 3.4);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
  const targetZoom = state.phase === 'title' ? 0.8 : 0.98;
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 1.6);
  engineSound(state.phase === 'race' ? Math.abs(p.speed) / TOP_SPEED : 0, p.boost > 0);
}

// ---- staged scenes for screenshots (real game state, posed) ----
function poseKart(k, frac, lane, lap, speed = 330) {
  const p = pointAt(frac, lane);
  k.x = p.x; k.y = p.y; k.angle = p.angle;
  k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
  k.speed = speed;
  k.progress = (lap - 1) + frac;
  k.lap = lap;
  k.hint = Math.floor(frac * track.count);
  k.lapStart = 0;
}

function setupShot(name) {
  resetRace(name === 'title');
  const [player, ...rivals] = state.karts;
  if (name === 'grid') {
    state.phase = 'count'; state.count = 2.35; state.raceTime = 0;
    const line = pointAt(0.012, 0);
    state.camera = { x: line.x - 60, y: line.y, zoom: 1.02 };
    say('', 0);
  } else if (name === 'race') {
    state.phase = 'race'; state.raceTime = 31.6;
    poseKart(player, 0.128, -18, 2, 392);
    player.item = 'chili'; player.boost = 0.8; player.drift = 1; player.driftCharge = 0.9;
    poseKart(rivals[0], 0.146, 30, 2, 380);
    poseKart(rivals[1], 0.139, -44, 2, 375);
    poseKart(rivals[2], 0.116, 42, 2, 360);
    poseKart(rivals[3], 0.104, -30, 2, 352);
    poseKart(rivals[4], 0.093, 26, 2, 344);
    poseKart(rivals[5], 0.082, -40, 2, 338);
    poseKart(rivals[6], 0.071, 18, 2, 330);
    spawnParticles(player.x - 30, player.y + 16, 26, ['#ff7518', '#ffd23f', '#fff'], 120, 0.7, 4);
    say('LAP 2!', 3);
    state.camera = { x: player.x + 70, y: player.y, zoom: 0.98 };
  } else if (name === 'item') {
    state.phase = 'race'; state.raceTime = 47.2;
    poseKart(player, 0.688, 10, 2, 368);
    player.item = 'bubble'; player.shield = 6;
    poseKart(rivals[0], 0.712, -22, 2, 300);
    rivals[0].spin = 0.7;
    poseKart(rivals[1], 0.72, 34, 2, 382);
    poseKart(rivals[2], 0.672, -40, 2, 355);
    poseKart(rivals[3], 0.66, 30, 2, 348);
    poseKart(rivals[4], 0.648, -24, 2, 340);
    poseKart(rivals[5], 0.636, 40, 2, 332);
    poseKart(rivals[6], 0.624, -34, 2, 326);
    const ahead = pointAt(0.702, -6);
    state.projectiles.push({ x: ahead.x, y: ahead.y, vx: 500, vy: -120, life: 2, owner: 0 });
    const behind = pointAt(0.678, 26);
    state.slicks.push({ x: behind.x, y: behind.y, life: 18, owner: 3, arm: 0 });
    say('COCONUT HIT!', 3);
    state.camera = { x: player.x + 60, y: player.y - 20, zoom: 0.98 };
  } else if (name === 'finish') {
    state.phase = 'finish'; state.raceTime = 68.4;
    poseKart(player, 0.015, 6, 3, 210);
    player.finished = true; player.finishTime = 68.4; player.bestLap = 21.6; player.progress = 3.015;
    rivals.forEach((k, i) => {
      poseKart(k, 0.99 - i * 0.012, i % 2 ? 34 : -34, 3, 300 - i * 8);
      k.progress = 2.99 - i * 0.012;
      if (i < 2) { k.finished = true; k.finishTime = 70.1 + i * 1.9; }
    });
    spawnParticles(player.x, player.y - 40, 80, ['#ffd23f', '#e63b2e', '#2e9be6', '#37b24d'], 250, 1.8, 5);
    state.camera = { x: player.x, y: player.y, zoom: 0.92 };
  }
  updateStandings();
  if (name === 'race') state.karts[0].place = 3;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot); else resetRace(true);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (state.phase !== 'paused') update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- input ----
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}
const inside = (b, p) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

canvas.addEventListener('pointerdown', (event) => {
  initAudio();
  const p = canvasPos(event);
  pointer.down = true; pointer.x = p.x; pointer.y = p.y; pointer.downAt = performance.now();
  if (state.phase === 'title' && inside(BUTTONS.start, p)) { sfx.click(); resetRace(); }
  else if (state.phase === 'finish' && inside(BUTTONS.again, p)) { sfx.click(); resetRace(); }
  else if (state.phase === 'race' && inside(BUTTONS.item, p)) tryUseItem(state.karts[0]);
});
canvas.addEventListener('pointermove', (event) => {
  const p = canvasPos(event);
  pointer.x = p.x; pointer.y = p.y;
});
canvas.addEventListener('pointerup', (event) => {
  const quick = performance.now() - pointer.downAt < 200;
  pointer.down = false;
  if (quick && state.phase === 'race' && !inside(BUTTONS.item, canvasPos(event))) {
    tryUseItem(state.karts[0]);
  }
});

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  initAudio();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Enter' && state.phase === 'title') resetRace();
  else if ((event.code === 'Space' || event.code === 'KeyE') && state.phase === 'race') tryUseItem(state.karts[0]);
  else if (event.code === 'KeyR' && state.phase !== 'title') resetRace();
  else if (event.code === 'KeyP') {
    if (state.phase === 'race') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'race';
  } else if (event.code === 'KeyM') {
    state.muted = setMuted(!state.muted);
    say(state.muted ? 'MUTED' : 'SOUND ON', 1);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
window.addEventListener('blur', () => keys.clear());

// Small hook for headless play-tests; harmless in the browser.
window.__harborHustle = { state, resetRace, setupShot };
