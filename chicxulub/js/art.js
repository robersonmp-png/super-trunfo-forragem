// art.js: animais e cenários desenhados por código, no mesmo traço de nanquim e aquarela dos personagens.
import { TAU, lerp, clamp } from './rig.js';
import { rng } from './rng.js';
const INK = '#2b1710';
const el = (c, x, y, rx, ry, a, f, lw = 1.8) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
const poly = (c, p, f, lw = 1.8) => { c.beginPath(); p.forEach((q, i) => i ? (q.length > 2 ? c.quadraticCurveTo(...q) : c.lineTo(...q)) : c.moveTo(...q)); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
const stroke = (c, p, col, w) => { c.beginPath(); p.forEach((q, i) => i ? (q.length > 2 ? c.quadraticCurveTo(...q) : c.lineTo(...q)) : c.moveTo(...q)); c.lineCap = c.lineJoin = 'round'; c.lineWidth = w + 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
function legs(c, xs, y, ph, len, col, w, amp) { xs.forEach((x, i) => { const s = Math.sin(ph + i * 1.7 + (i > 1 ? Math.PI : 0)) * amp; stroke(c, [[x, y], [x + s * 0.4, y + len * 0.55], [x + s, y + len]], col, w); }); }

/** Gato arrepiado, olhando para a esquerda. Origem no chão. */
export function drawCat(c, x, y, t, v = 0, s = 1) {
  const [a, b, eye] = [['#e08a3a', '#b65f1c', '#7ed957'], ['#3a3742', '#24212c', '#ffd23f'], ['#cfc8bd', '#8f877c', '#58c7f3']][v % 3];
  c.save(); c.translate(x, y); c.scale(s, s); const w = Math.sin(t * 5);
  stroke(c, [[21, -20], [36, -24, 33 + w * 2, -40], [31 + w * 3, -52, 38 + w * 4, -54]], a, 7);
  stroke(c, [[16, -14], [18, -7], [17, -2]], b, 5); stroke(c, [[-7, -14], [-6, -7], [-8, -2]], b, 5);
  poly(c, [[-18, -16], [-16, -34, 2, -38], [22, -40, 25, -20], [24, -9, 12, -10], [0, -13, -12, -9], [-20, -9, -18, -16]], a);
  c.strokeStyle = b; c.lineWidth = 3; c.lineCap = 'round'; for (const q of [-2, 6, 14]) { c.beginPath(); c.moveTo(q, -36); c.lineTo(q + 1, -27); c.stroke(); }
  stroke(c, [[20, -14], [23, -7], [21, -2]], a, 5.5); stroke(c, [[-12, -14], [-12, -7], [-14, -2]], a, 5.5);
  c.save(); c.translate(-19, -31 + w * 0.6);
  poly(c, [[-11, -6], [-13, -20], [-3, -12]], a); poly(c, [[4, -11], [12, -20], [12, -5]], a); poly(c, [[-9, -9], [-11, -16], [-5, -12]], '#f0a6a0', 0); poly(c, [[6, -11], [10.5, -16], [10.5, -8]], '#f0a6a0', 0);
  el(c, 0, 0, 14, 12.5, 0, a); el(c, -2, 5, 7.5, 5, 0, '#fff3e2', 0);
  for (const q of [-7, 4]) { el(c, q, -2, 3.7, 4.4, 0, eye, 1.4); el(c, q - 0.4, -2, 1.2, 3.5, 0, '#120a08', 0); }
  poly(c, [[-4, 2.5], [0, 2.5], [-2, 5]], '#d8646a', 1); poly(c, [[-5, 6.5], [-2, 5.5], [1, 6.5], [-0.5, 11], [-3.5, 11]], '#7c2230', 1.2); poly(c, [[-4.4, 6.6], [-3.4, 6.4], [-3.8, 9]], '#fff', 0);
  c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.9; for (const q of [-1, 1]) for (const e of [0, 3]) { c.beginPath(); c.moveTo(-2 + q * 7, 4 + e); c.lineTo(-2 + q * 19, 2 + e * 1.8); c.stroke(); }
  c.restore(); c.restore();
}
/** Cachorro correndo para a esquerda; v 0 = caramelo. */
export function drawDog(c, x, y, t, v = 0, s = 1) {
  const [a, b, m] = [['#d69a4e', '#a86c28', '#f6e2bf'], ['#6b4a36', '#46301f', '#d9b48c'], ['#f1ece2', '#6e6761', '#ffffff']][v % 3];
  c.save(); c.translate(x, y); c.scale(s, s); const ph = t * 15, hop = Math.abs(Math.sin(ph / 2)) * 4; c.translate(0, -hop);
  legs(c, [22, -13], -22, ph + 0.6, 20 + hop, b, 6, 13);
  stroke(c, [[28, -36], [42, -42, 43 + Math.sin(t * 22) * 5, -57]], a, 6.5);
  poly(c, [[-22, -40], [0, -47, 24, -42], [35, -38, 32, -24], [28, -15, 16, -20], [0, -23, -14, -17], [-28, -16, -26, -30], [-26, -37, -22, -40]], a);
  poly(c, [[-22, -22], [-12, -26, 6, -23], [-2, -18, -14, -17], [-21, -17, -22, -22]], m, 0);
  if (v === 2) { el(c, 12, -34, 9, 7, 0.2, '#4b4541', 0); el(c, -8, -38, 6, 4.5, 0, '#4b4541', 0); }
  legs(c, [27, -17], -22, ph, 20 + hop, a, 6.6, 13);
  c.save(); c.translate(-29, -47 + Math.sin(ph) * 1.4);
  stroke(c, [[8, 10], [5, 6]], '#c33', 4);
  el(c, 0, 0, 15, 13.5, 0, a); poly(c, [[-8, -3], [-24, -1, -26, 5], [-26, 10, -17, 10], [-6, 12, -3, 6]], m);
  poly(c, [[-20, 9.5], [-6, 10], [-9, 17], [-17, 16]], '#7c2230', 1.4); poly(c, [[-17, 12], [-9, 11.5], [-10, 19 + Math.sin(ph) * 2], [-15, 18]], '#f08a94', 1.2); poly(c, [[-19, 10], [-16.5, 10], [-18, 13]], '#fff', 0.7);
  el(c, -25, 2, 4, 3.2, 0, '#1c1010', 0); el(c, -7, -4, 3.4, 4, 0, '#fff', 1.3); el(c, -8, -3.6, 1.9, 2.4, 0, '#1c1010', 0); c.beginPath(); c.moveTo(-12, -10); c.lineTo(-4, -8.5); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
  poly(c, [[4, -11], [17, -15 - Math.sin(ph) * 3, 21, -3 - Math.sin(ph) * 4], [18, 6, 10, 1]], b);
  c.restore(); c.restore();
}
/** Galo voando para a esquerda. Origem no centro do corpo. */
export function drawRooster(c, x, y, t, s = 1) {
  c.save(); c.translate(x, y + Math.sin(t * 9) * 3); c.scale(s, s); const f = Math.sin(t * 17);
  for (const [i, col] of [[0, '#17555c'], [1, '#1f7a5c'], [2, '#133b5e'], [3, '#2a8f7d']]) stroke(c, [[18, -4], [36, -22 + i * 7, 42 - i * 2, -8 + i * 9 + f * 2]], col, 5.5);
  wing(c, 4, -4, f, '#8f3a16', '#5d210d');
  stroke(c, [[2, 14], [8, 22], [14, 23]], '#f0a72c', 2.6); stroke(c, [[8, 13], [15, 20], [21, 20]], '#f0a72c', 2.6);
  poly(c, [[-14, -14], [-2, -12, 14, -10], [26, -6, 20, 6], [10, 18, -6, 14], [-20, 10, -19, -4], [-18, -11, -14, -14]], '#b5471b');
  poly(c, [[-22, -24], [-10, -27, -5, -14], [2, -4, -4, 5], [-10, 10, -17, 4], [-19, -6, -22, -24]], '#eda43a');
  c.strokeStyle = '#b86c14'; c.lineWidth = 1.6; for (const q of [0, 1, 2]) { c.beginPath(); c.moveTo(-15 + q * 4, -14); c.lineTo(-13 + q * 4, 0); c.stroke(); }
  poly(c, [[-28, -33], [-31, -44, -24, -40], [-23, -49, -17, -41], [-12, -47, -11, -36], [-8, -36, -10, -29]], '#d8222a');
  el(c, -19, -28, 10, 9.5, 0, '#eda43a'); el(c, -21, -28, 5.5, 5.8, 0, '#e4483f', 0);
  poly(c, [[-27, -31], [-41, -28], [-28, -25.5]], '#f6c945'); poly(c, [[-28, -25.5], [-37, -25], [-27, -22]], '#d99c22', 1.3);
  poly(c, [[-27, -22], [-30, -12, -24, -12], [-20, -14, -22, -22]], '#d8222a', 1.4);
  el(c, -21, -30, 3.1, 3.6, 0, '#fff', 1.2); el(c, -22, -29.6, 1.6, 2, 0, '#160c0a', 0); c.beginPath(); c.moveTo(-27, -35); c.lineTo(-18, -33); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke();
  wing(c, -2, -3, f, '#d9682a', '#94380f'); c.restore();
}
function wing(c, x, y, f, a, b) { c.save(); c.translate(x, y); c.scale(1, f * 1.05 || 0.05); poly(c, [[-6, 0], [-2, -26, 12, -40], [15, -34], [21, -39], [22, -31], [29, -33], [27, -24], [34, -22], [26, -10, 13, 0], [4, 5, -6, 0]], a); c.strokeStyle = b; c.lineWidth = 2; for (const q of [0, 1, 2]) { c.beginPath(); c.moveTo(5 + q * 6, -4); c.lineTo(11 + q * 7, -26 + q * 5); c.stroke(); } c.restore(); }

/** Cristal de energia (item da Fase 1). */
export function drawCrystal(c, x, y, t) { const k = Math.cos(t * 3.4 + x * 0.01); c.save(); c.translate(x, y + Math.sin(t * 4 + x) * 2.5); c.scale(0.35 + Math.abs(k) * 0.65, 1); poly(c, [[0, -15], [10, -4], [0, 15], [-10, -4]], '#39d9ff'); poly(c, [[0, -15], [4, -4], [0, 15], [-4, -4]], '#d6fbff', 0); c.restore(); }
export function drawHeart(c, x, y, s = 1, full = true) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 10); c.bezierCurveTo(-17, -2, -11, -15, 0, -6); c.bezierCurveTo(11, -15, 17, -2, 0, 10); c.fillStyle = full ? '#f0353d' : 'rgba(20,8,10,.55)'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = full ? '#3b0a10' : 'rgba(255,255,255,.35)'; c.stroke(); if (full) { c.beginPath(); c.arc(-4.5, -4, 2.2, 0, TAU); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); } c.restore(); }

// ---------- cenários pré-desenhados ----------
const K = 1.6; // nitidez das camadas
function sheet(w, h, fn) { const s = document.createElement('canvas'); s.width = w * K; s.height = h * K; const c = s.getContext('2d'); c.scale(K, K); fn(c, w, h); s.lw = w; s.lh = h; return s; }
function ridge(c, w, base, amp, seed, col, ink, snow) { // serra que emenda nas pontas
  const r = rng(seed), n = 22, ys = []; for (let i = 0; i < n; i++) ys.push(base - amp * (0.25 + r() * 0.75) * (i % 2 ? 1 : 0.5)); ys.push(ys[0]);
  const P = []; for (let i = 0; i <= n; i++) { P.push([i / n * w, ys[i]]); if (i < n) for (let j = 1; j < 4; j++) P.push([(i + j / 4) / n * w, lerp(ys[i], ys[i + 1], j / 4) + (r() - 0.5) * amp * 0.16]); }
  c.beginPath(); c.moveTo(0, 999); P.forEach(p => c.lineTo(...p)); c.lineTo(w, 999); c.closePath(); c.fillStyle = col; c.fill(); if (ink) { c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke(); }
  if (snow) { c.strokeStyle = snow; c.lineWidth = 2; for (let i = 1; i < P.length - 1; i += 2) { c.beginPath(); c.moveTo(...P[i]); c.lineTo(P[i][0] + 7 + r() * 12, P[i][1] + 20 + r() * 34); c.stroke(); } }
}
function deadTree(c, x, y, h, r, col) {
  const br = (x, y, a, l, w, d) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, mx = (x + x2) / 2 + (r() - 0.5) * l * 0.25, my = (y + y2) / 2; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, x2, y2); c.lineWidth = w; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); if (d > 0) { const n = 2 + (r() > 0.6 ? 1 : 0); for (let i = 0; i < n; i++) br(x2, y2, a + (r() - 0.5) * 1.7, l * (0.5 + r() * 0.3), w * 0.58, d - 1); if (r() > 0.4) br(mx, my, a + (r() > 0.5 ? 0.9 : -0.9), l * 0.45, w * 0.4, d - 2); } };
  br(x, y + 4, -Math.PI / 2 + (r() - 0.5) * 0.3, h * 0.42, h * 0.085, 3);
}
function cloud(c, x, y, w, r, cols) { // nuvem macia: várias manchas em degradê
  const col = cols[(r() * cols.length) | 0];
  for (let i = 0; i < 12; i++) { const px = x + (r() - 0.5) * w, py = y + (r() - 0.5) * w * 0.12, rr = w * (0.1 + r() * 0.16); c.save(); c.translate(px, py); c.scale(1.7, 0.42); const g = c.createRadialGradient(0, 0, 0, 0, 0, rr); g.addColorStop(0, `rgba(${col})`); g.addColorStop(0.5, `rgba(${col.replace(/[\d.]+$/, m => m * 0.55)})`); g.addColorStop(1, `rgba(${col.replace(/[\d.]+$/, 0)})`); c.fillStyle = g; c.fillRect(-rr, -rr, rr * 2, rr * 2); c.restore(); }
}
function cracked(c, w, y, h, seed, base, dark, glowCol) {
  const r = rng(seed), g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]); c.fillStyle = g; c.fillRect(0, y, w, h);
  for (let i = 0; i < 170; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,220,180,.07)' : 'rgba(30,8,5,.09)'; c.beginPath(); const x = r() * w, q = r(); c.ellipse(x, y + q * h, 10 + r() * 46, 2 + q * 8, 0, 0, TAU); c.fill(); }
  const rows = 5; // placas de barro rachado em perspectiva
  const pt = {}; const at = (i, j, n) => { const k = `${((i % n) + n) % n},${j}`; if (!pt[k]) pt[k] = [(r() - 0.5) * 0.95, (r() - 0.5) * 0.7]; return pt[k]; };
  for (let j = 0; j < rows; j++) { const n = Math.round(w / 74); for (let i = -1; i <= n; i++) {
    const Y = q => y + h * Math.pow(clamp(q / rows, 0, 1), 1.55), X = q => q / n * w, p = (a, b) => { const o = at(a, b, n); return [X(a + (b % 2) * 0.5 + o[0]), Y(b + (b ? o[1] : 0))]; };
    const A = p(i, j), B = p(i + 1, j), C = p(i, j + 1);
    for (const [col, lw, dy] of glowCol ? [[glowCol, 4 + j, 0], ['#14070a', 2.4 + j * 0.7, 0], [dark, 0.8 + j * 0.35, 0]] : [[dark, 1.6 + j * 0.55, 0], ['rgba(255,225,190,.22)', 1, 2 + j * 0.4]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; for (const e of [B, C]) { c.beginPath(); c.moveTo(A[0], A[1] + dy); c.lineTo((A[0] + e[0]) / 2 + 3, (A[1] + e[1]) / 2 + dy + 1); c.lineTo(e[0], e[1] + dy); c.stroke(); } }
  } }
}
function boulder(c, x, y, s, r, a, b) { const p = []; for (let i = 0; i < 8; i++) { const an = Math.PI + i / 7 * Math.PI; p.push([x + Math.cos(an) * s * (0.8 + r() * 0.35), y + Math.sin(an) * s * (0.55 + r() * 0.35) + 2]); } poly(c, p, a, 2); poly(c, [p[1], p[2], p[3], [x - s * 0.05, y - s * 0.3], [x - s * 0.4, y - s * 0.12]], b, 0); c.strokeStyle = 'rgba(30,10,8,.55)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(...p[4]); c.lineTo(x + s * 0.12, y - s * 0.28); c.lineTo(x + s * 0.32, y); c.stroke(); }

export function buildWaste() { // Fase 1: tarde em brasa sobre a terra arrasada
  const L = {};
  L.sky = sheet(1300, 540, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, 440); g.addColorStop(0, '#4c3350'); g.addColorStop(0.35, '#a2525a'); g.addColorStop(0.7, '#ee8f55'); g.addColorStop(1, '#ffd08a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const s = c.createRadialGradient(880, 330, 10, 880, 330, 330); s.addColorStop(0, 'rgba(255,248,214,1)'); s.addColorStop(0.13, 'rgba(255,232,168,.95)'); s.addColorStop(0.16, 'rgba(255,214,140,.5)'); s.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    const r = rng(5); for (let i = 0; i < 15; i++) cloud(c, r() * w, 40 + r() * 230, 190 + r() * 260, r, ['255,196,150,.34', '110,52,72,.34', '255,226,178,.3', '78,40,66,.3']); });
  L.far = sheet(1500, 260, (c, w) => { ridge(c, w, 250, 190, 11, '#a8636a', null, 'rgba(255,205,170,.22)'); ridge(c, w, 262, 120, 29, '#8a4a57', null, 'rgba(255,190,150,.16)'); const g = c.createLinearGradient(0, 120, 0, 260); g.addColorStop(0, 'rgba(255,176,120,0)'); g.addColorStop(1, 'rgba(255,176,120,.55)'); c.fillStyle = g; c.fillRect(0, 0, w, 260); });
  L.mid = sheet(1700, 300, (c, w) => { const r = rng(77); ridge(c, w, 300, 62, 41, '#6b3a40', '#3b1c22'); for (let i = 0; i < 9; i++) deadTree(c, 70 + i * 186 + r() * 60, 285, 110 + r() * 90, r, '#3e2024'); for (let i = 0; i < 12; i++) boulder(c, 40 + r() * (w - 80), 292, 14 + r() * 24, r, '#6f4341', '#93605280'); });
  L.near = sheet(2100, 330, (c, w) => { const r = rng(91); for (let i = 0; i < 5; i++) deadTree(c, 160 + i * 420 + r() * 90, 318, 210 + r() * 80, r, '#2a1418'); for (let i = 0; i < 13; i++) boulder(c, 50 + r() * (w - 100), 324, 16 + r() * 26, r, '#7a5040', '#a97a5c'); });
  L.ground = sheet(1480, 130, (c, w) => { cracked(c, w, 0, 130, 7, ['#b97b52', '#7b472f'], '#4a2417'); c.fillStyle = '#57301f'; c.fillRect(0, 0, w, 2.4); });
  return L;
}
export function buildApocalypse() { // Fase 3: noite de fim do mundo
  const L = {};
  L.sky = sheet(1400, 540, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, 440); g.addColorStop(0, '#0d0817'); g.addColorStop(0.4, '#2b1233'); g.addColorStop(0.74, '#7c1f30'); g.addColorStop(1, '#f0692c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(15); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,240,230,${r() * 0.6})`; c.fillRect(r() * w, r() * 190, 1.6, 1.6); }
    for (let i = 0; i < 26; i++) cloud(c, r() * w, 20 + r() * 290, 220 + r() * 320, r, ['12,6,18,.6', '80,24,56,.45', '24,10,28,.6', '220,80,50,.24']); });
  L.far = sheet(1500, 280, (c, w) => { ridge(c, w, 270, 220, 61, '#3a1830', null, 'rgba(255,110,70,.18)'); ridge(c, w, 282, 130, 67, '#2a1022', null, 'rgba(255,120,70,.14)'); const r = rng(3); for (const x of [420, 1130]) { // vulcões
      poly(c, [[x - 130, 280], [x - 40, 110], [x - 20, 116], [x + 14, 108], [x + 36, 116], [x + 140, 280]], '#23101e', 0); c.strokeStyle = '#ff7a2e'; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.lineWidth = 3.4 - i * 0.5; c.beginPath(); let px = x - 12 + i * 9, py = 114; c.moveTo(px, py); for (let j = 0; j < 6; j++) c.lineTo(px += (r() - 0.45) * 26, py += 17 + r() * 12); c.stroke(); } }
    const g = c.createLinearGradient(0, 130, 0, 280); g.addColorStop(0, 'rgba(240,90,50,0)'); g.addColorStop(1, 'rgba(240,90,50,.42)'); c.fillStyle = g; c.fillRect(0, 0, w, 280); });
  L.mid = sheet(1700, 300, (c, w) => { const r = rng(83); ridge(c, w, 300, 58, 47, '#1f0c18', '#0c0509'); for (let i = 0; i < 8; i++) deadTree(c, 90 + i * 205 + r() * 60, 288, 110 + r() * 80, r, '#12070d'); for (let i = 0; i < 16; i++) boulder(c, 40 + r() * (w - 80), 294, 18 + r() * 36, r, '#331822', '#5c2b30'); });
  L.ground = sheet(1480, 130, (c, w) => { cracked(c, w, 0, 130, 19, ['#5b2c2c', '#241016'], 'rgba(255,150,60,.85)', 'rgba(255,84,30,.4)'); c.fillStyle = '#1a090c'; c.fillRect(0, 0, w, 3); });
  return L;
}
/** Desenha uma camada repetida na horizontal. */
export function tile(c, s, x, y, W) { const w = s.lw; let o = -(((x % w) + w) % w); for (; o < W; o += w) c.drawImage(s, o, y, w + 0.6, s.lh); }
