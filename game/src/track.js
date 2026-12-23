// The circuit: a closed Catmull-Rom spline sampled once, then every query
// the race needs (nearest point, lap progress, off-track, the dirt cut).
import { TRACK_POINTS, TRACK_HALF, SHORTCUT } from './config.js';

const SAMPLES_PER_SEG = 42;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = TRACK_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n], p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n], p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEG; s++) pts.push(catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEG));
  }
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    let dx = nx - px, dy = ny - py;
    const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
    return { x, y, dx, dy, angle: Math.atan2(dy, dx) };
  });
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, count: samples.length, length };
}

export const track = buildTrack();

// Point at a lap fraction (0 = start line), offset sideways by `lane`.
export function pointAt(frac, lane = 0) {
  const f = ((frac % 1) + 1) % 1;
  const s = track.samples[Math.floor(f * track.count) % track.count];
  return { x: s.x - s.dy * lane, y: s.y + s.dx * lane, angle: s.angle, dx: s.dx, dy: s.dy };
}

// Nearest centre-line sample to (x, y), searching near a hint index first
// so a kart on the dirt cut does not snap to the wrong leg of the hairpin.
export function nearestOnTrack(x, y, hint = -1) {
  const { samples, count } = track;
  let best = -1, bestD = Infinity;
  const scan = (i) => {
    const s = samples[((i % count) + count) % count];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = ((i % count) + count) % count; }
  };
  if (hint >= 0) {
    for (let k = -70; k <= 130; k++) scan(hint + k);
    if (bestD < (TRACK_HALF + 90) ** 2) return finish(best, bestD, x, y);
  }
  for (let i = 0; i < count; i += 3) scan(i);
  const coarse = best;
  for (let k = -4; k <= 4; k++) scan(coarse + k);
  return finish(best, bestD, x, y);
}

function finish(index, distSq, x, y) {
  const s = track.samples[index];
  const side = (x - s.x) * -s.dy + (y - s.y) * s.dx; // signed lane offset
  return { index, frac: index / track.count, dist: Math.sqrt(distSq), side, sample: s };
}

// Distance to the dirt-cut segment, and how far along it (0..1).
export function shortcutInfo(x, y) {
  const [ax, ay] = SHORTCUT.from, [bx, by] = SHORTCUT.to;
  const vx = bx - ax, vy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
  const px = ax + vx * t, py = ay + vy * t;
  return { t, dist: Math.hypot(x - px, y - py), onCut: Math.hypot(x - px, y - py) < SHORTCUT.half };
}

// Surface under a kart: 'road' | 'cut' | 'grass'. Grass is slow, the cut
// is middling, asphalt is full speed.
export function surfaceAt(x, y, hint = -1) {
  const near = nearestOnTrack(x, y, hint);
  if (near.dist <= TRACK_HALF) return { kind: 'road', near };
  if (shortcutInfo(x, y).onCut) return { kind: 'cut', near };
  return { kind: 'grass', near };
}

// Unwrapped race progress in lap units. `prev` keeps it continuous across
// the start line and across the dirt cut's jump.
export function advanceProgress(prev, frac) {
  let delta = frac - (prev % 1);
  if (delta > 0.5) delta -= 1;
  if (delta < -0.5) delta += 1;
  // Driving backwards over the line should not farm laps.
  return prev + Math.max(-0.02, delta);
}
