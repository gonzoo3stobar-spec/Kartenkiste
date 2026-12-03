// Fire, spark and rune effects for the life counter: canvas 2D, no image or sound assets. Every effect is short (about 2 s),
// a tap skips it, and with prefers-reduced-motion only the text shows briefly. UI text German.
//
//   play('start-fire' | 'start-runes', { text })          whole screen, the duel begins
//   play('death', { rect, rot, text })                     one panel burns down (rect = getBoundingClientRect of the panel)
//   play('win', { rect, rot, text })                       the others dim, golden sparks in the winner's panel
//   play('revive', { panels: [{ rect, rot }], text })      the fallen come back ("Neu starten")
//   deadHtml() / smoulder(box) / quench(box)               the burnt panel with skull and embers that stays until a restart
// -> Promise that resolves when the effect is over or skipped.

import { t } from './i18n.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = t => 1 - Math.pow(1 - clamp01(t), 3);

// 1-D value noise: smooth flame fronts
const NOISE = Array.from({ length: 256 }, () => Math.random());
function noise(x) {
  const i = Math.floor(x), f = x - i, a = NOISE[i & 255], b = NOISE[(i + 1) & 255];
  const s = f * f * (3 - 2 * f);
  return a + (b - a) * s;
}
const fbm = x => noise(x) * 0.6 + noise(x * 2.3 + 17) * 0.3 + noise(x * 5.1 + 41) * 0.1;

/** colour of fire by heat 0..1: dark red -> orange -> yellow -> white */
function fire(h, a = 1) {
  h = clamp01(h);
  const r = 255, g = Math.round(40 + 215 * Math.min(1, h * 1.3)), b = Math.round(h > 0.75 ? (h - 0.75) * 4 * 220 : 0);
  return `rgba(${h < 0.25 ? Math.round(120 + h * 540) : r},${h < 0.25 ? 20 : g},${b},${a})`;
}

function makeCanvas() {
  const host = document.querySelector('.life-game') || document.body;
  const r = host === document.body ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : host.getBoundingClientRect();
  const c = document.createElement('canvas');
  c.className = 'fx-canvas';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  host.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, -r.left * dpr, -r.top * dpr);   // (0, 0) = top left of the screen, like getBoundingClientRect
  return { c, ctx, W: r.left + r.width, H: r.top + r.height };
}
// everything stays inside its panel (Gonzo: "als würde es in dieser Box brennen"); tips spilling into the next panel looked cut
// off, so flames and sparks fade out over the last EDGE px at the panel's top instead of meeting a hard edge
const EDGE = 36;
const edgeFade = y => clamp01(y / EDGE);
/** draw(ctx) in the panel's own frame: (0, 0) its top left as its player sees it, y grows towards that player */
function inPanel(ctx, rect, rot, draw) {
  const { left: L, top: T, width: w, height: h } = rect;
  ctx.save();
  ctx.translate(L + w / 2, T + h / 2); if (rot) ctx.rotate(Math.PI); ctx.translate(-w / 2, -h / 2);
  draw(w, h);
  ctx.restore();
}
function clipPanel(ctx, w, h, bleed = 0) { ctx.beginPath(); rrect(ctx, 0, -bleed, w, h + bleed, 16); ctx.clip(); }

/** runs draw(t, dt) every frame for `ms`; a tap ends it early */
function run(ms, draw, { onEnd } = {}) {
  return new Promise(resolve => {
    const cv = makeCanvas();
    let t0 = 0, last = 0, raf = 0, done = false;
    const end = e => {
      if (e) { e.stopPropagation(); e.preventDefault(); }   // the skipping tap must not also count life
      if (done) return; done = true;
      cancelAnimationFrame(raf); cv.c.remove(); removeEventListener('pointerdown', end, true);
      onEnd?.(); resolve();
    };
    addEventListener('pointerdown', end, true);
    const frame = now => {
      if (!t0) { t0 = now; last = now; }
      const t = (now - t0) / ms, dt = Math.min(0.05, (now - last) / 1000); last = now;
      cv.ctx.clearRect(0, 0, cv.W, cv.H);
      draw(cv, t, dt);
      if (t >= 1) return end();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  });
}

// ---- particles ---------------------------------------------------------------------------------------------------------------
class Sparks {
  constructor({ fade = false } = {}) { this.list = []; this.fade = fade; }
  add(p) { this.list.push({ life: 1, decay: rnd(0.6, 1.4), size: rnd(1, 3), drag: 0.985, g: -40, heat: rnd(0.5, 1), ...p }); }
  step(ctx, dt) {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
      if (p.life <= 0) continue;
      const a = clamp01(p.life) * (this.fade ? edgeFade(p.y) : 1);
      if (a <= 0) continue;
      ctx.fillStyle = fire(p.heat * a + 0.1, a);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
      if (p.trail) { ctx.strokeStyle = fire(p.heat * a, a * 0.5); ctx.lineWidth = p.size * 0.7; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
    }
    this.list = this.list.filter(p => p.life > 0);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** soft flame tongues: glowing blobs that rise, shrink and cool from yellow to red (pre-drawn sprites, additive) */
const SPRITES = [];
function sprites() {
  if (SPRITES.length) return SPRITES;
  for (let k = 0; k < 8; k++) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), h = k / 7, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, fire(h, 0.9)); g.addColorStop(0.4, fire(h * 0.8, 0.45)); g.addColorStop(1, fire(h * 0.5, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    SPRITES.push(c);
  }
  return SPRITES;
}
class Flames {
  constructor({ fade = false } = {}) { this.list = []; this.fade = fade; sprites(); }
  add(p) { this.list.push({ life: 1, decay: rnd(1.1, 1.8), r: rnd(16, 34), vx: rnd(-15, 15), vy: rnd(-200, -110), wob: rnd(0, 6), ...p }); }
  step(ctx, dt, t) {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.list) {
      p.life -= p.decay * dt;
      if (p.life <= 0) continue;
      p.x += (p.vx + Math.sin(t * 9 + p.wob) * 18) * dt; p.y += p.vy * dt;
      const a = p.life, s = p.r * (0.35 + a * 0.85);
      ctx.globalAlpha = Math.min(1, a * 1.4) * (this.fade ? edgeFade(p.y - s * 0.6) : 1);
      if (ctx.globalAlpha <= 0) continue;
      ctx.drawImage(SPRITES[Math.min(7, Math.floor(a * 8))], p.x - s, p.y - s * 1.25, s * 2, s * 2.5);
    }
    ctx.globalAlpha = 1;
    this.list = this.list.filter(p => p.life > 0);
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** big glowing text; `rot` turns it for the player opposite */
function glowText(ctx, text, x, y, size, a, { rot = false, scale = 1, color = '#ffd27a', shake = 0 } = {}) {
  if (a <= 0) return;
  ctx.save();
  ctx.translate(x + rnd(-shake, shake), y + rnd(-shake, shake));
  if (rot) ctx.rotate(Math.PI);
  ctx.scale(scale, scale);
  ctx.font = `900 ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(255,120,0,.9)'; ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = color; ctx.fillText(text, 0, 0);
  ctx.shadowBlur = 0; ctx.lineWidth = Math.max(1, size / 28); ctx.strokeStyle = 'rgba(60,10,0,.85)'; ctx.strokeText(text, 0, 0);
  ctx.restore();
}

/** reduced motion: only the text, briefly */
function plainText(text, ms = 900, rect = null, rot = false) {
  return run(ms, ({ ctx, W, H }, t) => {
    const a = t < 0.2 ? t / 0.2 : t > 0.75 ? (1 - t) / 0.25 : 1;
    const r = rect || { left: 0, top: 0, width: W, height: H };
    glowText(ctx, text, r.left + r.width / 2, r.top + r.height / 2, Math.min(r.width / 5, 64), a, { rot });
  });
}

// ---- start: flames rise from the bottom, "KAMPF!" lands --------------------------------------------------------------------
function startFire(text = t('KAMPF!')) {
  const sp = new Sparks(), fl = new Flames();
  let shook = false;
  return run(2300, ({ ctx, W, H }, t, dt) => {
    const veil = t < 0.12 ? t / 0.12 : t > 0.82 ? (1 - t) / 0.18 : 1;
    ctx.fillStyle = `rgba(6,1,0,${0.78 * veil})`; ctx.fillRect(0, 0, W, H);
    // glowing bed of embers at the bottom
    const power = ease((t - 0.03) / 0.35) * (1 - ease((t - 0.62) / 0.3));
    const bed = ctx.createLinearGradient(0, H * (1 - 0.35 * power), 0, H);
    bed.addColorStop(0, 'rgba(120,20,0,0)'); bed.addColorStop(1, `rgba(255,90,10,${0.55 * power})`);
    ctx.fillStyle = bed; ctx.fillRect(0, 0, W, H);
    // flame tongues: taller while the fire is strong
    const n = Math.round(W / 16 * power) + 1, reach = H / 800;
    for (let i = 0; i < n; i++) {
      const x = rnd(-20, W + 20), tall = 0.6 + fbm(x / 70 + t * 5) * 1.1;
      fl.add({ x, y: H + rnd(0, 30), vy: -rnd(260, 520) * tall * reach * (0.5 + power), r: rnd(18, 40) * Math.min(1.6, W / 380), decay: rnd(1.2, 1.9) });
    }
    fl.step(ctx, dt, t);
    if (t < 0.85) for (let i = 0; i < 4; i++) sp.add({ x: rnd(0, W), y: H * rnd(0.75, 1), vx: rnd(-50, 50), vy: -rnd(200, 480) * reach, g: -40, trail: true, size: rnd(1, 2.4), decay: rnd(0.6, 1.1) });
    sp.step(ctx, dt);
    // the word lands when the fire stands highest
    const tw = (t - 0.36) / 0.12;
    if (tw > 0) {
      if (!shook) { shook = true; navigator.vibrate?.(60); for (let i = 0; i < 110; i++) { const a = rnd(0, Math.PI * 2), s = rnd(150, 700); sp.add({ x: W / 2, y: H / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 260, trail: true, decay: rnd(0.8, 1.6), size: rnd(1.5, 3) }); } }
      const fls = clamp01(1 - (t - 0.36) / 0.08);
      if (fls > 0) { ctx.fillStyle = `rgba(255,170,60,${0.35 * fls})`; ctx.fillRect(0, 0, W, H); }
      const scale = tw < 1 ? 2.4 - 1.4 * ease(tw) : 1;
      const al = t > 0.82 ? (1 - t) / 0.18 : clamp01(tw * 2);
      glowText(ctx, text, W / 2, H / 2, Math.min(W / 4.2, 120), al, { scale, shake: tw < 1.6 ? 6 * (1 - tw / 1.6) : 0 });
    }
  });
}

// ---- start: rune circle, rings turning against each other, ignites with a shock wave -----------------------------------------
// glyphs in the style of old runes: a stave and one to three branches, in a unit box (own shapes, no font)
const GLYPHS = [
  [[0, -1, 0, 1], [0, -1, 0.6, -0.4], [0, -0.3, 0.6, 0.3]],
  [[0, -1, 0, 1], [0, -0.2, 0.6, -0.8], [0, -0.2, -0.6, -0.8]],
  [[-0.4, -1, -0.4, 1], [0.4, -1, 0.4, 1], [-0.4, -0.6, 0.4, 0.2]],
  [[0, -1, 0, 1], [0, 0, 0.6, -0.6], [0, 0, 0.6, 0.6]],
  [[-0.5, -1, 0.5, 1], [0.5, -1, -0.5, 1]],
  [[0, -1, 0, 1], [-0.6, -0.5, 0.6, 0.5]],
  [[0, -1, 0, 1], [0, -1, 0.6, -0.6], [0.6, -0.6, 0, -0.2]],
  [[-0.5, 1, 0, -1], [0, -1, 0.5, 1], [-0.25, 0.1, 0.25, 0.1]],
  [[0, -1, 0, 1], [0, 0.2, -0.6, -0.4], [0, 0.2, 0.6, -0.4], [0, 1, 0.5, 0.5]],
  [[-0.5, -1, -0.5, 1], [-0.5, -1, 0.5, -0.3], [0.5, -0.3, -0.5, 0.4]],
  [[0, -1, 0.6, 0], [0.6, 0, 0, 1], [0, -1, -0.6, 0], [-0.6, 0, 0, 1]],
  [[0, -1, 0, 1], [0, -0.6, -0.6, -1], [0, 0.6, 0.6, 1]],
];
function runeRing(ctx, R, size, n, shown, offset) {
  for (let i = 0; i < n; i++) {
    if (i / n > shown) break;
    const a = (i / n) * Math.PI * 2, g = GLYPHS[(i * 5 + offset) % GLYPHS.length];
    ctx.save(); ctx.translate(Math.cos(a) * R, Math.sin(a) * R); ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of g) { ctx.moveTo(x1 * size * 0.6, y1 * size); ctx.lineTo(x2 * size * 0.6, y2 * size); }
    ctx.stroke(); ctx.restore();
  }
}
function circlePart(ctx, R, shown, from = -Math.PI / 2) { ctx.beginPath(); ctx.arc(0, 0, R, from, from + Math.PI * 2 * shown); ctx.stroke(); }
function ticks(ctx, R, len, n, shown) {
  ctx.beginPath();
  for (let i = 0; i < n * shown; i++) { const a = (i / n) * Math.PI * 2, l = i % 4 ? len : len * 2.2; ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a) * (R - l), Math.sin(a) * (R - l)); }
  ctx.stroke();
}
function startRunes(text = t('Das Duell beginnt')) {
  const sp = new Sparks();
  let lit = false;
  const IGN = 0.44;
  return run(2700, ({ ctx, W, H }, t, dt) => {
    const veil = t < 0.1 ? t / 0.1 : t > 0.84 ? (1 - t) / 0.16 : 1;
    ctx.fillStyle = `rgba(3,2,10,${0.82 * veil})`; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.4;
    const draw = ease(t / 0.38), heat = ease((t - IGN) / 0.12), out = t > 0.8 ? (t - 0.8) / 0.2 : 0;
    const fade = 1 - out, grow = 1 + ease(out) * 0.25 + heat * 0.04;
    // turning speed rises until the circle ignites
    // a tick calmer than first built (Gonzo 04.12.: "einen Tick langsamer"), same length
    const spin = 0.72 * (t * 2.2 + Math.pow(Math.min(t, IGN) / IGN, 3) * 3.5 + Math.max(0, t - IGN) * 6);
    const cold = [130, 160, 255], hot = [255, 150, 40];
    const mix = (k, al) => `rgba(${cold.map((c, i) => Math.round(c + (hot[i] - c) * k)).join(',')},${al})`;
    // light rays behind the circle once it burns
    if (heat > 0) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-spin * 0.3); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, len = Math.max(W, H) * (0.5 + 0.5 * heat), wd = 0.045;
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        g.addColorStop(0, `rgba(255,170,60,${0.2 * heat * fade})`); g.addColorStop(1, 'rgba(255,90,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, len, a - wd, a + wd); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.save(); ctx.translate(cx, cy); ctx.scale(grow, grow);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    // two passes: a wide soft glow, then the sharp line
    for (const pass of [0, 1]) {
      ctx.shadowBlur = pass ? 0 : 18 + heat * 16;
      ctx.shadowColor = mix(heat, 1);
      const al = (pass ? 0.95 : 0.35) * fade, lw = pass ? 1 : 3.2;
      ctx.strokeStyle = mix(heat, al);
      // outer rings + ticks turn clockwise
      ctx.save(); ctx.rotate(spin);
      ctx.lineWidth = 2.2 * lw; circlePart(ctx, R, draw); ctx.lineWidth = 1.2 * lw; circlePart(ctx, R * 0.965, draw, Math.PI / 2);
      ctx.lineWidth = 1 * lw; ticks(ctx, R * 0.95, R * 0.025, 72, draw);
      ctx.restore();
      // rune ring turns the other way
      ctx.save(); ctx.rotate(-spin * 0.7);
      ctx.lineWidth = 1.5 * lw; runeRing(ctx, R * 0.84, R * 0.05, 24, draw, 0);
      ctx.lineWidth = 1.2 * lw; circlePart(ctx, R * 0.76, draw); circlePart(ctx, R * 0.735, draw, Math.PI);
      ctx.restore();
      // eight-pointed star of two squares + inner ring, faster
      ctx.save(); ctx.rotate(spin * 1.4);
      ctx.lineWidth = 1.6 * lw;
      for (const off of [0, Math.PI / 4]) {
        ctx.beginPath();
        const k = Math.min(4, Math.floor(draw * 4.999));
        for (let i = 0; i <= k; i++) { const a = off - Math.PI / 2 + i * (Math.PI / 2); const x = Math.cos(a) * R * 0.73, y = Math.sin(a) * R * 0.73; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      ctx.lineWidth = 1.2 * lw; circlePart(ctx, R * 0.36, draw);
      ctx.lineWidth = 1.2 * lw; runeRing(ctx, R * 0.29, R * 0.035, 8, draw, 3);
      ctx.restore();
    }
    ctx.restore();
    ctx.shadowBlur = 0;
    // shock wave and burst when it ignites
    if (t >= IGN) {
      if (!lit) { lit = true; navigator.vibrate?.(55); for (let i = 0; i < 150; i++) { const a = rnd(0, Math.PI * 2), s = rnd(220, 780); sp.add({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 120, trail: true, decay: rnd(0.9, 1.7), size: rnd(1.4, 3) }); } }
      const wv = (t - IGN) / 0.3;
      if (wv < 1) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255,200,120,${0.85 * (1 - wv)})`; ctx.lineWidth = 10 * (1 - wv) + 1; ctx.shadowColor = 'rgba(255,120,0,1)'; ctx.shadowBlur = 24;
        ctx.beginPath(); ctx.arc(cx, cy, R * (1 + ease(wv) * 1.6), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      const fl = clamp01(1 - (t - IGN) / 0.08);
      if (fl > 0) { ctx.fillStyle = `rgba(255,200,120,${0.5 * fl})`; ctx.fillRect(0, 0, W, H); }
      if (t < 0.8) for (let i = 0; i < 4; i++) { const a = rnd(0, Math.PI * 2); sp.add({ x: cx + Math.cos(a) * R * grow, y: cy + Math.sin(a) * R * grow, vx: Math.cos(a + 1.4) * rnd(40, 120), vy: Math.sin(a + 1.4) * rnd(40, 120), g: -60, decay: rnd(0.8, 1.3) }); }
    }
    sp.step(ctx, dt);
    const tw = (t - IGN - 0.03) / 0.12;
    glowText(ctx, text, cx, cy, Math.min(W / (text.length * 0.55), 60), (t > 0.82 ? (1 - t) / 0.18 : clamp01(tw)), { scale: tw < 1 ? 0.7 + 0.3 * ease(tw) : 1 });
  });
}

// ---- death: the panel burns down from its bottom ------------------------------------------------------------------------------
function death({ rect, rot = false, text = t('Gefallen') }) {
  const sp = new Sparks({ fade: true }), fl = new Flames({ fade: true });
  return run(2000, ({ ctx }, t, dt) => inPanel(ctx, rect, rot, (w, h) => {
    const burn = ease(t / 0.7), tt = t * 6;
    ctx.save(); clipPanel(ctx, w, h);
    for (let x = 0; x <= w; x += 4) {
      const front = h * (1.08 - burn * 1.25) + (fbm(x / 40 + tt) - 0.5) * h * 0.18;
      if (front > h) continue;
      ctx.fillStyle = 'rgba(12,8,6,.86)'; ctx.fillRect(x, front, 5, h - front);
      const g = ctx.createLinearGradient(0, front - 14, 0, front + 6);
      g.addColorStop(0, fire(0.6, 0)); g.addColorStop(0.6, fire(0.95, 0.95)); g.addColorStop(1, fire(0.3, 0.2));
      ctx.fillStyle = g; ctx.fillRect(x, front - 14, 5, 20);
      if (Math.random() < 0.18 && t < 0.8) sp.add({ x, y: front, vx: rnd(-25, 25), vy: rnd(-160, -60), g: -50, size: rnd(1, 2.5) });
      if (Math.random() < 0.16 && t < 0.78) fl.add({ x, y: front, vy: -rnd(60, 150), r: rnd(7, 14), decay: rnd(1.8, 2.6) });
    }
    ctx.restore();
    ctx.save(); clipPanel(ctx, w, h);
    fl.step(ctx, dt, t);
    if (t > 0.3) for (let i = 0; i < 2; i++) sp.add({ x: rnd(0, w), y: rnd(0, h), vx: rnd(-15, 15), vy: rnd(-40, -10), g: 0, heat: 0.15, decay: 0.7, size: rnd(1, 2) });
    sp.step(ctx, dt);
    const tw = (t - 0.55) / 0.15;
    glowText(ctx, text, w / 2, h / 2, Math.min(w / 5, 54), (t > 0.85 ? (1 - t) / 0.15 : clamp01(tw)), { color: '#ffb59a', scale: tw < 1 ? 1.3 - 0.3 * ease(tw) : 1 });
    ctx.restore();
  }));
}

// ---- revive: the ash lifts from the bottom, a golden light runs up, "Zurück!" ----------------------------------------------------
function revive({ panels = [], text = t('Zurück!') }) {
  const sps = panels.map(() => new Sparks({ fade: true }));
  let flashed = false;
  return run(1900, ({ ctx }, t, dt) => {
    if (!flashed && t > 0.5) { flashed = true; navigator.vibrate?.(40); }
    panels.forEach(({ rect, rot }, k) => inPanel(ctx, rect, rot, (w, h) => {
      const sp = sps[k], rise = ease(t / 0.55), tt = t * 5;
      ctx.save(); clipPanel(ctx, w, h);
      for (let x = 0; x <= w; x += 4) {
        const front = h * (1.08 - rise * 1.25) + (fbm(x / 45 + tt + k * 7) - 0.5) * h * 0.15;
        if (front > 0) { ctx.fillStyle = `rgba(12,8,6,${0.86 * (1 - ease((t - 0.45) / 0.2))})`; ctx.fillRect(x, 0, 5, Math.min(h, front)); }
        if (front < -10 || front > h + 10) continue;
        const g = ctx.createLinearGradient(0, front - 6, 0, front + 22);
        g.addColorStop(0, 'rgba(255,250,220,0)'); g.addColorStop(0.3, 'rgba(255,240,190,.9)'); g.addColorStop(1, 'rgba(255,200,90,0)');
        ctx.fillStyle = g; ctx.fillRect(x, front - 6, 5, 28);
        if (Math.random() < 0.12) sp.add({ x, y: front, vx: rnd(-20, 20), vy: -rnd(90, 220), g: -30, heat: 1, size: rnd(1, 2.4), decay: rnd(0.9, 1.5) });
      }
      // a soft flash of light once the panel is free again
      const fl = clamp01(1 - Math.abs(t - 0.6) / 0.12);
      if (fl > 0) { const rg = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7); rg.addColorStop(0, `rgba(255,245,210,${0.55 * fl})`); rg.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h); }
      ctx.restore();
      ctx.save(); clipPanel(ctx, w, h);
      sp.step(ctx, dt);
      const tw = (t - 0.5) / 0.14;
      glowText(ctx, text, w / 2, h / 2, Math.min(w / 4.5, 60), (t > 0.84 ? (1 - t) / 0.16 : clamp01(tw)), { color: '#fff1c4', scale: tw < 1 ? 0.8 + 0.2 * ease(tw) : 1 });
      ctx.restore();
    }));
  });
}

const rrect = (ctx, x, y, w, h, r) => (ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h));

// ---- win: the others dim, golden fountains and a burst inside the winner's panel -------------------------------------------------
function win({ rect, rot = false, text = t('Sieg!') }) {
  const sp = new Sparks({ fade: true });
  const { left: L, top: T, width: W0, height: H0 } = rect;
  let burst = false;
  return run(2800, ({ ctx, W, H }, t, dt) => {
    const veil = t < 0.1 ? t / 0.1 : t > 0.82 ? (1 - t) / 0.18 : 1;
    ctx.fillStyle = `rgba(6,3,0,${0.55 * veil})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
    ctx.beginPath(); rrect(ctx, L, T, W0, H0, 16); ctx.fill(); ctx.restore();
    inPanel(ctx, rect, rot, (w, h) => {
      ctx.save(); ctx.strokeStyle = `rgba(255,200,90,${0.9 * veil})`; ctx.lineWidth = 4; ctx.shadowColor = 'rgba(255,150,0,1)'; ctx.shadowBlur = 24;
      ctx.beginPath(); rrect(ctx, 2, 2, w - 4, h - 4, 15); ctx.stroke(); ctx.restore();
      ctx.save(); clipPanel(ctx, w, h);
      if (t < 0.7) for (const fx0 of [w * 0.12, w * 0.88]) for (let i = 0; i < 3; i++) sp.add({ x: fx0, y: h, vx: rnd(-50, 50) + (fx0 < w / 2 ? 35 : -35), vy: -rnd(0.9, 1.45) * h, g: h * 0.9, trail: true, heat: rnd(0.75, 1), decay: rnd(0.7, 1.1), size: rnd(1.5, 3) });
      if (!burst && t > 0.25) { burst = true; navigator.vibrate?.([40, 60, 40]); for (let i = 0; i < 140; i++) { const a = rnd(0, Math.PI * 2), s = rnd(0.25, 1.1) * Math.min(w, h); sp.add({ x: w / 2, y: h / 2, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 160, trail: true, heat: rnd(0.8, 1), decay: rnd(0.6, 1.2) }); } }
      if (t < 0.8) sp.add({ x: rnd(0, w), y: -4, vx: rnd(-20, 20), vy: rnd(30, 80), g: 0, heat: rnd(0.6, 0.9), decay: 0.35, size: rnd(1.5, 3) });
      sp.step(ctx, dt);
      const tw = (t - 0.22) / 0.14;
      glowText(ctx, text, w / 2, h / 2, Math.min(w / 3.6, 96), (t > 0.84 ? (1 - t) / 0.16 : clamp01(tw)), { scale: tw < 1 ? 1.8 - 0.8 * ease(tw) : 1 + Math.sin(t * 12) * 0.015 });
      ctx.restore();
    });
  });
}

// ---- after the fire: a fallen player's panel stays burnt with a skull and a few embers until the game restarts (Gonzo 03.12.) ---
// own drawing (no WotC symbols); the panel is rotated by CSS, so the embers rise towards the top as its player sees it
const SKULL = `<svg class="skull" viewBox="0 0 100 100" aria-hidden="true">
  <defs><radialGradient id="kk-eye"><stop offset="0" stop-color="#ffd27a"/><stop offset=".45" stop-color="#ff7a1e"/><stop offset="1" stop-color="#3a0d02" stop-opacity="0"/></radialGradient></defs>
  <path d="M50 4C25 4 10 21 10 44c0 14 6 23 15 28v13c0 4 3 7 7 7h36c4 0 7-3 7-7V72c9-5 15-14 15-28C90 21 75 4 50 4z" fill="#1a100b" stroke="#c96a2a" stroke-width="3" stroke-linejoin="round"/>
  <path d="M60 6l-4 10 6 6-5 9" fill="none" stroke="#7a3a16" stroke-width="2" stroke-linecap="round"/>
  <ellipse cx="33" cy="47" rx="11" ry="12" fill="#050302"/><ellipse cx="67" cy="47" rx="11" ry="12" fill="#050302"/>
  <circle class="eye" cx="33" cy="48" r="7" fill="url(#kk-eye)"/><circle class="eye" cx="67" cy="48" r="7" fill="url(#kk-eye)"/>
  <path d="M50 59l-6 12h12z" fill="#050302"/>
  <path d="M30 79h40M38 79v12M46 79v13M54 79v13M62 79v12" stroke="#5a2a10" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;
/** the markup that sits in every panel (hidden until the panel gets the class "fallen") */
export const deadHtml = () => `<div class="lp-dead" aria-hidden="true"><canvas></canvas>${SKULL}<div class="lp-dead-t">${t('Gefallen')}</div><div class="lp-dead-r" data-dead-reason></div></div>`;
const smoulders = new Map();
let sraf = 0, slast = 0;
/** embers in a .lp-dead box; one shared loop for all fallen panels, it stops when none is left */
export function smoulder(box) {
  if (!box || smoulders.has(box) || reduced()) return;
  const c = box.querySelector('canvas');
  smoulders.set(box, { c, ctx: c.getContext('2d'), list: [], w: 0, h: 0 });
  if (!sraf) { slast = 0; sraf = requestAnimationFrame(stepSmoulder); }
}
export function quench(box) {
  const s = smoulders.get(box);
  if (s) { s.ctx.clearRect(0, 0, s.c.width, s.c.height); smoulders.delete(box); }
}
function stepSmoulder(now) {
  sraf = 0;
  const dt = slast ? Math.min(0.05, (now - slast) / 1000) : 0; slast = now;
  for (const [box, s] of smoulders) {
    if (!box.isConnected) { smoulders.delete(box); continue; }
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) continue;
    if (s.w !== w || s.h !== h) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      s.w = w; s.h = h; s.c.width = Math.round(w * dpr); s.c.height = Math.round(h * dpr); s.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (s.list.length < 24 && Math.random() < dt * 12) s.list.push({ x: rnd(0, w), y: rnd(h * 0.35, h + 4), vx: rnd(-8, 8), vy: -rnd(12, 38), life: 1, decay: rnd(0.15, 0.35), size: rnd(0.8, 2.2), ph: rnd(0, 6) });
    const ctx = s.ctx;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const p of s.list) {
      p.x += (p.vx + Math.sin(now / 700 + p.ph) * 10) * dt; p.y += p.vy * dt; p.life -= p.decay * dt;
      const a = clamp01(p.life) * edgeFade(p.y) * (0.55 + 0.45 * Math.sin(now / 110 + p.ph * 3));
      if (a <= 0) continue;
      ctx.fillStyle = fire(0.45 + 0.5 * clamp01(p.life), a);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    s.list = s.list.filter(p => p.life > 0);
  }
  if (smoulders.size) sraf = requestAnimationFrame(stepSmoulder);
}

let busy = null;
export function play(kind, opts = {}) {
  if (busy) return busy;
  const text = opts.text;
  let p;
  if (reduced()) p = plainText(text || ({ win: t('Sieg!'), death: t('Gefallen'), revive: t('Zurück!') }[kind] || t('KAMPF!')), 900, opts.rect || opts.panels?.[0]?.rect, opts.rot ?? opts.panels?.[0]?.rot);
  else if (kind === 'start-fire') p = startFire(text);
  else if (kind === 'start-runes') p = startRunes(text);
  else if (kind === 'death') p = death(opts);
  else if (kind === 'win') p = win(opts);
  else if (kind === 'revive') p = revive(opts);
  else return Promise.resolve();
  busy = p.finally(() => { busy = null; });
  return busy;
}
export const playing = () => !!busy;
