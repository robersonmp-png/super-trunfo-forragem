// boss.js: Chiriforinfola. A ilustração original não é alterada: ela é só movimentada (respiração, cauda, braço, investida) e recebe luz em volta.
import { TAU, clamp } from './rig.js';
import { glow } from './fx.js';
const IW = 996, IH = 642, FOOT = 628, CX = 545;
let aura = null;
/** Silhueta colorida e borrada usada como aura. */
export function buildAura(img) {
  aura = {};
  for (const [n, col] of [['cy', '#39f3ff'], ['pk', '#ff4fd0'], ['rd', '#ff3b2e'], ['wh', '#ffffff'], ['gr', '#7dff6a']]) {
    const s = document.createElement('canvas'), k = 0.25; s.width = IW * k + 60; s.height = IH * k + 60; const c = s.getContext('2d');
    const m = document.createElement('canvas'); m.width = s.width; m.height = s.height; const d = m.getContext('2d');
    d.drawImage(img, 30, 30, IW * k, IH * k); d.globalCompositeOperation = 'source-in'; d.fillStyle = col; d.fillRect(0, 0, m.width, m.height);
    for (const [r, a] of [[14, 0.10], [9, 0.12], [5, 0.16], [2.5, 0.2]]) { c.globalAlpha = a; for (let i = 0; i < 10; i++) c.drawImage(m, Math.cos(i / 10 * TAU) * r, Math.sin(i / 10 * TAU) * r); }
    const f = document.createElement('canvas'); f.width = m.width; f.height = m.height; f.getContext('2d').drawImage(m, 0, 0);
    aura[n] = s; aura[n + '_s'] = f;
  }
}
/**
 * o: { imgs:{body,tail,arm}, x, y (pés), h (altura), face:-1 esquerda/1 direita, t, form 1..3, rot, sx, sy, armRot, tailAmp, alpha, white, bob }
 */
export function drawBoss(c, o) {
  const k = (o.h || 190) / IH, t = o.t, f = o.form || 1;
  c.save(); c.translate(o.x, o.y); c.scale((o.face || -1) * -1, 1); c.rotate(o.rot || 0); c.scale(k * (o.sx || 1), k * (o.sy || 1));
  c.translate(-CX, -FOOT);
  if (o.alpha != null) c.globalAlpha *= o.alpha;
  const ga = c.globalAlpha;
  if (aura && o.aura !== 0) {
    const n = o.auraCol || (f === 1 ? 'cy' : f === 2 ? 'pk' : 'rd'), p = 0.55 + Math.sin(t * 7) * 0.16 + (f - 1) * 0.14;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = ga * clamp(p * (o.aura ?? 1), 0, 1);
    const up = 1 + Math.sin(t * 9) * 0.012 * f; c.drawImage(aura[n], -120 * up, -120 * up - (f - 1) * 8, (IW + 240) * up, (IH + 240) * up);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = ga;
  }
  const br = Math.sin(t * 3) * 0.012, bob = (o.bob ?? 1);
  // cauda
  c.save(); c.translate(768, 372); c.rotate(Math.sin(t * 2.4) * 0.07 * (o.tailAmp || 1) + (o.tailRot || 0)); c.translate(-768, -372); c.drawImage(o.imgs.tail, 0, 0); c.restore();
  // corpo em colunas: a cabeça balança e o tronco respira, sem mudar o desenho
  const N = 40, w = IW / N;
  for (let i = 0; i < N; i++) {
    const x = i * w, u = x / IW, head = Math.max(0, 1 - u / 0.55), hh = head * head * (3 - 2 * head);
    const dy = Math.sin(t * 2.6 + 0.4) * 9 * hh * bob + (o.headUp || 0) * hh, sy = 1 + br * (1 - hh);
    c.drawImage(o.imgs.body, x, 0, w, IH, x, FOOT * (1 - sy) + dy, w + 0.8, IH * sy);
  }
  // braço da garra
  const dyA = Math.sin(t * 2.6 + 0.4) * 9 * 0.4 * bob + (o.headUp || 0) * 0.35;
  c.save(); c.translate(322, 455 + dyA); c.rotate(Math.sin(t * 2.1) * 0.05 + (o.armRot || 0)); c.translate(-322, -455); c.drawImage(o.imgs.arm, 0, 0); c.restore();
  if (o.white > 0 && aura) { c.globalAlpha = ga * Math.min(1, o.white); c.drawImage(aura[(o.whiteCol || 'wh') + '_s'], -120, -120, IW + 240, IH + 240); }
  if (f >= 2 && o.eyes !== 0) { // olhos em brasa nas formas evoluídas, por cima da luz e não do desenho
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = ga * (0.35 + Math.sin(t * 12) * 0.12) * (f - 1) * 0.7;
    const dy = Math.sin(t * 2.6 + 0.4) * 7 * bob + (o.headUp || 0) * 0.8; for (const [ex, ey] of [[238, 238], [365, 252]]) c.drawImage(glow(f === 3 ? '255,60,40' : '255,80,210'), ex - 48, ey - 48 + dy, 96, 96);
    c.globalCompositeOperation = 'source-over';
  }
  c.restore();
}
/** Ponto da boca em coordenadas do mundo (altura positiva para baixo da tela). */
export const mouth = (x, y, h, face) => { const k = h / IH; return [x + face * (CX - 300) * k, y - (FOOT - 350) * k]; };
