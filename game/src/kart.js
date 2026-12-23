// Kart physics and rival brains. Arcade on purpose: grip you can feel,
// a drift that charges a boost, one spin per hit, grass that punishes.
import { RACERS, KART_RADIUS } from './config.js';
import { pointAt, surfaceAt, advanceProgress, track } from './track.js';

export const TOP_SPEED = 470;      // world units per second on asphalt
const ACCEL = 385;
const BRAKE = 520;
const REVERSE_TOP = 130;

export function makeKart(i, gridSlot) {
  const r = RACERS[i];
  // Two columns behind the line, pole on the right.
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  const back = 46 + row * 74;
  const p = pointAt(-back / track.length, col === 0 ? 40 : -40);
  return {
    i, name: r.name, color: r.color, dark: r.dark, helmet: r.helmet, skill: r.skill,
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0,
    hint: Math.floor((1 - back / track.length) * track.count),
    progress: -(back + col * 4) / track.length, lap: 1, finished: false, finishTime: 0,
    item: null, boost: 0, spin: 0, shield: 0, drift: 0, driftDir: 0, driftCharge: 0,
    surface: 'road', lane: (col === 0 ? 34 : -34), laneTimer: 2 + i,
    wobble: i * 1.7, offroad: 0, bestLap: 0, lapStart: 0, place: gridSlot + 1,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// input: { throttle:-1..1, steer:-1..1, drift:bool }
export function stepKart(k, input, dt, raceTime) {
  const surf = surfaceAt(k.x, k.y, k.hint);
  k.surface = surf.kind;
  k.hint = surf.near.index;
  k.progress = advanceProgress(k.progress, surf.near.frac);
  const newLap = Math.floor(k.progress) + 1;
  if (newLap > k.lap && raceTime > 0) {
    const lapTime = raceTime - k.lapStart;
    if (k.lapStart > 0 && (!k.bestLap || lapTime < k.bestLap)) k.bestLap = lapTime;
    k.lapStart = raceTime;
  }
  k.lap = Math.max(1, newLap);

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11 * (k.spin > 0.25 ? 1 : 0.4);
    k.speed *= Math.pow(0.12, dt);
    input = { throttle: 0, steer: 0, drift: false };
  }

  const surfaceCap = surf.kind === 'road' ? 1 : surf.kind === 'cut' ? 0.72 : 0.42;
  let top = TOP_SPEED * surfaceCap * (k.i === 0 ? 1 : k.skill);
  if (k.boost > 0) { k.boost -= dt; top *= 1.45; }
  if (k.shield > 0) k.shield -= dt;

  // Drift: hold it through a turn, charge, release for the boost.
  const turning = Math.abs(input.steer) > 0.25 && k.speed > 170;
  if (input.drift && turning && surf.kind !== 'grass') {
    if (!k.drift) { k.drift = 1; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
    k.driftCharge = Math.min(1.6, k.driftCharge + dt);
  } else if (k.drift) {
    if (k.driftCharge > 0.55) k.boost = Math.max(k.boost, 0.45 + k.driftCharge * 0.55);
    k.drift = 0; k.driftCharge = 0;
  }

  if (input.throttle > 0) k.speed += ACCEL * input.throttle * dt * (k.speed < top ? 1 : 0);
  else if (input.throttle < 0) {
    k.speed -= (k.speed > 8 ? BRAKE : ACCEL * 0.55) * dt;
    k.speed = Math.max(k.speed, -REVERSE_TOP);
  }
  // Rolling drag toward the surface cap, gentler while boosting.
  const drag = k.speed > top ? 1.9 : 0.32;
  k.speed += (clamp(k.speed, -REVERSE_TOP, top) - k.speed) * Math.min(1, drag * dt);
  if (!input.throttle && Math.abs(k.speed) < 6) k.speed = 0;

  const steerRate = 2.55 * clamp(Math.abs(k.speed) / 240, 0, 1) * (k.drift ? 1.5 : 1);
  k.angle += input.steer * steerRate * dt * (k.speed < 0 ? -1 : 1);

  // Velocity chases the nose: that lag is the slide you feel in a drift.
  const grip = k.drift ? 2.6 : 7.5;
  const tx = Math.cos(k.angle) * k.speed, ty = Math.sin(k.angle) * k.speed;
  const blend = Math.min(1, grip * dt);
  k.vx += (tx - k.vx) * blend;
  k.vy += (ty - k.vy) * blend;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.offroad = surf.kind === 'grass' ? k.offroad + dt : 0;
}

// Rival brain: chase a point up the road in a chosen lane, brake for the
// sharp stuff, wander lanes, grab items, and ease off when far ahead so
// the race stays a race (mild rubber-banding, both ways).
export function aiInput(k, dt, playerProgress, rng) {
  k.laneTimer -= dt;
  if (k.laneTimer <= 0) {
    k.laneTimer = 2.5 + rng() * 3.5;
    k.lane = (rng() * 2 - 1) * 46;
  }
  const ahead = 120 + Math.abs(k.speed) * 0.42;
  const target = pointAt(k.progress + ahead / track.length, k.lane);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = angleWrap(want - k.angle);
  const steer = clamp(diff * 2.4, -1, 1);

  // Corner speed from how much the road bends just ahead.
  const a = pointAt(k.progress + 60 / track.length, 0);
  const b = pointAt(k.progress + 260 / track.length, 0);
  const bend = Math.abs(angleWrap(b.angle - a.angle));
  let throttle = bend > 1.15 && k.speed > 295 ? -0.6 : bend > 0.8 && k.speed > 390 ? 0 : 1;
  const gap = k.progress - playerProgress;
  if (gap > 0.14) throttle = Math.min(throttle, 0.55);       // leader coasts a touch
  if (gap < -0.14 && k.boost <= 0) k.boost = 0.25;            // straggler gets a nudge
  return { throttle, steer, drift: Math.abs(diff) > 0.55 && k.speed > 305 };
}

// Kart-on-kart: soft shove apart, faster kart keeps its line.
export function collideKarts(karts) {
  for (let a = 0; a < karts.length; a++) {
    for (let b = a + 1; b < karts.length; b++) {
      const A = karts[a], B = karts[b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d = Math.hypot(dx, dy), min = KART_RADIUS * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2, ux = dx / d, uy = dy / d;
        A.x -= ux * push; A.y -= uy * push;
        B.x += ux * push; B.y += uy * push;
        const rel = (A.vx - B.vx) * ux + (A.vy - B.vy) * uy;
        if (rel > 60) { A.speed *= 0.92; B.speed *= 0.96; }
      }
    }
  }
}

export function hitKart(k) {
  if (k.shield > 0) { k.shield = 0; return 'blocked'; }
  if (k.spin > 0) return 'already';
  k.spin = 0.95;
  k.speed *= 0.25;
  return 'spun';
}
