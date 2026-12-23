// fx.js: partículas, clarões, anéis, textos de impacto e tremor de tela.
import { TAU, clamp } from './rig.js';
const rnd = (a, b) => a + Math.random() * (b - a);
const glowCache = {};
/** Bola de luz pré-desenhada; col em 'r,g,b'. */
export function glow(col) {
  if (glowCache[col]) return glowCache[col];
  const s = document.createElement('canvas'); s.width = s.height = 128;
  const c = s.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, `rgba(${col},.95)`); g.addColorStop(0.55, `rgba(${col},.32)`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 128, 128); return glowCache[col] = s;
}
let puff = null;
function smokeSprite() {
  if (puff) return puff; puff = {};
  for (const [n, col] of [['dark', '48,38,40'], ['dust', '176,136,104'], ['white', '235,232,226'], ['pink', '214,120,190']]) {
    const s = document.createElement('canvas'); s.width = s.height = 96; const c = s.getContext('2d');
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU * 3.7, r = 8 + (i * 37 % 20), x = 48 + Math.cos(a) * r, y = 48 + Math.sin(a) * r, g = c.createRadialGradient(x, y, 0, x, y, 24); g.addColorStop(0, `rgba(${col},.34)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, 96, 96); }
    puff[n] = s;
  }
  return puff;
}
export class FX {
  constructor() { this.p = []; this.shake = 0; this.flash = 0; this.flashCol = '255,255,255'; }
  clear() { this.p.length = 0; this.shake = 0; this.flash = 0; }
  add(o) { if (this.p.length > 420) this.p.shift(); o.t = 0; this.p.push(o); }
  kick(n) { this.shake = Math.max(this.shake, n); }
  light(a, col = '255,255,255') { this.flash = Math.max(this.flash, a); this.flashCol = col; }
  spark(x, y, n = 10, col = '255,200,90', sp = 320, size = 5) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(sp * 0.25, sp); this.add({ k: 's', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 500, l: rnd(0.2, 0.55), r: size, col }); } }
  smoke(x, y, n = 5, kind = 'dark', r = 26, up = 40) { for (let i = 0; i < n; i++) this.add({ k: 'm', x: x + rnd(-r, r) * 0.6, y: y + rnd(-r, r) * 0.4, vx: rnd(-34, 34), vy: -rnd(up * 0.3, up), g: 0, l: rnd(0.5, 1.2), r: rnd(r * 0.7, r * 1.3), kind, a0: rnd(0, TAU) }); }
  dust(x, y, n = 4) { this.smoke(x, y, n, 'dust', 14, 26); }
  rocks(x, y, n = 8, sp = 260, size = 9) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(sp * 0.3, sp); this.add({ k: 'r', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 700, l: rnd(0.6, 1.2), r: rnd(size * 0.4, size), a0: rnd(0, TAU), va: rnd(-9, 9) }); } }
  ring(x, y, r = 80, col = '255,230,170', l = 0.4, w = 8, flat = 1) { this.add({ k: 'o', x, y, vx: 0, vy: 0, g: 0, l, r, col, w, flat }); }
  boom(x, y, r = 60, col = '255,160,60') { this.add({ k: 'g', x, y, vx: 0, vy: 0, g: 0, l: 0.3, r: r * 2.2, col }); this.ring(x, y, r * 1.5, col, 0.4, r * 0.16); this.spark(x, y, clamp(r / 4, 6, 26) | 0, col, r * 6, 5); this.smoke(x, y, clamp(r / 11, 3, 9) | 0, 'dark', r * 0.55); }
  text(x, y, s, col = '#ffd84a', size = 26, l = 0.8) { this.add({ k: 't', x, y, vx: 0, vy: -46, g: 0, l, s, col, size }); }
  ember(x, y, col = '255,140,60', r = 5, vx = 0, vy = -40, l = 1) { this.add({ k: 's', x, y, vx, vy, g: 0, l, r, col }); }
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 34); this.flash = Math.max(0, this.flash - dt * 2.6);
    for (let i = this.p.length - 1; i >= 0; i--) { const q = this.p[i]; q.t += dt; if (q.t >= q.l) { this.p.splice(i, 1); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  }
  offset() { return this.shake > 0.2 ? [rnd(-1, 1) * this.shake, rnd(-1, 1) * this.shake] : [0, 0]; }
  draw(c, ox = 0) {
    const S = smokeSprite();
    for (const q of this.p) {
      const k = q.t / q.l, x = q.x - ox;
      if (q.k === 'm') { c.globalAlpha = (1 - k) * 0.85; const r = q.r * (0.6 + k * 1.1); c.save(); c.translate(x, q.y); c.rotate(q.a0 + k); c.drawImage(S[q.kind], -r, -r, r * 2, r * 2); c.restore(); }
      else if (q.k === 'r') { c.globalAlpha = Math.min(1, (1 - k) * 3); c.save(); c.translate(x, q.y); c.rotate(q.a0 + q.va * q.t); c.beginPath(); c.moveTo(-q.r, -q.r * 0.3); c.lineTo(-q.r * 0.2, -q.r); c.lineTo(q.r, -q.r * 0.5); c.lineTo(q.r * 0.8, q.r * 0.7); c.lineTo(-q.r * 0.4, q.r * 0.9); c.closePath(); c.fillStyle = '#57443c'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#1e1210'; c.stroke(); c.restore(); }
    }
    c.globalCompositeOperation = 'lighter';
    for (const q of this.p) {
      const k = q.t / q.l, x = q.x - ox;
      if (q.k === 's') { c.globalAlpha = 1 - k; const r = q.r * (1.6 - k); c.drawImage(glow(q.col), x - r * 1.6, q.y - r * 1.6, r * 3.2, r * 3.2); }
      else if (q.k === 'g') { c.globalAlpha = 1 - k; const r = q.r * (0.5 + k * 0.6); c.drawImage(glow(q.col), x - r, q.y - r, r * 2, r * 2); }
      else if (q.k === 'o') { c.globalAlpha = 1 - k; c.beginPath(); const r = q.r * (1 - (1 - k) ** 3); c.ellipse(x, q.y, r, r * q.flat, 0, 0, TAU); c.lineWidth = q.w * (1 - k) + 0.5; c.strokeStyle = `rgb(${q.col})`; c.stroke(); }
    }
    c.globalCompositeOperation = 'source-over';
    for (const q of this.p) if (q.k === 't') {
      const k = q.t / q.l, s = k < 0.15 ? 0.6 + k * 4 : 1.2 - Math.min(0.2, (k - 0.15) * 0.6);
      c.globalAlpha = Math.min(1, (1 - k) * 2.4); c.save(); c.translate(x0(q, ox), q.y); c.scale(s, s); c.rotate(-0.06);
      c.font = `${q.size}px Bangers, Impact, sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = q.size * 0.24; c.strokeStyle = '#1d0d12'; c.strokeText(q.s, 0, 0); c.fillStyle = q.col; c.fillText(q.s, 0, 0); c.restore();
    }
    c.globalAlpha = 1;
  }
  overlay(c, w, h) { if (this.flash > 0.01) { c.globalAlpha = Math.min(1, this.flash); c.fillStyle = `rgb(${this.flashCol})`; c.fillRect(0, 0, w, h); c.globalAlpha = 1; } }
}
const x0 = (q, ox) => q.x - ox;
