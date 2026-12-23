// Drawing: harbour grass, asphalt with red-white curbs, karts you can tell
// apart by colour, and a HUD that reads at a glance (lap, place, item).
import { VIEW_W, VIEW_H, TRACK_HALF, TOTAL_LAPS, ITEMS, BOOST_PADS, SHORTCUT, KEYS_HELP } from './config.js';
import { track, pointAt, nearestOnTrack } from './track.js';

export const BUTTONS = {
  start: { x: VIEW_W / 2 - 150, y: 500, w: 300, h: 64, label: 'START RACE' },
  again: { x: VIEW_W / 2 - 150, y: 596, w: 300, h: 56, label: 'RACE AGAIN  (R)' },
  item: { x: VIEW_W - 196, y: VIEW_H - 128, w: 172, h: 104 },
};

// Deterministic scenery: trees and tents placed once, kept off the asphalt.
const scenery = (() => {
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const trees = [];
  for (let tries = 0; tries < 900 && trees.length < 130; tries++) {
    const x = -1750 + rnd() * 3900, y = -1250 + rnd() * 2600;
    if (nearestOnTrack(x, y).dist < TRACK_HALF + 58) continue;
    if (Math.hypot(x - 540, y + 108) < 390) continue; // keep the pond clear
    trees.push({ x, y, r: 17 + rnd() * 20, tone: rnd() });
  }
  const tents = [];
  for (const frac of [0.06, 0.3, 0.52, 0.78]) {
    const p = pointAt(frac, 215);
    tents.push({ x: p.x, y: p.y, angle: p.angle, color: ['#e63b2e', '#2e9be6', '#ffb400', '#37b24d'][tents.length] });
  }
  return { trees, tents };
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,18,28,0.55)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function fmtTime(sec) {
  if (!sec && sec !== 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawWorld(ctx, state) {
  const { camera } = state;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Grass with mowing stripes.
  ctx.fillStyle = '#4e9b47';
  ctx.fillRect(camera.x - 1150, camera.y - 780, 2300, 1560);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = Math.floor((camera.x - 1150) / 130) * 130; x < camera.x + 1150; x += 260) {
    ctx.fillRect(x, camera.y - 780, 130, 1560);
  }
  // Harbour water along the bottom, pond inside the loop.
  ctx.fillStyle = '#1f7fa8';
  ctx.fillRect(camera.x - 1150, 1180, 2300, 520);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 26; i++) {
    const wx = camera.x - 1100 + ((i * 173) % 2200), wy = 1230 + ((i * 67) % 380);
    ctx.fillRect(wx, wy, 34, 4);
  }
  ctx.fillStyle = '#2b93bd';
  ctx.beginPath(); ctx.ellipse(540, -108, 370, 212, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9c48f'; ctx.lineWidth = 10; ctx.stroke();
  text(ctx, 'HARBOR HUSTLE', 540, -110, 34, 'rgba(255,255,255,0.75)', 'center', 900);

  for (const t of scenery.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(t.x + 6, t.y + 8, t.r, t.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = t.tone > 0.5 ? '#2f7a35' : '#379145';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  for (const tent of scenery.tents) {
    ctx.save(); ctx.translate(tent.x, tent.y); ctx.rotate(tent.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-42, -24, 92, 58);
    ctx.fillStyle = tent.color; ctx.fillRect(-46, -30, 92, 58);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -3; i <= 3; i += 2) ctx.fillRect(i * 13 - 6, -30, 12, 58);
    ctx.restore();
  }

  // Dirt cut first, asphalt over its mouths.
  ctx.strokeStyle = '#a97c50'; ctx.lineWidth = SHORTCUT.half * 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(...SHORTCUT.from); ctx.lineTo(...SHORTCUT.to); ctx.stroke();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 5; ctx.setLineDash([16, 14]);
  ctx.beginPath(); ctx.moveTo(...SHORTCUT.from); ctx.lineTo(...SHORTCUT.to); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'DIRT CUT', 540, -520, 22, '#fff7e0', 'center', 900);

  // Curbs: alternating red and white chunks under the asphalt edge.
  const { samples, count } = track;
  ctx.lineCap = 'butt';
  for (let i = 0; i < count; i += 6) {
    ctx.strokeStyle = (i / 6) % 2 ? '#e8e4da' : '#d63a2f';
    ctx.lineWidth = TRACK_HALF * 2 + 22;
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) {
      const s = samples[(i + k) % count];
      if (k === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#3c4148'; ctx.lineWidth = TRACK_HALF * 2; ctx.lineJoin = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.setLineDash([34, 30]);
  ctx.beginPath();
  samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);

  drawStartLine(ctx);
  drawBoostPads(ctx, state.time);
  drawItemBoxes(ctx, state);
  for (const s of state.slicks) drawSlick(ctx, s);
  for (const p of state.projectiles) drawCoconut(ctx, p);
  drawParticles(ctx, state.particles);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, state);
  ctx.restore();
}

function drawStartLine(ctx) {
  const p = pointAt(0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const cell = 21.5;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#16181c' : '#f5f2e8';
      ctx.fillRect(-cell + row * cell, -TRACK_HALF + col * cell, cell, cell);
    }
  }
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const x = -(46 + row * 74), y = col === 0 ? 40 : -40;
    ctx.strokeRect(x - 30, y - 24, 60, 48);
  }
  ctx.restore();
  // Start gantry banner.
  const a = pointAt(0, TRACK_HALF + 26), b = pointAt(0, -TRACK_HALF - 26);
  ctx.strokeStyle = '#233044'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  const mid = pointAt(0, TRACK_HALF + 74);
  ctx.save(); ctx.translate(mid.x, mid.y); ctx.rotate(mid.angle);
  ctx.fillStyle = '#ffb400'; roundRect(ctx, -150, -24, 300, 48, 10); ctx.fill();
  text(ctx, 'HARBOR HUSTLE GP', 0, 1, 27, '#233044', 'center', 900);
  ctx.restore();
}

function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    const p = pointAt(pad.at, pad.lane);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(255,140,0,${0.85 * pulse})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-26 + i * 24, -30); ctx.lineTo(2 + i * 24, 0); ctx.lineTo(-26 + i * 24, 30);
      ctx.lineTo(-12 + i * 24, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, state) {
  for (const box of state.boxes) {
    if (box.respawn > 0) continue;
    const bob = Math.sin(state.time * 3.4 + box.spinPhase) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 26 - bob, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(state.time * 2.2 + box.spinPhase) * 0.22);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#ffe259'); grad.addColorStop(1, '#ff7518');
    ctx.fillStyle = grad;
    roundRect(ctx, -24, -24, 48, 48, 11); ctx.fill();
    ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, '?', 0, 2, 38, '#7a2d00', 'center', 900);
    ctx.restore();
  }
}

function drawSlick(ctx, s) {
  ctx.save(); ctx.translate(s.x, s.y);
  ctx.fillStyle = 'rgba(160,225,245,0.8)';
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [x, y, r] of [[-11, -4, 6], [7, 5, 8], [14, -8, 5]]) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawCoconut(ctx, p) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 12, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a24';
  ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d3717';
  for (const [x, y] of [[-5, -4], [5, -4], [0, 4]]) {
    ctx.beginPath(); ctx.arc(p.x + x, p.y + y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawKart(ctx, k, state) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 7, 30, 19, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boost > 0) {
    const flame = 26 + Math.sin(state.time * 42 + k.i) * 9;
    ctx.fillStyle = '#ff7518';
    ctx.beginPath(); ctx.moveTo(-26, -9); ctx.lineTo(-26 - flame, 0); ctx.lineTo(-26, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.moveTo(-26, -5); ctx.lineTo(-26 - flame * 0.6, 0); ctx.lineTo(-26, 5); ctx.closePath(); ctx.fill();
  }
  // Wheels, body, nose, seat, driver.
  ctx.fillStyle = '#191b1f';
  for (const [x, y] of [[16, -19], [16, 19], [-17, -20], [-17, 20]]) {
    roundRect(ctx, x - 9, y - 6, 18, 12, 4); ctx.fill();
  }
  ctx.fillStyle = k.dark;
  roundRect(ctx, -30, -17, 58, 34, 13); ctx.fill();
  ctx.fillStyle = k.color;
  roundRect(ctx, -28, -15, 54, 30, 12); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -11); ctx.lineTo(40, 0); ctx.lineTo(24, 11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, -4, -13, 30, 8, 4); ctx.fill();
  ctx.fillStyle = k.dark;
  roundRect(ctx, -34, -20, 9, 40, 4); ctx.fill(); // spoiler
  ctx.fillStyle = '#2b2f36';
  roundRect(ctx, -20, -11, 22, 22, 7); ctx.fill(); // seat
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(-8, 0, 11.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.arc(-8, 0, 11.5, -0.7, 0.7); ctx.lineTo(-8, 0); ctx.fill(); // visor stripe
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(12, 0, 9, 0, Math.PI * 2); ctx.fill();
  text(ctx, String(k.i + 1), 12, 1, 13, '#233044', 'center', 900);
  ctx.restore();

  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(183,166,242,0.95)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(183,166,242,0.18)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 40 + Math.sin(state.time * 5) * 3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  if (k.spin > 0) text(ctx, '★ ★', k.x, k.y - 44, 22, '#ffd23f', 'center', 900);
  // Name tag: yours is bigger, rivals stay readable but quiet.
  const label = k.i === 0 ? 'YOU' : k.name.toUpperCase();
  ctx.font = `800 ${k.i === 0 ? 17 : 13}px system-ui, sans-serif`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = k.i === 0 ? '#ffb400' : 'rgba(18,26,38,0.72)';
  roundRect(ctx, k.x - w / 2, k.y - 58, w, 22, 8); ctx.fill();
  text(ctx, label, k.x, k.y - 46, k.i === 0 ? 15 : 12, k.i === 0 ? '#233044' : '#fff', 'center', 900);
}

function drawMinimap(ctx, state) {
  const x0 = VIEW_W - 252, y0 = 18, w = 234, h = 150;
  ctx.fillStyle = 'rgba(14,24,36,0.78)';
  roundRect(ctx, x0, y0, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const map = (x, y) => [x0 + 14 + ((x + 1450) / 3300) * (w - 28), y0 + 12 + ((y + 900) / 2050) * (h - 24)];
  ctx.strokeStyle = '#e8e4da'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => { const [x, y] = map(s.x, s.y); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#a97c50'; ctx.lineWidth = 3; ctx.setLineDash([4, 3]);
  ctx.beginPath();
  const [sx, sy] = map(...SHORTCUT.from), [ex, ey] = map(...SHORTCUT.to);
  ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
  for (const k of state.karts) {
    const [x, y] = map(k.x, k.y);
    ctx.fillStyle = k.color;
    ctx.strokeStyle = k.i === 0 ? '#fff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = k.i === 0 ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(x, y, k.i === 0 ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  text(ctx, 'TRACK MAP', x0 + w / 2, y0 + h - 12, 12, 'rgba(255,255,255,0.75)', 'center', 800);
}

function drawHud(ctx, state) {
  const player = state.karts[0];
  // Lap + place, the two numbers that matter, top left and big.
  ctx.fillStyle = 'rgba(14,24,36,0.82)';
  roundRect(ctx, 18, 18, 252, 104, 16); ctx.fill();
  ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 38, 52, 40, '#fff', 'left', 900);
  text(ctx, `PLACE ${player.place}/8`, 38, 94, 25, '#ffd23f', 'left', 900);
  text(ctx, fmtTime(state.raceTime), 258, 94, 23, '#cfe6ff', 'right', 800);

  // Standings chips under it.
  state.standings.forEach((k, idx) => {
    const y = 140 + idx * 27;
    ctx.fillStyle = k.i === 0 ? 'rgba(255,180,0,0.92)' : 'rgba(14,24,36,0.66)';
    roundRect(ctx, 18, y, 148, 23, 7); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(36, y + 11.5, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${idx + 1}  ${k.i === 0 ? 'YOU' : k.name}`, 50, y + 12, 15,
      k.i === 0 ? '#233044' : '#fff', 'left', 800);
    if (k.finished) text(ctx, 'FIN', 158, y + 12, 12, k.i === 0 ? '#233044' : '#9fe8a8', 'right', 900);
  });

  drawMinimap(ctx, state);

  // Speed, bottom left.
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  ctx.fillStyle = 'rgba(14,24,36,0.78)';
  roundRect(ctx, 18, VIEW_H - 86, 168, 68, 14); ctx.fill();
  text(ctx, `${kmh}`, 38, VIEW_H - 52, 40, '#fff', 'left', 900);
  text(ctx, 'km/h', 118, VIEW_H - 40, 17, '#cfe6ff', 'left', 800);
  if (player.drift) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 18, VIEW_H - 108, 168, 13, 6); ctx.fill();
    ctx.fillStyle = player.driftCharge > 0.55 ? '#ff7518' : '#ffd23f';
    roundRect(ctx, 18, VIEW_H - 108, 168 * Math.min(1, player.driftCharge / 1.1), 13, 6); ctx.fill();
    text(ctx, 'DRIFT BOOST', 102, VIEW_H - 122, 14, '#ffd23f', 'center', 900);
  }
  if (player.surface === 'grass' && state.phase === 'race') {
    text(ctx, 'GRASS! SLOW', VIEW_W / 2, VIEW_H - 44, 26, '#b7f0a8', 'center', 900);
  }

  // Item slot, bottom right, clickable.
  const b = BUTTONS.item;
  ctx.fillStyle = player.item ? 'rgba(255,180,0,0.94)' : 'rgba(14,24,36,0.78)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  if (player.item) {
    const item = ITEMS[player.item];
    drawItemIcon(ctx, player.item, b.x + 42, b.y + 44, 30);
    text(ctx, item.short, b.x + 122, b.y + 36, 21, '#233044', 'center', 900);
    text(ctx, 'SPACE / CLICK', b.x + 86, b.y + 82, 15, '#7a4a00', 'center', 900);
  } else {
    text(ctx, 'NO ITEM', b.x + b.w / 2, b.y + 38, 22, 'rgba(255,255,255,0.75)', 'center', 900);
    text(ctx, 'grab a ? box', b.x + b.w / 2, b.y + 70, 16, '#cfe6ff', 'center', 700);
  }
  if (player.shield > 0) text(ctx, 'BUBBLE UP', b.x + b.w / 2, b.y - 18, 17, '#cfc2ff', 'center', 900);

  if (state.messageT > 0) {
    text(ctx, state.message, VIEW_W / 2, 92, 44, '#ffd23f', 'center', 900);
  }
  if (state.phase === 'count') {
    const n = Math.ceil(state.count);
    text(ctx, state.count > 0.15 ? String(Math.min(3, n)) : 'GO!', VIEW_W / 2, 178, 132,
      state.count > 0.15 ? '#fff' : '#7ee787', 'center', 900);
    text(ctx, 'W to go · Shift drifts · Space uses your item', VIEW_W / 2, VIEW_H - 42, 24, '#fff', 'center', 800);
  }
}

export function drawItemIcon(ctx, item, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  if (item === 'chili') {
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath(); ctx.ellipse(0, 4, r * 0.55, r * 0.95, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#37b24d';
    ctx.beginPath(); ctx.ellipse(-r * 0.42, -r * 0.72, r * 0.34, r * 0.2, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'coconut') {
    ctx.fillStyle = '#7a4a24';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d3717';
    for (const [dx, dy] of [[-0.3, -0.25], [0.3, -0.25], [0, 0.28]]) {
      ctx.beginPath(); ctx.arc(dx * r, dy * r, r * 0.17, 0, Math.PI * 2); ctx.fill();
    }
  } else if (item === 'soap') {
    ctx.fillStyle = '#a5e3f5';
    roundRect(ctx, -r * 0.85, -r * 0.5, r * 1.7, r, r * 0.45); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const [dx, dy, rr] of [[-0.4, -0.45, 0.3], [0.25, -0.6, 0.38], [0.6, -0.2, 0.26]]) {
      ctx.beginPath(); ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (item === 'bubble') {
    ctx.fillStyle = 'rgba(183,166,242,0.4)';
    ctx.strokeStyle = '#8f7fe8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.36, r * 0.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawButton(ctx, b) {
  ctx.fillStyle = '#ffb400';
  roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 27, '#233044', 'center', 900);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,20,32,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(14,24,36,0.92)';
  roundRect(ctx, VIEW_W / 2 - 380, 54, 760, 612, 24); ctx.fill();
  ctx.strokeStyle = '#ffb400'; ctx.lineWidth = 4; ctx.stroke();
  text(ctx, 'HARBOR HUSTLE', VIEW_W / 2, 118, 64, '#ffd23f', 'center', 900);
  text(ctx, 'KART CUP', VIEW_W / 2, 176, 44, '#fff', 'center', 900);
  text(ctx, '8 karts · 3 laps · items, drifts and one muddy dirt cut', VIEW_W / 2, 222, 21, '#cfe6ff', 'center', 700);
  // The four items, named, so a first look explains the boxes.
  Object.entries(ITEMS).forEach(([key, item], i) => {
    const x = VIEW_W / 2 - 270 + i * 180;
    drawItemIcon(ctx, key, x, 282, 30);
    text(ctx, item.name, x, 330, 17, '#fff', 'center', 900);
    text(ctx, item.blurb, x, 354, 13.5, '#a9c6de', 'center', 600);
  });
  KEYS_HELP.forEach(([key, what], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = VIEW_W / 2 - 345 + col * 240, y = 398 + row * 36;
    text(ctx, key, x, y, 15.5, '#ffd23f', 'left', 900);
    text(ctx, what, x, y + 17, 13.5, '#e8f2fb', 'left', 600);
  });
  drawButton(ctx, BUTTONS.start);
  text(ctx, 'or press Enter', VIEW_W / 2, 588, 16, '#a9c6de', 'center', 700);
}

function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(10,20,32,0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(14,24,36,0.94)';
  roundRect(ctx, VIEW_W / 2 - 320, 44, 640, 628, 24); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  const player = state.karts[0];
  const headline = player.place === 1 ? 'YOU WIN THE CUP!' : `FINISHED ${player.place}${['st', 'nd', 'rd'][player.place - 1] || 'th'}`;
  text(ctx, headline, VIEW_W / 2, 96, 46, player.place === 1 ? '#ffd23f' : '#fff', 'center', 900);
  text(ctx, `your time ${fmtTime(player.finishTime)} · best lap ${fmtTime(player.bestLap)}`,
    VIEW_W / 2, 140, 20, '#cfe6ff', 'center', 700);
  state.standings.forEach((k, idx) => {
    const y = 190 + idx * 48;
    ctx.fillStyle = k.i === 0 ? 'rgba(255,180,0,0.95)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, VIEW_W / 2 - 280, y - 20, 560, 40, 10); ctx.fill();
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 216, y, 13, 0, Math.PI * 2); ctx.fill();
    const ink = k.i === 0 ? '#233044' : '#fff';
    text(ctx, `${idx + 1}.`, VIEW_W / 2 - 268, y, 22, ink, 'left', 900);
    text(ctx, k.i === 0 ? 'YOU' : k.name, VIEW_W / 2 - 190, y, 22, ink, 'left', 900);
    text(ctx, k.finished ? fmtTime(k.finishTime) : `lap ${Math.min(k.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`,
      VIEW_W / 2 + 262, y, 20, ink, 'right', 800);
    if (idx === 0) text(ctx, '★', VIEW_W / 2 + 120, y, 26, '#ffd23f', 'center', 900);
  });
  drawButton(ctx, BUTTONS.again);
}

export function draw(ctx, state) {
  ctx.fillStyle = '#4e9b47';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.phase === 'finish') drawFinish(ctx, state);
    if (state.phase === 'paused') {
      ctx.fillStyle = 'rgba(10,20,32,0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 30, 72, '#fff', 'center', 900);
      text(ctx, 'P to keep racing · R to restart', VIEW_W / 2, VIEW_H / 2 + 34, 24, '#cfe6ff', 'center', 800);
    }
  }
}
