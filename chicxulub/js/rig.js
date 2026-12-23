// rig.js: esqueleto, roupas e poses de Daniel e Aline. O rosto é sempre a ilustração original; o corpo é desenhado aqui.
// Origem no chão, entre os pés; o personagem olha para +x. Ângulos em radianos: 0 = para baixo, positivo = para a frente.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const INK = '#2b1710';

const KEYS = ['lean', 'by', 'hr', 'sN', 'eN', 'sF', 'eF', 'hN', 'kN', 'hF', 'kF', 'rot'];
const BASE = { lean: 0, by: 0, hr: 0, sN: 0.15, eN: 0.35, sF: -0.2, eF: 0.3, hN: 0.14, kN: 0.1, hF: -0.2, kF: 0.12, rot: 0 };
export const pose = o => ({ ...BASE, ...o });
export function mix(a, b, k) { const r = {}; for (const n of KEYS) r[n] = lerp(a[n], b[n], k); return r; }
/** Interpola quadros-chave [[tempo, pose], ...]. */
export function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t <= list[i][0]) {
    const [t0, p0] = list[i - 1], [t1, p1] = list[i];
    return mix(p0, p1, smooth((t - t0) / (t1 - t0)));
  }
  return list[list.length - 1][1];
}

const GUARD = pose({ lean: 0.1, sN: 0.55, eN: 1.5, sF: 0.95, eF: 1.25, hN: 0.42, kN: 0.45, hF: -0.42, kF: 0.35, by: 4 });
export const POSES = {
  idle: t => pose({ by: Math.sin(t * 2.6) * 1.2, sN: -0.32 + Math.sin(t * 2.6) * 0.05, eN: 0.55, sF: 0.3 - Math.sin(t * 2.6) * 0.05, eF: 0.45, hr: Math.sin(t * 1.3) * 0.03 }),
  guard: t => ({ ...GUARD, by: 4 + Math.sin(t * 6) * 1.6, eN: 1.5 + Math.sin(t * 6) * 0.08, eF: 1.25 - Math.sin(t * 6) * 0.08 }),
  run: ph => {
    const s = Math.sin(ph), c = Math.cos(ph);
    return pose({ lean: 0.26, by: -Math.abs(c) * 5 + 3, hr: -0.1 + s * 0.03,
      hN: 0.18 + s * 0.98, kN: 0.35 + Math.max(0, c) * 1.35, hF: 0.18 - s * 0.98, kF: 0.35 + Math.max(0, -c) * 1.35,
      sN: -s * 1.05, eN: 1.35, sF: s * 1.05, eF: 1.35 });
  },
  walk: ph => { const s = Math.sin(ph), c = Math.cos(ph); return { ...GUARD, by: 3 - Math.abs(c) * 2, hN: s * 0.55, kN: 0.25 + Math.max(0, c) * 0.6, hF: -s * 0.55, kF: 0.25 + Math.max(0, -c) * 0.6 }; },
  jump: () => pose({ lean: 0.12, hN: 1.25, kN: 1.5, hF: -0.35, kF: 0.8, sN: -0.9, eN: 0.7, sF: 2.1, eF: 0.5, hr: -0.08 }),
  fall: () => pose({ lean: 0.05, hN: 0.6, kN: 0.5, hF: -0.45, kF: 0.7, sN: 2.1, eN: 0.4, sF: -1.5, eF: 0.5, hr: 0.06 }),
  flip: k => ({ ...pose({ hN: 1.7, kN: 2, hF: 1.5, kF: 2, sN: 1, eN: 1.6, sF: 1, eF: 1.6, lean: 0.4 }), rot: k * TAU }),
  hurt: () => pose({ lean: -0.38, hr: -0.25, sN: -0.8, eN: 0.6, sF: 1.6, eF: 0.4, hN: 0.6, kN: 0.3, hF: -0.1, kF: 0.6, by: 4 }),
  cheer: t => { const b = Math.abs(Math.sin(t * 6)); return pose({ by: -b * 9, sN: -2.5 - Math.sin(t * 9) * 0.14, eN: -0.25, sF: 2.45 + Math.sin(t * 9) * 0.14, eF: 0.25, hN: 0.25 + b * 0.3, kN: b * 0.6, hF: -0.25 - b * 0.1, kF: b * 0.6, hr: Math.sin(t * 6) * 0.08 }); },
  block: () => pose({ lean: -0.08, by: 9, sN: 1.05, eN: 1.75, sF: 1.25, eF: 1.5, hN: 0.6, kN: 0.85, hF: -0.5, kF: 0.7, hr: 0.1 }),
  dash: () => pose({ lean: 0.75, by: 12, sN: -1.4, eN: 0.2, sF: -1.1, eF: 0.2, hN: 0.9, kN: 0.7, hF: -1.1, kF: 0.25, hr: -0.35 }),
  punch1: k => keys(k, [[0, GUARD], [0.18, pose({ ...GUARD, lean: -0.05, sN: -0.7, eN: 1.9 })], [0.38, pose({ ...GUARD, lean: 0.34, sN: 1.55, eN: 0.02, sF: 0.3, eF: 1.7, hN: 0.75, kN: 0.6 })], [0.6, pose({ ...GUARD, lean: 0.3, sN: 1.5, eN: 0.05, sF: 0.3, eF: 1.7, hN: 0.7 })], [1, GUARD]]),
  punch2: k => keys(k, [[0, GUARD], [0.18, pose({ ...GUARD, sF: -0.6, eF: 1.9, lean: 0 })], [0.38, pose({ ...GUARD, lean: 0.4, sF: 1.72, eF: 0.02, sN: 0.1, eN: 1.8, hN: 0.8, kN: 0.6 })], [0.6, pose({ ...GUARD, lean: 0.36, sF: 1.7, eF: 0.05, sN: 0.1, eN: 1.8 })], [1, GUARD]]),
  kick: k => keys(k, [[0, GUARD], [0.22, pose({ lean: -0.1, hN: 1.3, kN: 1.9, hF: -0.1, kF: 0.2, sN: -0.5, eN: 1.2, sF: 1, eF: 1.4 })], [0.42, pose({ lean: -0.42, hN: 1.85, kN: 0.02, hF: -0.12, kF: 0.12, sN: -1.1, eN: 0.5, sF: 0.7, eF: 1.2, hr: 0.2 })], [0.62, pose({ lean: -0.4, hN: 1.78, kN: 0.05, hF: -0.12, kF: 0.12, sN: -1.1, eN: 0.5, sF: 0.7, eF: 1.2, hr: 0.2 })], [1, GUARD]]),
  airkick: () => pose({ lean: -0.25, hN: 1.35, kN: 0.05, hF: 0.7, kF: 1.9, sN: -1.2, eN: 0.6, sF: 1.1, eF: 1.1, hr: 0.1 }),
  charge: t => pose({ lean: -0.12, by: 7 + Math.sin(t * 40) * 0.8, sN: -1.0, eN: 1.75, sF: 0.9, eF: 1.1, hN: 0.65, kN: 0.7, hF: -0.55, kF: 0.5 }),
  heavy: k => keys(k, [[0, pose({ lean: -0.2, sN: -1.3, eN: 1.6, sF: 0.9, eF: 1, hN: 0.5, kN: 0.6, hF: -0.5, kF: 0.4 })], [0.25, pose({ lean: 0.55, sN: 1.75, eN: 0, sF: -0.8, eF: 0.6, hN: 1.05, kN: 0.9, hF: -0.8, kF: 0.15, by: 6 })], [0.65, pose({ lean: 0.5, sN: 1.7, eN: 0.03, sF: -0.8, eF: 0.6, hN: 1.0, kN: 0.9, hF: -0.8, kF: 0.15, by: 6 })], [1, GUARD]]),
  cast: k => keys(k, [[0, pose({ ...GUARD, sN: -0.4, eN: 1.8 })], [0.3, pose({ ...GUARD, lean: 0.2, sN: 1.55, eN: 0.05, sF: 0.2, eF: 1.5 })], [0.75, pose({ ...GUARD, lean: 0.16, sN: 1.52, eN: 0.08, sF: 0.2, eF: 1.5 })], [1, GUARD]]),
  gather: t => pose({ lean: 0.05, by: 9 + Math.sin(t * 45) * 0.7, sN: -0.85, eN: 0.75, sF: -0.55, eF: 0.6, hN: 0.7, kN: 0.8, hF: -0.6, kF: 0.6, hr: 0.05 }),
  beam: t => pose({ lean: 0.2, by: 8 + Math.sin(t * 50) * 0.9, sN: 1.45, eN: 0.12, sF: 1.6, eF: 0.05, hN: 0.8, kN: 0.7, hF: -0.75, kF: 0.25 }),
  summon: t => pose({ by: -4 + Math.sin(t * 5) * 3, sN: -2.45, eN: -0.2, sF: 2.45, eF: 0.2, hN: 0.2, kN: 0.35, hF: -0.15, kF: 0.6, hr: -0.15 }),
  ko: () => pose({ rot: -1.45, by: 0, sN: 2.2, eN: 0.3, sF: -0.6, eF: 0.4, hN: 0.3, kN: 0.5, hF: -0.1, kF: 0.3, hr: -0.1 }),
  crouch: () => pose({ lean: 0.55, by: 22, sN: 0.5, eN: 0.5, sF: 0.7, eF: 0.4, hN: 1.5, kN: 2.2, hF: 0.6, kF: 1.9, hr: 0.25 }),
  look: t => pose({ by: Math.sin(t * 2) * 1.1, hr: -0.16, sN: -0.15, eN: 0.55, sF: 0.1, eF: 0.4 }),
  hero: t => pose({ by: Math.sin(t * 2.4) * 1.2, lean: -0.05, hr: -0.05, sN: -0.75, eN: 1.75, sF: 0.75, eF: -1.7, hN: 0.32, kN: 0.04, hF: -0.34, kF: 0.04 }),
  /** Mira do estilingue: ang é a direção do tiro na tela (0 = direita, -PI/2 = para cima). */
  aim: (ang, pull) => { const s = Math.PI / 2 - ang; return pose({ lean: clamp((s - 1.6) * -0.12, -0.22, 0.12), sF: s, eF: 0, sN: s - 0.55 - pull * 0.25, eN: 0.7 + pull * 1.5, hN: 0.4, kN: 0.25, hF: -0.4, kF: 0.15, by: 2, hr: clamp((1.5 - s) * 0.22, -0.4, 0.1) }); },
};

// ---------- desenho ----------
function limb(c, x1, y1, x2, y2, r1, r2, fill, shade) {
  const a = Math.atan2(y2 - y1, x2 - x1), px = Math.PI / 2;
  c.beginPath();
  c.arc(x1, y1, r1, a + px, a - px); c.arc(x2, y2, r2, a - px, a + px); c.closePath();
  c.fillStyle = fill; c.fill(); c.lineWidth = 1.7; c.strokeStyle = INK; c.stroke();
  if (shade) { // faixa de sombra interna, como uma segunda demão de aquarela
    const nx = Math.cos(a + px), ny = Math.sin(a + px), s = (nx < 0 ? 1 : -1);
    c.beginPath(); c.lineCap = 'round'; c.lineWidth = Math.min(r1, r2) * 0.75; c.strokeStyle = shade;
    c.moveTo(x1 + nx * r1 * 0.5 * s, y1 + ny * r1 * 0.5 * s); c.lineTo(x2 + nx * r2 * 0.5 * s, y2 + ny * r2 * 0.5 * s); c.stroke();
  }
}
const shape = (c, pts, fill, lw = 1.7) => { c.beginPath(); pts.forEach((p, i) => i ? (p.length > 2 ? c.quadraticCurveTo(p[0], p[1], p[2], p[3]) : c.lineTo(p[0], p[1])) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
const SH = 'rgba(40,14,10,.24)';

const HEADS = { // âncora = queixo, na imagem recortada; h = altura no corpo; flip deixa o rosto virado para a frente do corpo
  daniel: { ax: 268, ay: 548, w: 472, h: 555, size: 66, flip: true, tilt: -0.14 },
  aline: { ax: 270, ay: 482, w: 492, h: 554, size: 72, flip: false, tilt: 0.02 },
};
export const SKIN = { daniel: '#e8b48c', aline: '#f3c6a6' };

/**
 * Desenha o personagem. o: { who, outfit:'guerreiro'|'luta', head:Image, x, y, scale, dir, pose, t, wind, alpha, prop, aura, tint }
 */
export function drawHero(c, o) {
  const P = o.pose, who = o.who, girl = who === 'aline', skin = SKIN[who], war = o.outfit !== 'luta';
  c.save();
  c.translate(o.x, o.y); c.scale((o.dir || 1) * (o.scale || 1), o.scale || 1);
  if (o.alpha != null) c.globalAlpha *= o.alpha;
  if (P.rot) { c.translate(0, -58); c.rotate(P.rot); c.translate(0, 58); }
  c.lineJoin = 'round';
  const hipY = -47 + P.by, TL = 35;
  const sx = Math.sin(P.lean), cy = Math.cos(P.lean);
  const nx = sx * TL, ny = hipY - cy * TL;               // pescoço
  const shY = 7;                                          // ombro abaixo do pescoço
  const shx = nx - sx * shY, shy = ny + cy * shY;
  const J = (x, y, a, l) => [x + Math.sin(a) * l, y + Math.cos(a) * l];
  const leg = (hx, a, k) => { const kn = J(hx, hipY, a, 22), an = J(kn[0], kn[1], a - k, 20); return { h: [hx, hipY], k: kn, a: an, f: a - k }; };
  const arm = (x, a, e) => { const el = J(x, shy, a + P.lean * 0.3, 16), ha = J(el[0], el[1], a + e + P.lean * 0.3, 16); return { s: [x, shy], e: el, h: ha, f: a + e }; };
  const LN = leg(4, P.hN, P.kN), LF = leg(-4, P.hF, P.kF), AN = arm(shx - 5, P.sN, P.eN), AF = arm(shx + 8, P.sF, P.eF);
  const wind = o.wind || 0, t = o.t || 0;

  if (war) cape(c, shx, shy, hipY, wind, t);
  drawLeg(c, LF, war, girl, skin, true); drawArm(c, AF, war, girl, skin, true);
  if (o.prop === 'sling') sling(c, AF.h, AN.h, o.slingAng, o.pull || 0);
  torso(c, nx, ny, hipY, P, LN, LF, war, girl, skin, t, wind);
  drawLeg(c, LN, war, girl, skin, false);
  skirt(c, hipY, P, LN, LF, war, girl, t, wind);
  // cabeça
  const H = HEADS[who], im = o.head, k = H.size / H.h;
  limb(c, nx, ny + 3, nx + sx * 4, ny - 5, 5.5, 5.5, skin, SH);
  if (war) collar(c, nx, ny);
  if (im) {
    c.save(); c.translate(nx + sx * 5 + 1, ny + 1); c.rotate(P.hr + P.lean * 0.35 + H.tilt * (H.flip ? 1 : 1)); c.scale(H.flip ? -k : k, k);
    c.drawImage(im, -H.ax, -H.ay, H.w, H.h); c.restore();
  }
  drawArm(c, AN, war, girl, skin, false);
  c.restore();
  const S = (o.scale || 1), D = (o.dir || 1);
  return { hand: [o.x + AN.h[0] * S * D, o.y + AN.h[1] * S], handF: [o.x + AF.h[0] * S * D, o.y + AF.h[1] * S], chest: [o.x + shx * S * D, o.y + (shy + 8) * S] };
}

function drawLeg(c, L, war, girl, skin, far) {
  c.save();
  const f = L.f, ft = [L.a[0], L.a[1]];
  const foot = (col, sole) => { // pé
    c.save(); c.translate(ft[0], ft[1]); c.rotate(-f * 0.55);
    shape(c, [[-5, -3], [-5.5, 4], [11, 4], [12, 0.5, 4, -4]], col); c.fillStyle = sole; c.fillRect(-5.5, 3, 16.5, 2.2); c.restore();
  };
  if (war) {
    limb(c, ...L.h, ...L.k, 7.2, 6, skin, SH);
    foot('#5b3520', '#2e1a10');
    limb(c, ...L.k, ...L.a, 6.3, 4.6, '#6a4128', SH);
    for (const q of [0.12, 0.5, 0.85]) band(c, L.k, L.a, q, 6.2 - q * 1.4, '#c79a45');
  } else if (girl) {
    limb(c, ...L.h, ...L.k, 7, 5.8, '#2c2f3f', 'rgba(0,0,0,.3)');
    foot('#6d4326', '#2e1a10');
    limb(c, ...L.k, ...L.a, 5.8, 5.2, '#2c2f3f', 'rgba(0,0,0,.3)');
    const m = [lerp(L.k[0], L.a[0], 0.55), lerp(L.k[1], L.a[1], 0.55)];
    limb(c, ...m, ...L.a, 6.2, 5.4, '#8a5733', SH); band(c, L.k, L.a, 0.55, 6.4, '#5c381f');
  } else {
    foot('#23407e', '#14244a');
    const m = [lerp(L.k[0], L.a[0], 0.55), lerp(L.k[1], L.a[1], 0.55)];
    limb(c, ...m, ...L.a, 5.4, 5, '#2b4d95', SH);
    limb(c, ...L.h, ...L.k, 8.6, 8, '#ef7a1f', SH); limb(c, ...L.k, ...m, 8, 7.4, '#ef7a1f', SH);
    c.beginPath(); c.arc(L.k[0], L.k[1], 6.8, 0, TAU); c.fillStyle = '#ef7a1f'; c.fill();
    band(c, L.k, L.a, 0.6, 6.8, '#f4c545');
  }
  if (far) { c.globalAlpha *= 0.2; limb(c, ...L.h, ...L.k, 8, 6.5, '#1a0c10'); limb(c, ...L.k, ...L.a, 6.5, 5, '#1a0c10'); }
  c.restore();
}
function band(c, a, b, q, w, col) {
  const x = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q), an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
  c.beginPath(); c.moveTo(x + Math.cos(an) * w, y + Math.sin(an) * w); c.lineTo(x - Math.cos(an) * w, y - Math.sin(an) * w);
  c.lineCap = 'butt'; c.lineWidth = 2.4; c.strokeStyle = col; c.stroke();
}
function drawArm(c, A, war, girl, skin, far) {
  c.save();
  const fist = () => { c.beginPath(); c.arc(A.h[0], A.h[1], 5, 0, TAU); c.fillStyle = skin; c.fill(); c.lineWidth = 1.7; c.strokeStyle = INK; c.stroke(); };
  if (war) {
    limb(c, ...A.s, ...A.e, 5.6, 4.9, skin, SH); fist(); limb(c, ...A.e, lerp(A.e[0], A.h[0], 0.8), lerp(A.e[1], A.h[1], 0.8), 5.2, 4.6, '#5d3a24', SH);
    band(c, A.e, A.h, 0.15, 5, '#c79a45'); band(c, A.e, A.h, 0.68, 4.6, '#c79a45');
    // ombreira
    c.beginPath(); c.ellipse(A.s[0], A.s[1] - 0.5, 8.2, 7.2, 0, Math.PI * 0.95, TAU + 0.15); c.closePath(); c.fillStyle = '#5a5c66'; c.fill(); c.lineWidth = 1.7; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.arc(A.s[0], A.s[1] - 1, 5.4, Math.PI * 1.1, Math.PI * 1.7); c.lineWidth = 1.4; c.strokeStyle = '#a9adba'; c.stroke();
  } else if (girl) {
    fist(); limb(c, ...A.s, ...A.e, 5.6, 5, '#f4f1ea', SH); limb(c, ...A.e, lerp(A.e[0], A.h[0], 0.86), lerp(A.e[1], A.h[1], 0.86), 5, 4.6, '#f4f1ea', SH);
    for (const q of [0.3, 0.62, 0.92]) band(c, A.s, A.e, q, 5, '#23242e'); for (const q of [0.25, 0.52, 0.8]) band(c, A.e, A.h, q, 4.6, '#23242e');
  } else {
    limb(c, ...A.e, ...A.h, 4.8, 4.4, skin, SH); fist();
    limb(c, lerp(A.e[0], A.h[0], 0.5), lerp(A.e[1], A.h[1], 0.5), lerp(A.e[0], A.h[0], 0.78), lerp(A.e[1], A.h[1], 0.78), 5.2, 5.2, '#2b4d95', SH);
    limb(c, ...A.s, ...A.e, 5.4, 4.9, '#2b4d95', SH);
    limb(c, ...A.s, lerp(A.s[0], A.e[0], 0.5), lerp(A.s[1], A.e[1], 0.5), 7, 7.4, '#ef7a1f', SH);
  }
  if (far) { c.globalAlpha *= 0.2; limb(c, ...A.s, ...A.e, 6, 5, '#1a0c10'); limb(c, ...A.e, ...A.h, 5, 4.6, '#1a0c10'); }
  c.restore();
}
function torso(c, nx, ny, hy, P, LN, LF, war, girl, skin, t, wind) {
  const w = girl ? 11.5 : 13, h = girl ? 10 : 11;
  const L = x => { // converte (u: -1..1 lateral, v: 0 pescoço..1 quadril) em tela
    const [u, v] = x, cx = lerp(nx, 0, v), cy = lerp(ny, hy, v), r = lerp(w, h, v); return [cx + u * r * Math.cos(P.lean), cy + u * r * Math.sin(P.lean)];
  };
  const body = (col) => shape(c, [L([-0.55, 0.02]), [...L([-1.12, 0.06]), ...L([-1.02, 0.34])], L([-0.92, 0.7]), L([-1, 1.12]), L([1, 1.12]), L([0.95, 0.7]), [...L([1.12, 0.3]), ...L([0.98, 0.12])], [...L([0.9, 0]), ...L([0.55, 0.02])]], col);
  const line = (a, b, col, lw) => { c.beginPath(); c.moveTo(...L(a)); c.lineTo(...L(b)); c.lineWidth = lw; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); };
  if (war) {
    const g = c.createLinearGradient(nx - 13, ny, nx + 13, ny + 14); g.addColorStop(0, '#34353d'); g.addColorStop(0.55, '#6b6e7a'); g.addColorStop(1, '#43454f');
    body(g);
    c.lineWidth = 1.2; c.strokeStyle = 'rgba(20,16,20,.7)';
    for (const v of [0.46, 0.66]) { c.beginPath(); c.moveTo(...L([-0.9, v])); c.quadraticCurveTo(...L([0.1, v + 0.1]), ...L([0.95, v])); c.stroke(); }
    line([0.15, 0.28], [0.12, 0.86], 'rgba(20,16,20,.6)', 1.1);
    line([-0.75, 0.12], [0.85, 0.8], '#3a2114', 5); line([-0.75, 0.12], [0.85, 0.8], '#7a4a2b', 3.2);
    line([0.5, 0.18], [0.85, 0.28], 'rgba(230,235,250,.55)', 1.6);
  } else if (girl) {
    body('#23242e');
    // colete jeans aberto
    shape(c, [L([-0.6, 0.02]), [...L([-1.15, 0.08]), ...L([-1.05, 0.36])], L([-0.98, 0.86]), L([-0.1, 0.9]), L([-0.05, 0.4]), L([0.1, 0.05])], '#4d78b5');
    shape(c, [L([0.62, 0.03]), [...L([1.12, 0.1]), ...L([1.05, 0.34])], L([0.98, 0.84]), L([0.66, 0.86]), L([0.55, 0.4])], '#5b88c6');
    line([-0.2, 0.86], [-0.14, 0.42], 'rgba(235,240,255,.55)', 0.9); line([-0.8, 0.45], [-0.4, 0.45], '#2f4f80', 1.3);
  } else {
    body('#ef7a1f');
    shape(c, [L([-0.35, 0.0]), L([0.8, 0.0]), L([0.38, 0.42])], '#2b4d95', 1.3); shape(c, [L([-0.12, -0.02]), L([0.62, -0.02]), L([0.34, 0.2])], skin, 1);
    line([0.4, 0.42], [-0.35, 0.95], 'rgba(120,40,5,.55)', 1.3); line([-0.55, 0.3], [-0.7, 0.8], 'rgba(120,40,5,.35)', 2.4);
    const e = L([-0.38, 0.42]); c.beginPath(); c.arc(e[0], e[1], 4.1, 0, TAU); c.fillStyle = '#fff8ea'; c.fill(); c.lineWidth = 1; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.font = '900 6px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(e[0], e[1] + 0.3); c.fillText('D', 0, 0); c.restore();
  }
}
function skirt(c, hy, P, LN, LF, war, girl, t, wind) {
  if (war) {
    const col = ['#5d3822', '#6d442a', '#7b4f32', '#6d442a', '#5d3822'];
    for (let i = 0; i < 5; i++) {
      const u = i / 4, x = lerp(-10.5, 10.5, u), a = lerp(LF.h ? P.hF : 0, P.hN, u > 0.5 ? 1 : 0) * 0.42 + Math.sin(t * 9 + i) * 0.03 - wind * 0.12, l = 17;
      const ex = x + Math.sin(a) * l, ey = hy + 1 + Math.cos(a) * l;
      shape(c, [[x - 3.3, hy], [x + 3.3, hy], [ex + 3.4, ey - 1], [ex, ey + 3.4], [ex - 3.4, ey - 1]], col[i], 1.3);
      c.beginPath(); c.arc(lerp(x, ex, 0.8), lerp(hy, ey, 0.8), 1.1, 0, TAU); c.fillStyle = '#d3a953'; c.fill();
    }
    belt(c, hy, '#3f2415', true);
  } else if (girl) {
    const a = P.hN * 5, b = P.hF * 5;
    shape(c, [[-11, hy - 3], [11, hy - 3], [13 + Math.max(0, a), hy + 13], [0 + (a + b) * 0.3, hy + 15, -13 + Math.min(0, b), hy + 13]], '#4d78b5');
    c.beginPath(); c.moveTo(1, hy); c.lineTo(1.5, hy + 13); c.lineWidth = 1; c.strokeStyle = 'rgba(235,240,255,.5)'; c.stroke();
    belt(c, hy - 2, '#a8622d', false);
  } else {
    belt(c, hy - 1, '#2b4d95', false);
    const w = Math.sin(t * 7) * 0.12 - wind * 0.5;
    for (const k of [0, 0.35]) limb(c, -6, hy, -6 + Math.sin(w + k - 0.2) * 15, hy + Math.cos(w + k) * 15, 2.2, 3, '#2b4d95');
  }
}
function belt(c, hy, col, buckle) {
  c.beginPath(); c.moveTo(-11.5, hy - 1); c.quadraticCurveTo(0, hy + 2, 11.5, hy - 1); c.lineCap = 'round'; c.lineWidth = 6.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.2; c.strokeStyle = col; c.stroke();
  if (buckle) { c.beginPath(); c.arc(3, hy + 0.5, 4.2, 0, TAU); c.fillStyle = '#d3a953'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(3, hy + 0.5, 1.8, 0, TAU); c.stroke(); }
}
function cape(c, x, y, hy, wind, t) {
  const w = 0.25 + wind, L = 50;
  const f = k => Math.sin(t * 8 - k * 3) * (2 + wind * 6) * k;
  const p = k => [x - 6 - Math.sin(Math.min(1.15, w * (0.5 + k * 0.8))) * L * k, y - 4 + Math.cos(Math.min(1.15, w * (0.5 + k * 0.8))) * L * k * 1.05 + f(k)];
  const a = p(0.35), b = p(0.7), e = p(1);
  c.beginPath(); c.moveTo(x + 9, y - 6); c.lineTo(x - 9, y - 5);
  c.bezierCurveTo(a[0] - 5, a[1], b[0] - 7, b[1] - 6, e[0] - 5, e[1] - 6);
  c.quadraticCurveTo(e[0] + 1, e[1] + 3, e[0] + 6, e[1] + 2); c.quadraticCurveTo(e[0] + 10, e[1] + 6, e[0] + 17, e[1] + 4);
  c.bezierCurveTo(b[0] + 16, b[1] + 4, a[0] + 16, a[1] + 6, x + 10, y + 4); c.closePath();
  c.fillStyle = '#a81e22'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke();
  c.lineWidth = 3; c.strokeStyle = 'rgba(70,4,12,.5)';
  for (const q of [2, 9]) { c.beginPath(); c.moveTo(x - 6 + q, y); c.quadraticCurveTo(b[0] + q, b[1], e[0] + q, e[1] - 3); c.stroke(); }
}
function collar(c, x, y) {
  shape(c, [[x - 12, y + 5], [x - 8, y - 3, x, y - 1], [x + 8, y - 3, x + 12, y + 4], [x + 4, y + 11, x - 3, y + 8], [x - 9, y + 11, x - 12, y + 5]], '#bd262b');
  c.beginPath(); c.arc(x + 5, y + 5, 3.4, 0, TAU); c.fillStyle = '#d3a953'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = INK; c.stroke();
}
function sling(c, hand, pullHand, ang, pull) {
  c.save(); c.translate(hand[0], hand[1]); c.rotate((ang ?? -1) + Math.PI / 2);
  // elástico
  const cs = Math.cos(-(ang ?? -1) - Math.PI / 2), sn = Math.sin(-(ang ?? -1) - Math.PI / 2);
  const dx = pullHand[0] - hand[0], dy = pullHand[1] - hand[1], lx = pull > 0.05 ? dx * cs - dy * sn : 0, ly = pull > 0.05 ? dx * sn + dy * cs : -14;
  c.lineCap = 'round'; c.lineWidth = 2.2; c.strokeStyle = '#7d2a1c';
  c.beginPath(); c.moveTo(-8, -19); c.lineTo(lx, ly); c.lineTo(8, -19); c.stroke();
  for (const [w, col] of [[7, INK], [4.2, '#9a6234']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(0, 9); c.lineTo(0, -5); c.quadraticCurveTo(-8, -9, -8, -19); c.moveTo(0, -5); c.quadraticCurveTo(8, -9, 8, -19); c.stroke(); }
  if (pull > 0.05) { c.beginPath(); c.arc(lx, ly, 4.6, 0, TAU); c.fillStyle = '#8d8a88'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
  c.restore();
}
