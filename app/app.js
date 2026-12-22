// JJK Hands: camera + hand tracking -> JJK techniques as live effects.
import { FilesetResolver, HandLandmarker } from './lib/vision_bundle.mjs';
import { classifyHands, classifyHand, LABELS } from './gestures.js';
import { JJKEffects } from './effects.js';
import { simHands } from './sim.js';
import { JJKSound } from './sound.js';
import { applyHandTints } from './handfx.js';

const params = new URLSearchParams(location.search);
const SIM = params.has('sim');       // synthetic hands, no camera (tests / demo)

const video = document.getElementById('cam');
const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const burstEl = document.getElementById('burst');
const guideEl = document.getElementById('guide');

let W = 0, H = 0, DPR = 1;
let landmarker = null;
let ready = false;
const engine = new JJKEffects();
const sound = new JJKSound();
let prevPurpleReleased = false;
let gesture = null, candidate = null, candidateCount = 0;
let lastBannerGesture = null, bannerUntil = 0;
let lastFrame = performance.now();
let simStart = performance.now();
let lastVideoTime = -1;

const COLORS = {
  blue: '#7cc8ff', red: '#ff7a5c', purple: '#c58bff', infinity: '#8fe9ff', domain: '#d6ecff',
};

function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.round(window.innerWidth * DPR);
  H = Math.round(window.innerHeight * DPR);
  canvas.width = W; canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

function setBanner(g) {
  if (!g) return;
  const [title, sub] = LABELS[g];
  burstEl.innerHTML = `${title}<small>${sub}</small>`;
  burstEl.style.color = COLORS[g];
  burstEl.classList.add('show');
  lastBannerGesture = g;
  bannerUntil = performance.now() + (g === 'domain' ? 5200 : 2300);
}

// A new technique starts: show the name and play its sound.
function onGestureChange(g) {
  if (!g) return;
  setBanner(g);
  if (g === 'blue') sound.blue();
  else if (g === 'red') sound.red();
  else if (g === 'infinity') sound.infinity();
  else if (g === 'domain') sound.domain();
  else if (g === 'purple') sound.purpleCharge();
}

// ---- sim helpers ----
function simDraw(t) {
  // dark room backdrop with a soft vignette
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#141a2c'); g.addColorStop(0.55, '#0b0e19'); g.addColorStop(1, '#05060b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = 'rgba(120,150,220,0.07)'; ctx.lineWidth = 1;
  const step = Math.round(64 * DPR);
  for (let x = (W * 0.5) % step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = (H * 0.5) % step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
}

function simDisplayHands(t) {
  const raw = simHands(t);
  return raw.map((h) => {
    const pts = h.lm.map((p) => ({ x: p.x * W, y: p.y * H }));
    const palm = {
      x: (pts[0].x + pts[5].x + pts[9].x + pts[13].x + pts[17].x) / 5,
      y: (pts[0].y + pts[5].y + pts[9].y + pts[13].y + pts[17].y) / 5,
    };
    return { ...h, pts, palm, index: pts[8], pose: classifyHand(h.lm) };
  });
}

// ---- camera helpers ----
function coverRect(vw, vh) {
  const scale = Math.max(W / vw, H / vh);
  const dw = vw * scale, dh = vh * scale;
  return { dw, dh, ox: (W - dw) / 2, oy: (H - dh) / 2 };
}

function drawCameraMirrored() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const { dw, dh, ox, oy } = coverRect(vw, vh);
  ctx.save();
  ctx.translate(W, 0); ctx.scale(-1, 1);
  ctx.drawImage(video, W - ox - dw, oy, dw, dh);
  ctx.restore();
  return { dw, dh, ox, oy };
}

function handToDisplay(lm, map) {
  const pts = lm.map((p) => ({ x: map.ox + (1 - p.x) * map.dw, y: map.oy + p.y * map.dh }));
  const palm = {
    x: (pts[0].x + pts[5].x + pts[9].x + pts[13].x + pts[17].x) / 5,
    y: (pts[0].y + pts[5].y + pts[9].y + pts[13].y + pts[17].y) / 5,
  };
  return { pts, palm, index: pts[8], pose: classifyHand(lm) };
}

function setStableGesture(g) {
  if (g === candidate) candidateCount++;
  else { candidate = g; candidateCount = 1; }
  if (candidateCount >= 2 && g !== gesture) {
    gesture = g;
    if (g) onGestureChange(g);
  }
}

function updateUI(now, handCount) {
  const active = gesture && LABELS[gesture] ? `${LABELS[gesture][0]} aktiv` : 'Zeige eine Handgeste';
  statusEl.textContent = SIM ? `Simulation · ${active}` : (ready ? `${active} · ${handCount} Hand/ Hände erkannt` : 'Wird geladen …');
  if (now > bannerUntil) burstEl.classList.remove('show');
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  let hands = [];
  if (SIM) {
    const t = (now - simStart) / 1000;
    simDraw(t);
    hands = simDisplayHands(t);
    const g = classifyHands(hands.map((h) => ({ lm: h.lm, label: h.label })));
    if (g !== gesture) { gesture = g; if (g) onGestureChange(g); }
  } else if (video.readyState >= 2) {
    const map = drawCameraMirrored();
    if (map && landmarker && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      try {
        const res = landmarker.detectForVideo(video, now);
        const lms = res && res.landmarks ? res.landmarks : [];
        const handed = res && res.handedness ? res.handedness : [];
        const rawHands = lms.slice(0, 2).map((lm, i) => ({
          lm,
          label: handed[i] && handed[i][0] ? handed[i][0].categoryName : (i === 0 ? 'Right' : 'Left'),
        }));
        // keep positions in display pixels and classifier input in normalized space
        lastHands = rawHands.map((h) => handToDisplay(h.lm, map));
        handFrameCache = classifyHands(rawHands);
      } catch (e) { /* ignore detector hiccups */ }
    }
    hands = lastHands;
    setStableGesture(handFrameCache === undefined ? null : handFrameCache);
  }

  // camera shake: shift the whole overlay a little
  ctx.save();
  if (engine.shake > 0.02) {
    const a = engine.shake * 10 * DPR;
    ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
  }
  // colour the real hand in the camera image (blue fist, red index, ...)
  applyHandTints(engine, ctx, gesture, hands, Math.min(W, H) / 540, dt);
  engine.frame(ctx, W, H, dt, gesture, hands, simStart);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  // Hollow Purple blast: the moment the charge releases
  const purpleReleased = !!(engine.purple && engine.purple.released);
  if (purpleReleased && !prevPurpleReleased) sound.purpleBlast();
  prevPurpleReleased = purpleReleased;
  updateUI(now, hands.length);
}

let handFrameCache = undefined;
let lastHands = [];

// guide toggle (auto-hide after a few seconds on phones)
let guideTimer = null;
function showGuide(ms) {
  guideEl.classList.remove('hidden');
  clearTimeout(guideTimer);
  if (ms) guideTimer = setTimeout(() => guideEl.classList.add('hidden'), ms);
}
document.getElementById('btnGuide').addEventListener('click', () => {
  if (guideEl.classList.contains('hidden')) showGuide(0);
  else guideEl.classList.add('hidden');
});

async function startCamera() {
  try {
    statusEl.textContent = 'Kamera wird angefragt …';
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    statusEl.textContent = 'Hand-Erkennung wird geladen …';
    const vision = await FilesetResolver.forVisionTasks('./lib/wasm');
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: './lib/hand_landmarker.task', delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.5,
    });
    try {
      landmarker = await HandLandmarker.createFromOptions(vision, opts('GPU'));
    } catch (gpuErr) {
      console.warn('GPU delegate failed, using CPU', gpuErr);
      landmarker = await HandLandmarker.createFromOptions(vision, opts('CPU'));
    }
    ready = true;
    window.__ready = true;
    statusEl.textContent = 'Zeige eine Handgeste';
    showGuide(8000);
  } catch (err) {
    console.error(err);
    statusEl.textContent = 'Fehler: ' + (err && err.message ? err.message : err);
  }
}

// Sound on/off button
const soundBtn = document.getElementById('btnSound');
soundBtn.addEventListener('click', () => {
  const nowMuted = !sound.muted;
  sound.unlock();
  sound.setMuted(nowMuted);
  soundBtn.textContent = nowMuted ? 'Ton: aus' : 'Ton: an';
  soundBtn.classList.toggle('off', nowMuted);
});

// Start overlay: one tap unlocks audio and asks for the camera.
function begin() {
  sound.unlock();
  document.getElementById('start').classList.add('hidden');
  requestAnimationFrame(loop);
  if (SIM) {
    ready = true;
    window.__ready = true;
    showGuide(6000);
    return;
  }
  startCamera();
}
document.getElementById('btnStart').addEventListener('click', begin);

// test hooks
window.__jjk = () => ({
  ready, gesture, hands: 0, sim: SIM,
  t: SIM ? (performance.now() - simStart) / 1000 : 0,
  particles: engine.rings.length + engine.sparks.length,
  soundTriggers: sound.triggers,
  audio: !!sound.ctx,
  audioState: sound.ctx ? sound.ctx.state : 'none',
  tints: engine.tints,
});
window.__JJK = { classifyHands, classifyHand, LABELS, engine, sound };
// test hook: jump to a time in the sim timeline
window.__setSimT = (t) => { simStart = performance.now() - t * 1000; };
if (SIM) begin();
