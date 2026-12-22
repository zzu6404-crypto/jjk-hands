// Hand sign detection for the JJK effects. Pure functions, easy to test.
// Landmark indices follow MediaPipe Hands: 0 wrist, 4 thumb tip, 8 index tip,
// 12 middle tip, 16 ring tip, 20 pinky tip.

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Which fingers are extended? Uses distance from wrist: tip vs. PIP joint. */
export function fingerStates(lm) {
  const wrist = lm[0];
  const ext = (tip, pip) => dist(lm[tip], wrist) > dist(lm[pip], wrist) * 1.12;
  return {
    index: ext(8, 6),
    middle: ext(12, 10),
    ring: ext(16, 14),
    pinky: ext(20, 18),
    thumb: dist(lm[4], wrist) > dist(lm[2], wrist) * 1.15,
  };
}

/** One hand: 'fist' | 'index' | 'peace' | 'open' | 'other' */
export function classifyHand(lm) {
  const f = fingerStates(lm);
  const count = (f.index ? 1 : 0) + (f.middle ? 1 : 0) + (f.ring ? 1 : 0) + (f.pinky ? 1 : 0);
  if (count === 0) return 'fist';
  if (count === 1 && f.index) return 'index';
  if (count === 2 && f.index && f.middle) return 'peace';
  if (count === 4) return 'open';
  return 'other';
}

/**
 * Classify one or two hands into a JJK technique.
 * hands: [{ lm: [21 points], label: 'Left' | 'Right' }]
 * Returns 'blue' | 'red' | 'purple' | 'infinity' | 'domain' | null
 */
export function classifyHands(hands) {
  if (!hands || !hands.length) return null;
  const poses = hands.slice(0, 2).map((h) => classifyHand(h.lm));
  if (poses.length === 2) {
    if (poses[0] === 'peace' && poses[1] === 'peace') return 'domain';
    if ((poses[0] === 'fist' && poses[1] === 'index') ||
        (poses[0] === 'index' && poses[1] === 'fist')) return 'purple';
  }
  if (poses.includes('fist')) return 'blue';
  if (poses.includes('index')) return 'red';
  if (poses.includes('open')) return 'infinity';
  return null;
}

/** German label + short subtitle for the on-screen banner. */
export const LABELS = {
  blue: ['Blue', 'Cursed Technique Lapse'],
  red: ['Red', 'Cursed Technique Reversal'],
  purple: ['Hollow Purple', 'Imaginary Technique'],
  infinity: ['Unendlichkeit', 'Infinity'],
  domain: ['Domain Expansion', 'Unlimited Void'],
};
