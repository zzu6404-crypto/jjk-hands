// Procedural JJK effects drawn on a 2D canvas with additive glow.
// All coordinates are display pixels; sizes scale with the smaller screen side.

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function makeStars() {
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({
      ang: rnd(0, TAU), rad: Math.sqrt(Math.random()), spd: rnd(0.04, 0.22),
      size: rnd(0.6, 2.2), ph: rnd(0, TAU),
    });
  }
  return stars;
}

function orb(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function spiral(ctx, x, y, r0, r1, t, turns, color, lw) {
  ctx.strokeStyle = color; ctx.lineWidth = lw;
  ctx.beginPath();
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const ang = t * turns + k * TAU * 0.85;
    const r = lerp(r0, r1, k);
    const px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function polygon(ctx, x, y, r, sides, rot) {
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = rot + (i / sides) * TAU;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class JJKEffects {
  constructor() {
    this.blue = null; this.red = null; this.inf = null;
    this.purple = null; this.domain = null;
    this.rings = [];       // shockwave rings {x,y,r,max,life,maxLife,width,color}
    this.sparks = [];      // flying sparks {x,y,vx,vy,life,maxLife,size,color}
    this.flash = 0;        // 0..1 white flash
    this.flashColor = [255, 255, 255];
    this.shake = 0;
    this.t = 0;
  }

  reset() {
    this.blue = this.red = this.inf = this.purple = this.domain = null;
    this.rings = []; this.sparks = []; this.flash = 0; this.shake = 0;
  }

  addRing(x, y, max, maxLife, width, color) {
    this.rings.push({ x, y, max, life: 0, maxLife, width, color });
  }

  addSparks(x, y, count, speedMin, speedMax, life, size, color) {
    for (let i = 0; i < count; i++) {
      const a = rnd(0, TAU), s = rnd(speedMin, speedMax);
      this.sparks.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0, maxLife: rnd(life * 0.6, life), size: rnd(size * 0.5, size), color,
      });
    }
  }

  /**
   * One frame of overlay effects.
   * gesture: 'blue'|'red'|'purple'|'infinity'|'domain'|null
   * hands: [{ pose, palm:{x,y}, index:{x,y} }] in display pixels
   */
  frame(ctx, W, H, dt, gesture, hands, startTime) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const sc = Math.min(W, H) / 540;
    const fist = hands.find((h) => h.pose === 'fist');
    const index = hands.find((h) => h.pose === 'index');
    const open = hands.find((h) => h.pose === 'open');
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

    // ---------------- BLUE: fist, energy pulls inward ----------------
    if (gesture === 'blue' && fist) {
      if (!this.blue) this.blue = { x: fist.palm.x, y: fist.palm.y, power: 0, parts: [] };
      const b = this.blue;
      b.x += (fist.palm.x - b.x) * 0.3; b.y += (fist.palm.y - b.y) * 0.3;
      b.power = clamp(b.power + dt * 2.4, 0, 1);
    } else if (this.blue) {
      this.blue.power -= dt * 2.6;
      if (this.blue.power <= 0) this.blue = null;
    }
    if (this.blue) {
      const b = this.blue, p = clamp(b.power, 0, 1);
      if (b.parts.length < 70) {
        for (let i = 0; i < 2; i++) {
          b.parts.push({ ang: rnd(0, TAU), rad: rnd(90, 250) * sc, spd: rnd(90, 230) * sc, size: rnd(1, 2.8) * sc });
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // inward spiralling particles
      for (let i = b.parts.length - 1; i >= 0; i--) {
        const q = b.parts[i];
        q.rad -= q.spd * dt; q.ang += dt * 1.6;
        if (q.rad < 16 * sc) { b.parts.splice(i, 1); continue; }
        const x = b.x + Math.cos(q.ang) * q.rad, y = b.y + Math.sin(q.ang) * q.rad;
        const a = clamp(1 - q.rad / (260 * sc), 0.15, 0.9) * p;
        ctx.strokeStyle = `rgba(140,210,255,${a})`; ctx.lineWidth = q.size;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(q.ang + 1.3) * 6 * sc, y + Math.sin(q.ang + 1.3) * 6 * sc);
        ctx.lineTo(x, y); ctx.stroke();
      }
      const R = (26 + 46 * p) * sc;
      orb(ctx, b.x, b.y, R * 2.2, [[0, 'rgba(90,170,255,0.55)'], [0.45, 'rgba(30,90,255,0.22)'], [1, 'rgba(0,0,40,0)']]);
      orb(ctx, b.x, b.y, R, [[0, 'rgba(255,255,255,0.98)'], [0.28, 'rgba(120,200,255,0.9)'], [0.62, 'rgba(20,90,255,0.6)'], [1, 'rgba(0,20,90,0)']]);
      ctx.strokeStyle = `rgba(130,200,255,${0.5 * p})`; ctx.lineWidth = 2 * sc;
      for (let k = 0; k < 2; k++) {
        const rr = R * (1.7 + 0.5 * k) + Math.sin(this.t * 5 + k) * 5 * sc;
        ctx.beginPath(); ctx.arc(b.x, b.y, rr, 0, TAU); ctx.stroke();
      }
      spiral(ctx, b.x, b.y, R * 0.3, R * 1.5, this.t * 5, 1, `rgba(150,220,255,${0.55 * p})`, 2.2 * sc);
      spiral(ctx, b.x, b.y, R * 0.2, R * 1.3, -this.t * 4, 1, `rgba(90,160,255,${0.45 * p})`, 1.8 * sc);
      ctx.restore();
    }

    // ---------------- RED: index finger, energy pushes outward ----------------
    if (gesture === 'red' && index) {
      if (!this.red) this.red = { x: index.index.x, y: index.index.y, power: 0, pulse: 0 };
      const r = this.red;
      r.x += (index.index.x - r.x) * 0.35; r.y += (index.index.y - r.y) * 0.35;
      r.power = clamp(r.power + dt * 2.8, 0, 1);
      r.pulse += dt;
      if (r.pulse > 0.24) {
        r.pulse = 0;
        const c = [255, 90, 40];
        this.addRing(r.x, r.y, rnd(120, 190) * sc, 0.55, 3 * sc, c);
        this.addSparks(r.x, r.y, 4, 160 * sc, 420 * sc, 0.5, 2.6 * sc, c);
      }
    } else if (this.red) {
      this.red.power -= dt * 3.0;
      if (this.red.power <= 0) this.red = null;
    }
    if (this.red) {
      const r = this.red, p = clamp(r.power, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const R = (20 + 28 * p) * sc * (1 + 0.06 * Math.sin(this.t * 18));
      orb(ctx, r.x, r.y, R * 2.4, [[0, 'rgba(255,110,40,0.55)'], [0.5, 'rgba(255,40,20,0.22)'], [1, 'rgba(40,0,0,0)']]);
      orb(ctx, r.x, r.y, R, [[0, 'rgba(255,255,240,1)'], [0.3, 'rgba(255,200,90,0.95)'], [0.65, 'rgba(255,70,20,0.7)'], [1, 'rgba(90,0,0,0)']]);
      ctx.strokeStyle = `rgba(255,150,80,${0.65 * p})`; ctx.lineWidth = 2.2 * sc;
      ctx.beginPath(); ctx.arc(r.x, r.y, R * 1.55 + Math.sin(this.t * 9) * 4 * sc, 0, TAU); ctx.stroke();
      ctx.restore();
    }

    // ---------------- INFINITY: open palm, rippling barrier ----------------
    if (gesture === 'infinity' && open) {
      if (!this.inf) this.inf = { x: open.palm.x, y: open.palm.y, power: 0, ripples: [], pulse: 0 };
      const f = this.inf;
      f.x += (open.palm.x - f.x) * 0.3; f.y += (open.palm.y - f.y) * 0.3;
      f.power = clamp(f.power + dt * 2.4, 0, 1);
      f.pulse += dt;
      if (f.pulse > 0.3) { f.pulse = 0; f.ripples.push({ life: 0 }); }
    } else if (this.inf) {
      this.inf.power -= dt * 2.4;
      if (this.inf.power <= 0) this.inf = null;
    }
    if (this.inf) {
      const f = this.inf, p = clamp(f.power, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = f.ripples.length - 1; i >= 0; i--) {
        const q = f.ripples[i];
        q.life += dt;
        const k = q.life / 1.25;
        if (k >= 1) { f.ripples.splice(i, 1); continue; }
        const rr = (30 + 300 * k) * sc;
        ctx.strokeStyle = `rgba(140,235,255,${(1 - k) * 0.75 * p})`;
        ctx.lineWidth = (3.2 - 2 * k) * sc;
        polygon(ctx, f.x, f.y, rr, 6, this.t * 0.6 + i);
        ctx.stroke();
        polygon(ctx, f.x, f.y, rr * 0.86, 6, -this.t * 0.4 + i);
        ctx.strokeStyle = `rgba(220,250,255,${(1 - k) * 0.35 * p})`;
        ctx.lineWidth = 1.4 * sc; ctx.stroke();
      }
      orb(ctx, f.x, f.y, 70 * sc, [[0, `rgba(150,235,255,${0.5 * p})`], [1, 'rgba(0,40,80,0)']]);
      ctx.strokeStyle = `rgba(170,240,255,${0.5 * p})`; ctx.lineWidth = 2 * sc;
      polygon(ctx, f.x, f.y, 24 * sc, 6, this.t * 1.4); ctx.stroke();
      ctx.restore();
    }

    // ---------------- HOLLOW PURPLE: fist + index finger ----------------
    if (gesture === 'purple' && fist && index) {
      const m = mid(fist.palm, index.index);
      if (!this.purple) this.purple = { t: 0, released: false, relT: 0, x: m.x, y: m.y, bx: fist.palm.x, by: fist.palm.y, ix: index.index.x, iy: index.index.y };
      const P = this.purple;
      P.bx = fist.palm.x; P.by = fist.palm.y; P.ix = index.index.x; P.iy = index.index.y;
      P.x += (m.x - P.x) * 0.3; P.y += (m.y - P.y) * 0.3;
      if (!P.released) {
        P.t += dt;
        if (P.t >= 1.9) {
          P.released = true; P.relT = 0;
          this.flash = 1; this.flashColor = [215, 170, 255]; this.shake = 1;
          const c = [190, 110, 255];
          this.addRing(P.x, P.y, Math.max(W, H) * 1.2, 0.8, 9 * sc, c);
          this.addRing(P.x, P.y, Math.max(W, H) * 0.8, 0.6, 5 * sc, [240, 210, 255]);
          this.addSparks(P.x, P.y, 150, 220 * sc, 900 * sc, 0.9, 4 * sc, c);
        }
      } else {
        P.relT += dt;
        if (P.relT > 2.0) this.purple = null;
      }
    } else if (this.purple) {
      const P = this.purple;
      if (P.released) {
        P.relT += dt;
        if (P.relT > 0.9 && gesture !== 'purple') this.purple = null;
        if (P.relT > 2.0) this.purple = null;
      } else {
        P.t -= dt * 3.5;
        if (P.t <= 0) this.purple = null;
      }
    }
    if (this.purple) {
      const P = this.purple;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (!P.released) {
        const mix = clamp(P.t / 0.9, 0, 1);
        const bx = lerp(P.bx, P.x, mix), by = lerp(P.by, P.y, mix);
        const ix = lerp(P.ix, P.x, mix), iy = lerp(P.iy, P.y, mix);
        if (mix < 1) {
          orb(ctx, bx, by, 34 * sc, [[0, 'rgba(255,255,255,0.95)'], [0.35, 'rgba(110,190,255,0.9)'], [1, 'rgba(0,30,110,0)']]);
          orb(ctx, ix, iy, 30 * sc, [[0, 'rgba(255,255,235,0.95)'], [0.35, 'rgba(255,120,50,0.9)'], [1, 'rgba(110,10,0,0)']]);
        }
        const charge = clamp((P.t - 0.9) / 1.0, 0, 1);
        const R = (18 + 84 * charge) * sc * (1 + 0.05 * Math.sin(this.t * 22));
        orb(ctx, P.x, P.y, R * 2.4, [[0, `rgba(150,70,255,${0.45 + 0.3 * charge})`], [0.5, 'rgba(80,20,180,0.2)'], [1, 'rgba(20,0,40,0)']]);
        orb(ctx, P.x, P.y, R, [[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(230,190,255,0.95)'], [0.55, 'rgba(140,70,255,0.75)'], [1, 'rgba(40,0,110,0)']]);
        spiral(ctx, P.x, P.y, R * 0.3, R * 1.7, this.t * (6 + 8 * charge), 1, `rgba(210,160,255,${0.4 + 0.4 * charge})`, 2.4 * sc);
        spiral(ctx, P.x, P.y, R * 0.25, R * 1.5, -this.t * (5 + 7 * charge), 1, `rgba(150,90,255,${0.35 + 0.35 * charge})`, 2 * sc);
        if (charge > 0.3) {
          ctx.fillStyle = `rgba(110,40,220,${0.14 * charge})`;
          ctx.fillRect(-W, -H, W * 3, H * 3);
        }
      } else {
        const k = clamp(P.relT / 0.9, 0, 1);
        const rr = k * Math.max(W, H) * 1.1;
        ctx.strokeStyle = `rgba(200,140,255,${(1 - k) * 0.9})`; ctx.lineWidth = (10 - 7 * k) * sc;
        ctx.beginPath(); ctx.arc(P.x, P.y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(255,230,255,${(1 - k) * 0.8})`; ctx.lineWidth = (4 - 2 * k) * sc;
        ctx.beginPath(); ctx.arc(P.x, P.y, rr * 0.78, 0, TAU); ctx.stroke();
        if (k < 0.5) {
          orb(ctx, P.x, P.y, (120 + 260 * k) * sc * 2.2, [[0, `rgba(255,240,255,${0.85 * (1 - k * 2)})`], [0.4, `rgba(170,90,255,${0.5 * (1 - k * 2)})`], [1, 'rgba(40,0,90,0)']]);
        }
      }
      ctx.restore();
    }

    // ---------------- DOMAIN EXPANSION: both hands, peace sign ----------------
    if (gesture === 'domain') {
      if (!this.domain) {
        this.domain = { t: 0, stars: makeStars(), cx: W / 2, cy: H * 0.5 };
        this.flash = 0.9; this.flashColor = [190, 225, 255];
      }
    }
    if (this.domain) {
      const D = this.domain;
      D.t += dt;
      if (D.t > 1.0 && gesture !== 'domain') D.t += dt * 4;
      if (D.t > 6.6) {
        this.domain = null;
      } else {
        const dur = 6.6;
        const fin = clamp(D.t / 0.4, 0, 1);
        const fout = clamp((dur - D.t) / 0.7, 0, 1);
        const vis = fin * fout;
        const cx = D.cx, cy = D.cy, maxR = Math.hypot(W, H) * 0.62;
        ctx.save();
        // dark veil
        ctx.fillStyle = `rgba(3,5,14,${0.82 * vis})`;
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        // deep blue core glow
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
        g.addColorStop(0, `rgba(130,190,255,${0.30 * vis})`);
        g.addColorStop(0.35, `rgba(50,100,220,${0.16 * vis})`);
        g.addColorStop(1, 'rgba(0,0,20,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // starfield flowing outward
        for (const s of D.stars) {
          const rad = ((s.rad + D.t * s.spd) % 1) * maxR;
          const x = cx + Math.cos(s.ang) * rad, y = cy + Math.sin(s.ang) * rad;
          const tw = 0.45 + 0.55 * Math.pow(Math.sin(D.t * 2.6 + s.ph), 2);
          const a = vis * tw * clamp(rad / (60 * sc), 0.15, 1);
          ctx.fillStyle = `rgba(200,235,255,${a})`;
          const sz = s.size * sc * (0.6 + rad / maxR);
          ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
        }
        // expanding rings
        for (let i = 0; i < 7; i++) {
          const k = ((D.t * 0.42 + i / 7) % 1);
          const rr = k * maxR;
          const a = (1 - k) * vis;
          ctx.strokeStyle = `rgba(160,220,255,${a * 0.8})`;
          ctx.lineWidth = (1.5 + 4 * (1 - k)) * sc;
          ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
        }
        // sigil: rotating circles, spokes and triangles
        const rot = D.t * 0.55;
        ctx.strokeStyle = `rgba(190,230,255,${0.75 * vis})`;
        ctx.lineWidth = 2.4 * sc;
        ctx.beginPath(); ctx.arc(cx, cy, 120 * sc, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 154 * sc, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1.6 * sc;
        for (let i = 0; i < 8; i++) {
          const a = rot + (i / 8) * TAU;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 120 * sc, cy + Math.sin(a) * 120 * sc);
          ctx.lineTo(cx + Math.cos(a) * 154 * sc, cy + Math.sin(a) * 154 * sc);
          ctx.stroke();
        }
        polygon(ctx, cx, cy, 132 * sc, 3, -rot * 0.7); ctx.stroke();
        polygon(ctx, cx, cy, 132 * sc, 3, -rot * 0.7 + Math.PI); ctx.stroke();
        polygon(ctx, cx, cy, 210 * sc, 6, rot * 0.35);
        ctx.strokeStyle = `rgba(140,200,255,${0.35 * vis})`; ctx.stroke();
        // pillar of light
        const flick = 0.75 + 0.25 * Math.sin(D.t * 31);
        const pg = ctx.createLinearGradient(cx - W * 0.09, 0, cx + W * 0.09, 0);
        pg.addColorStop(0, 'rgba(160,210,255,0)');
        pg.addColorStop(0.5, `rgba(210,235,255,${0.30 * vis * flick})`);
        pg.addColorStop(1, 'rgba(160,210,255,0)');
        ctx.fillStyle = pg; ctx.fillRect(cx - W * 0.09, 0, W * 0.18, H);
        // kanji title
        ctx.globalCompositeOperation = 'source-over';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const ta = clamp((D.t - 0.35) / 0.5, 0, 1) * fout;
        ctx.font = `900 ${Math.round(64 * sc)}px system-ui, "Noto Sans JP", "Noto Sans CJK JP", sans-serif`;
        ctx.shadowColor = 'rgba(120,190,255,0.9)'; ctx.shadowBlur = 26 * sc;
        ctx.fillStyle = `rgba(235,245,255,${ta})`;
        ctx.fillText('領域展開', cx, cy - 165 * sc);
        ctx.font = `700 ${Math.round(22 * sc)}px system-ui, sans-serif`;
        ctx.shadowBlur = 14 * sc;
        ctx.fillStyle = `rgba(190,225,255,${ta * 0.95})`;
        ctx.fillText('M U R Y Ō K U   S O R A  ·  U N L I M I T E D   V O I D', cx, cy + 190 * sc);
        ctx.restore();
      }
    }

    // ---------------- shared particles: rings and sparks ----------------
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += dt;
      const k = r.life / r.maxLife;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      const rr = r.max * (1 - Math.pow(1 - k, 2));
      ctx.strokeStyle = `rgba(${r.color[0]},${r.color[1]},${r.color[2]},${(1 - k) * 0.85})`;
      ctx.lineWidth = r.width * (1 - k * 0.7);
      ctx.beginPath(); ctx.arc(r.x, r.y, rr, 0, TAU); ctx.stroke();
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) { this.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= 0.96; s.vy *= 0.96;
      const k = s.life / s.maxLife;
      ctx.strokeStyle = `rgba(${s.color[0]},${s.color[1]},${s.color[2]},${1 - k})`;
      ctx.lineWidth = s.size;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
      ctx.stroke();
    }
    ctx.restore();

    // flash + shake decay
    if (this.flash > 0) {
      const a = this.flash * 0.85;
      ctx.fillStyle = `rgba(${this.flashColor[0]},${this.flashColor[1]},${this.flashColor[2]},${a})`;
      ctx.fillRect(0, 0, W, H);
      this.flash = Math.max(0, this.flash - dt * 2.6);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    // shake is applied by the caller next frame via this.shake
  }
}
