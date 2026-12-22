// Synthetic hands for the camera-free demo mode (?sim=1). The same landmarks
// that MediaPipe would give are generated here, so the real classifier and the
// real effects run unchanged.

const FINGERS = [
  // name, mcp (palm coords), length, fan
  ['index', -0.30, -0.95, 0.92, -0.10],
  ['middle', -0.10, -1.05, 1.00, 0.00],
  ['ring', 0.10, -1.00, 0.92, 0.08],
  ['pinky', 0.28, -0.88, 0.78, 0.16],
];

/** Build 21 landmarks (normalized 0..1) for one hand in a given pose. */
export function makeHand(cx, cy, scale, pose, side = 1) {
  const pts = [];
  const P = (x, y) => ({ x: cx + x * side * scale, y: cy + y * scale });
  pts[0] = P(0, 0); // wrist
  // thumb: 1 cmc, 2 mcp, 3 ip, 4 tip
  const openThumb = pose === 'open' || pose === 'index' || pose === 'peace';
  pts[1] = P(-0.40, -0.24);
  if (openThumb) {
    pts[2] = P(-0.62, -0.42);
    pts[3] = P(-0.78, -0.58);
    pts[4] = P(-0.90, -0.74);
  } else {
    pts[2] = P(-0.52, -0.38);
    pts[3] = P(-0.40, -0.50);
    pts[4] = P(-0.26, -0.56);
  }
  let idx = 5;
  for (let fi = 0; fi < FINGERS.length; fi++) {
    const [name, fx, fy, len, fan] = FINGERS[fi];
    const extended =
      pose === 'open' ||
      (pose === 'peace' && (name === 'index' || name === 'middle')) ||
      (pose === 'index' && name === 'index');
    pts[idx] = P(fx, fy);
    if (extended) {
      pts[idx + 1] = P(fx + fan * 0.35, fy - len * 0.38);
      pts[idx + 2] = P(fx + fan * 0.6, fy - len * 0.72);
      pts[idx + 3] = P(fx + fan * 0.8, fy - len * 0.98);
    } else {
      // curled: tip folds back toward the palm, closer to the wrist than the PIP
      pts[idx + 1] = P(fx + fan * 0.1, fy - 0.20);
      pts[idx + 2] = P(fx * 0.5, -0.72);
      pts[idx + 3] = P(fx * 0.32, -0.56);
    }
    idx += 4;
  }
  return pts;
}

// Demo timeline in seconds: [gesture, start, end]
export const SIM_STEPS = [
  ['blue', 0.0, 4.0],
  ['red', 4.0, 8.0],
  ['purple', 8.0, 13.0],
  ['infinity', 13.0, 17.0],
  ['domain', 17.0, 25.0],
];
export const SIM_LEN = 25.0;

/** Synthetic hands at time t (seconds since start). */
export function simHands(t) {
  const time = ((t % SIM_LEN) + SIM_LEN) % SIM_LEN;
  const step = SIM_STEPS.find(([, a, b]) => time >= a && time < b);
  if (!step) return [];
  const [gesture, a, b] = step;
  const p = (time - a) / (b - a);
  const bob = Math.sin(time * 3) * 0.015;
  switch (gesture) {
    case 'blue':
      return [{ label: 'Right', lm: makeHand(0.5, 0.78 + bob, 0.16, 'fist', 1) }];
    case 'red':
      return [{ label: 'Right', lm: makeHand(0.5, 0.82 + bob, 0.16, 'index', 1) }];
    case 'purple': {
      const gap = 0.30 - Math.min(1, p * 2.2) * 0.10;
      return [
        { label: 'Left', lm: makeHand(0.5 - gap, 0.82 + bob, 0.15, 'fist', -1) },
        { label: 'Right', lm: makeHand(0.5 + gap, 0.82 + bob, 0.15, 'index', 1) },
      ];
    }
    case 'infinity':
      return [{ label: 'Right', lm: makeHand(0.5, 0.80 + bob, 0.16, 'open', 1) }];
    case 'domain': {
      const tap = Math.sin(time * 2.2) * 0.012;
      return [
        { label: 'Left', lm: makeHand(0.34 - tap, 0.82, 0.15, 'peace', -1) },
        { label: 'Right', lm: makeHand(0.66 + tap, 0.82, 0.15, 'peace', 1) },
      ];
    }
    default:
      return [];
  }
}
