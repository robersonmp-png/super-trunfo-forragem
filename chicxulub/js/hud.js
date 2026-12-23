// hud.js: barras, textos e efeitos de tela comuns às fases.
import { TAU, clamp } from './rig.js';
import { glow } from './fx.js';
export const F_T = 'Bangers, Impact, sans-serif', F_U = '"Baloo 2", system-ui, sans-serif';
export function texto(c, s, x, y, tam, cor = '#fff', { al = 'left', borda = '#1d0d12', f = F_T, g = 0.22, peso = '' } = {}) { c.font = `${peso} ${tam}px ${f}`; c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (g) { c.lineWidth = tam * g; c.strokeStyle = borda; c.strokeText(s, x, y); } c.fillStyle = cor; c.fillText(s, x, y); }
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
/** Barra com rastro do dano recente. */
export function barra(c, x, y, w, h, v, rastro, cor, { inv = false, fundo = 'rgba(18,8,14,.78)', marcas = [] } = {}) {
  rr(c, x - 3, y - 3, w + 6, h + 6, h / 2 + 3); c.fillStyle = fundo; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,236,200,.85)'; c.stroke();
  c.save(); rr(c, x, y, w, h, h / 2); c.clip(); const p = k => inv ? [x + w * (1 - k), w * k] : [x, w * k];
  let [a, b] = p(clamp(rastro, 0, 1)); c.fillStyle = '#fff1c4'; c.fillRect(a, y, b, h);[a, b] = p(clamp(v, 0, 1)); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cor[0]); g.addColorStop(1, cor[1]); c.fillStyle = g; c.fillRect(a, y, b, h); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(a, y + h * 0.12, b, h * 0.26);
  c.fillStyle = 'rgba(18,8,14,.8)'; for (const m of marcas) c.fillRect((inv ? x + w * (1 - m) : x + w * m) - 1.5, y, 3, h); c.restore();
}
/** Retrato redondo do rosto. */
export function retrato(c, im, x, y, r, cor, { foco = [0.5, 0.5], z = 1, flip = false } = {}) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = cor; c.fill(); c.save(); c.clip(); const k = r * 2 * z / Math.max(im.width, im.height); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(im, -im.width * k * foco[0], -im.height * k * foco[1], im.width * k, im.height * k); c.restore(); c.lineWidth = 3.5; c.strokeStyle = '#ffe9c0'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#2b1710'; c.beginPath(); c.arc(x, y, r + 2.4, 0, TAU); c.stroke(); c.restore(); }
/** Feixe de energia entre dois pontos. */
export function feixe(c, x1, y1, x2, y2, w, cor, t, a = 1) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; const L = Math.hypot(x2 - x1, y2 - y1), an = Math.atan2(y2 - y1, x2 - x1); c.translate(x1, y1); c.rotate(an);
  const p = 1 + Math.sin(t * 60) * 0.09; for (const [k, al, col] of [[2.5, 0.12, cor], [1.8, 0.2, cor], [1.25, 0.5, cor], [0.7, 0.95, '255,255,255']]) { c.globalAlpha = a * al; c.lineWidth = w * k * p; c.strokeStyle = `rgb(${col})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.stroke(); }
  c.globalAlpha = a * 0.75; c.lineWidth = 2.6; c.strokeStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); for (let x = 0; x <= L; x += 14) { const y = Math.sin(x * 0.045 - t * 34 + s) * w * 0.8 * s; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  c.globalAlpha = a; const g = glow(cor), r = w * 2.7 * p; c.drawImage(g, -r * 0.55, -r * 0.55, r * 1.1, r * 1.1); c.drawImage(g, L - r * 1.2, -r * 1.2, r * 2.4, r * 2.4); c.restore();
}
/** Linhas de velocidade de quadrinhos. */
export function linhas(c, W, H, t, a, cor = '#fff') { c.save(); c.globalAlpha = a; c.fillStyle = cor; for (let i = 0; i < 26; i++) { const s = Math.sin(i * 91.7 + Math.floor(t * 18) * 3.1), y = (i / 26 + s * 0.02) * H, l = W * (0.25 + Math.abs(s) * 0.5), x = i % 2 ? 0 : W - l; c.beginPath(); c.moveTo(i % 2 ? 0 : W, y - 2 - Math.abs(s) * 4); c.lineTo(i % 2 ? x + l : x, y); c.lineTo(i % 2 ? 0 : W, y + 2 + Math.abs(s) * 4); c.fill(); } c.restore(); }
export function sombra(c, x, y, w, a = 0.35) { c.beginPath(); c.ellipse(x, y, w, w * 0.17, 0, 0, TAU); c.fillStyle = `rgba(20,6,8,${a})`; c.fill(); }
export function luz(c, x, y, r, cor, a = 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.drawImage(glow(cor), x - r, y - r, r * 2, r * 2); c.restore(); }
/** Asteroide da ilustração; ang = direção do movimento. */
export function asteroide(c, im, x, y, r, ang, a = 1) { // na imagem, a rocha fica em (150,300) e o rastro sobe para a direita
  const k = r / 92; c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(ang - (Math.PI - 0.74)); c.scale(k, k); c.drawImage(im, -118, -300); c.restore();
}
export function cobrir(c, im, W, H, fx = 0.5, fy = 0.5, z = 1) { const k = Math.max(W / im.width, H / im.height) * z, w = im.width * k, h = im.height * k; c.drawImage(im, (W - w) * fx, (H - h) * fy, w, h); }
