// Item boxes, the four items, projectiles and dropped soap.
// Comeback rule: the further back you are, the better the box treats you.
import { ITEM_ROWS, ITEMS } from './config.js';
import { pointAt } from './track.js';
import { hitKart } from './kart.js';

export function makeItemBoxes() {
  const boxes = [];
  for (const row of ITEM_ROWS) {
    for (const lane of row.lanes) {
      const p = pointAt(row.at, lane);
      boxes.push({ x: p.x, y: p.y, frac: row.at, lane, respawn: 0, spinPhase: Math.random() * 6 });
    }
  }
  return boxes;
}

// place 1..8. Leaders mostly get soap to defend with; the back of the
// field gets chili and coconuts, which is where the comebacks come from.
export function rollItem(place, rng) {
  const table = place <= 2
    ? [['soap', 45], ['bubble', 30], ['coconut', 15], ['chili', 10]]
    : place <= 5
      ? [['coconut', 32], ['chili', 28], ['soap', 22], ['bubble', 18]]
      : [['chili', 44], ['coconut', 34], ['bubble', 12], ['soap', 10]];
  let roll = rng() * 100;
  for (const [item, weight] of table) {
    roll -= weight;
    if (roll <= 0) return item;
  }
  return 'chili';
}

export function useItem(k, world) {
  if (!k.item || k.spin > 0) return null;
  const item = k.item;
  k.item = null;
  if (item === 'chili') k.boost = Math.max(k.boost, 1.5);
  else if (item === 'bubble') k.shield = 9;
  else if (item === 'soap') {
    world.slicks.push({
      x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34,
      life: 22, owner: k.i, arm: 0.8,
    });
  } else if (item === 'coconut') {
    world.projectiles.push({
      x: k.x + Math.cos(k.angle) * 30, y: k.y + Math.sin(k.angle) * 30,
      vx: Math.cos(k.angle) * 620 + k.vx * 0.4,
      vy: Math.sin(k.angle) * 620 + k.vy * 0.4,
      life: 2.6, owner: k.i,
    });
  }
  return item;
}

// Advance boxes, slicks and coconuts; returns event strings for sound/HUD.
export function stepItems(world, karts, dt, rng) {
  const events = [];
  for (const box of world.boxes) {
    if (box.respawn > 0) { box.respawn -= dt; continue; }
    for (const k of karts) {
      if (k.item || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 34) {
        k.item = rollItem(k.place, rng);
        box.respawn = 6;
        if (k.i === 0) events.push('pickup');
        break;
      }
    }
  }
  for (const s of world.slicks) {
    s.life -= dt; s.arm -= dt;
    if (s.arm > 0) continue;
    for (const k of karts) {
      if (k.i === s.owner && s.life > 20) continue;
      if (Math.hypot(k.x - s.x, k.y - s.y) < 30) {
        const result = hitKart(k);
        if (result !== 'already') {
          s.life = 0;
          events.push(k.i === 0 ? 'hit' : 'rivalHit');
        }
        break;
      }
    }
  }
  world.slicks = world.slicks.filter((s) => s.life > 0);

  for (const p of world.projectiles) {
    p.life -= dt;
    // Coconuts home a little on the nearest kart ahead of the thrower.
    let target = null, bestD = 340;
    for (const k of karts) {
      if (k.i === p.owner || k.finished) continue;
      const d = Math.hypot(k.x - p.x, k.y - p.y);
      if (d < bestD) { bestD = d; target = k; }
    }
    if (target) {
      const want = Math.atan2(target.y - p.y, target.x - p.x);
      const now = Math.atan2(p.vy, p.vx);
      let diff = want - now;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turn = Math.max(-2.4 * dt, Math.min(2.4 * dt, diff));
      const speed = Math.hypot(p.vx, p.vy);
      p.vx = Math.cos(now + turn) * speed;
      p.vy = Math.sin(now + turn) * speed;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (const k of karts) {
      if (k.i === p.owner) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) < 32) {
        const result = hitKart(k);
        if (result !== 'already') {
          p.life = 0;
          events.push(k.i === 0 ? 'hit' : 'rivalHit');
        }
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.life > 0);
  return events;
}

export function itemLabel(item) {
  return item ? ITEMS[item].name : 'no item';
}
