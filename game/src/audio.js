// All sound is synthesised: engine hum, countdown beeps, item noises,
// a little harbour gull now and then. No files, no network.
let ctx = null, engine = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}

export function setMuted(value) {
  muted = value;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}

export function engineSound(speedRatio, boosting) {
  if (!ctx || muted || !engine) return;
  const t = ctx.currentTime;
  engine.frequency.setTargetAtTime(58 + speedRatio * 165 + (boosting ? 34 : 0), t, 0.06);
  engineGain.gain.setTargetAtTime(0.016 + speedRatio * 0.03, t, 0.09);
}

function tone(freq, dur, type = 'square', vol = 0.05, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  countBeep: () => tone(440, 0.16, 'square', 0.055),
  goBeep: () => { tone(880, 0.42, 'square', 0.07); tone(1320, 0.42, 'triangle', 0.04); },
  pickup: () => { tone(660, 0.09, 'triangle', 0.06); tone(990, 0.13, 'triangle', 0.06, null, 0.07); },
  useItem: () => tone(520, 0.14, 'triangle', 0.05, 940),
  boost: () => tone(220, 0.5, 'sawtooth', 0.035, 880),
  hit: () => { tone(300, 0.35, 'square', 0.06, 90); tone(150, 0.4, 'triangle', 0.05, 60, 0.05); },
  rivalHit: () => tone(740, 0.12, 'triangle', 0.03, 420),
  lap: () => { tone(784, 0.12, 'triangle', 0.055); tone(1046, 0.18, 'triangle', 0.055, null, 0.1); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.26, 'triangle', 0.06, null, i * 0.15)),
  gull: () => tone(1450, 0.22, 'sine', 0.018, 980),
  click: () => tone(700, 0.06, 'triangle', 0.04),
};
