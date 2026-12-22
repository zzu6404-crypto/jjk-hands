// Colour the real hand in the camera image with the active technique's colour.
// The silhouette is built from the 21 hand landmarks (thick round bones + dots
// + palm polygon). First pass recolours pixels with 'color' blend (keeps the
// camera's brightness), second pass adds an additive glow around the hand.

const ALL_BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],            // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],            // index
  [5, 9], [9, 10], [10, 11], [11, 12],       // middle
  [9, 13], [13, 14], [14, 15], [15, 16],     // ring
  [13, 17], [17, 18], [18, 19], [19, 20],    // pinky
  [0, 17], [17, 5], [5, 0], [0, 13],         // palm fill
];
const INDEX_BONES = [[5, 6], [6, 7], [7, 8]];
const ALL_DOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
const PALM = [0, 1, 2, 5, 9, 13, 17];

function tracePath(ctx, pts, size, onlyIndex) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bones = onlyIndex ? INDEX_BONES : ALL_BONES;
  ctx.lineWidth = size * (onlyIndex ? 0.30 : 0.22);
  for (const [a, b] of bones) {
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y);
    ctx.lineTo(pts[b].x, pts[b].y);
    ctx.stroke();
  }
  const dots = onlyIndex ? [5, 6, 7, 8] : ALL_DOTS;
  for (const i of dots) {
    const r = size * ((onlyIndex && i === 8) ? 0.22 : 0.115);
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!onlyIndex) {
    ctx.beginPath();
    PALM.forEach((i, k) => {
      const p = pts[i];
      if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fill();
  }
}

/** Paint one hand (whole hand, or only the index finger) in rgb on the canvas. */
export function tintHand(ctx, hand, rgb, alpha, sc, onlyIndex) {
  if (!hand || !hand.pts || alpha <= 0.01) return;
  const pts = hand.pts;
  const size = Math.hypot(pts[0].x - pts[9].x, pts[0].y - pts[9].y) * 1.15;
  if (!(size > 4)) return;
  const col = `${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])}`;
  // 1) recolour the camera pixels of the hand, keep brightness
  ctx.save();
  ctx.globalCompositeOperation = 'color';
  ctx.globalAlpha = Math.min(1, alpha * 0.9);
  ctx.strokeStyle = `rgb(${col})`;
  ctx.fillStyle = `rgb(${col})`;
  tracePath(ctx, pts, size, onlyIndex);
  ctx.restore();
  // 2) additive glow so the hand really lights up
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alpha * 0.42);
  ctx.filter = `blur(${Math.max(2, 4 * sc)}px)`;
  ctx.strokeStyle = `rgb(${col})`;
  ctx.fillStyle = `rgb(${col})`;
  tracePath(ctx, pts, size, onlyIndex);
  ctx.restore();
}

function mix(a, b, k) {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

const C_BLUE = [60, 140, 255];
const C_RED = [255, 70, 35];
const C_VIOLET = [165, 80, 255];
const C_CYAN = [110, 235, 255];

/** Per-frame hand colouring, called from the app loop before JJKEffects.frame. */
export function applyHandTints(engine, ctx, gesture, hands, sc, dt) {
  const ts = engine.tints || (engine.tints = { blue: 0, red: 0, infinity: 0, purple: 0, domain: 0 });
  const want = {
    blue: gesture === 'blue' ? 1 : 0,
    red: gesture === 'red' ? 1 : 0,
    infinity: gesture === 'infinity' ? 1 : 0,
    purple: gesture === 'purple' ? 1 : 0,
    domain: gesture === 'domain' ? 1 : 0,
  };
  for (const k in want) {
    ts[k] += (want[k] - ts[k]) * Math.min(1, dt * 8);
    if (ts[k] < 0.02) ts[k] = 0;
  }
  const pulse = 0.86 + 0.14 * Math.sin(engine.t * 11);

  if (ts.blue > 0) {
    for (const h of hands) if (h.pose === 'fist') tintHand(ctx, h, C_BLUE, ts.blue * pulse, sc, false);
  }
  if (ts.red > 0) {
    for (const h of hands) {
      if (h.pose !== 'index') continue;
      tintHand(ctx, h, C_RED, ts.red * 0.45, sc, false);       // faint warm palm
      tintHand(ctx, h, C_RED, ts.red * pulse * 1.15, sc, true); // index finger bright red
    }
  }
  if (ts.infinity > 0) {
    for (const h of hands) if (h.pose === 'open') tintHand(ctx, h, C_CYAN, ts.infinity * pulse, sc, false);
  }
  if (ts.purple > 0) {
    const P = engine.purple;
    const charge = P ? Math.max(0, Math.min(1, P.released ? 1 : P.t / 1.9)) : 0;
    const mixK = Math.min(1, charge * 1.25);
    const releasedFade = (P && P.released) ? Math.max(0, 1 - P.relT / 1.2) : 0;
    for (const h of hands) {
      if (h.pose === 'fist') {
        // fist: blue, then turns violet while charging
        tintHand(ctx, h, mix(C_BLUE, C_VIOLET, mixK), ts.purple * (0.85 + 0.25 * releasedFade), sc, false);
      } else if (h.pose === 'index') {
        // index finger: red, then turns violet while charging
        tintHand(ctx, h, mix(C_RED, C_VIOLET, mixK), ts.purple * pulse, sc, true);
        tintHand(ctx, h, C_VIOLET, ts.purple * 0.5, sc, false);
      }
    }
  }
  if (ts.domain > 0) {
    for (const h of hands) tintHand(ctx, h, C_CYAN, ts.domain * 0.9 * pulse, sc, false);
    for (const h of hands) if (h.pose === 'peace') tintHand(ctx, h, C_VIOLET, ts.domain * 0.6, sc, true);
  }
}
