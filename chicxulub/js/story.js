// story.js: abertura, cenas entre as fases e encerramento. Cada cena tem falas (texto na tela) e um desenho animado.
import { drawHero, POSES, clamp, lerp, smooth, TAU, mix } from './rig.js';
import { drawBoss } from './boss.js';
import { fundoDevastado } from './view-run.js';
import { fundoFinal } from './view-fight.js';
import { asteroide, luz, texto, cobrir, sombra, linhas } from './hud.js';
import { TITULO, NOMES } from './config.js';

const estrelas = Array.from({ length: 130 }, (_, i) => [(i * 7919) % 1300, (i * 5231) % 540, 0.6 + (i * 37 % 10) / 7, i]);
function espaco(c, W, t) { const g = c.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, '#070615'); g.addColorStop(1, '#1b1038'); c.fillStyle = g; c.fillRect(0, 0, W, 540); for (const [x, y, r, i] of estrelas) { c.globalAlpha = 0.45 + Math.sin(t * 2 + i) * 0.35; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1; }
const img = (c, im, x, y, h, a = 1) => { const w = h * im.width / im.height; c.save(); c.globalAlpha *= a; c.drawImage(im, x - w / 2, y - h / 2, w, h); c.restore(); };
let terraCinza = null, finalCinza = null;
function cinza(im, esc = 1) { const s = document.createElement('canvas'); s.width = im.width; s.height = im.height; const c = s.getContext('2d'); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, s.width, s.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const l = (p[i] * 0.3 + p[i + 1] * 0.55 + p[i + 2] * 0.15) * 0.62 * esc; p[i] = l * 1.08; p[i + 1] = l * 0.95; p[i + 2] = l; } c.putImageData(d, 0, 0); return s; }
/** Título em três linhas inclinadas; larg = largura desejada, y = topo. */
export function titulo(c, W, y, larg, k = 1) {
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const f = q => { c.font = `${q}px Bangers, Impact, sans-serif`; };
  f(100); const [a, b, d] = TITULO.map(s => larg / c.measureText(s).width * 100), t1 = a * 0.92, t2 = b * 0.42, t3 = d, alt = t1 * 0.9 + t2 * 1.2 + t3 * 0.95;
  c.translate(W / 2, y + alt / 2); c.scale(k, k); c.rotate(-0.035); c.translate(0, -alt / 2);
  for (const [s, tam, m] of [[TITULO[0], t1, t1 * 0.5], [TITULO[1], t2, t1 * 0.95 + t2 * 0.6], [TITULO[2], t3, t1 * 0.95 + t2 * 1.2 + t3 * 0.5]]) {
    const e = Math.max(tam, larg * 0.13), g = c.createLinearGradient(0, m - tam / 2, 0, m + tam / 2); g.addColorStop(0, '#fff6c9'); g.addColorStop(0.45, '#ffc53a'); g.addColorStop(1, '#ee5a1c');
    f(tam); c.lineWidth = e * 0.24; c.strokeStyle = '#2a0c14'; c.strokeText(s, e * 0.04, m + e * 0.06); c.lineWidth = e * 0.15; c.strokeStyle = '#8f1f1c'; c.strokeText(s, 0, m); c.lineWidth = e * 0.05; c.strokeStyle = '#fff2cf'; c.strokeText(s, 0, m); c.fillStyle = g; c.fillText(s, 0, m); }
  c.restore();
}
const escombro = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI; return [Math.cos(a * 1 + i * 2.1) * (30 + i * 41 % 150), -(i * 53 % 46), 15 + i * 17 % 24, i]; });
function entulho(c, x, y, abre) { for (const [dx, dy, r, i] of escombro) { const k = smooth(abre * 1.4 - (i % 5) * 0.07), s = dx < 0 ? -1 : 1; c.save(); c.translate(x + dx + s * k * (50 + i * 7 % 60), y + dy * (1 - k) - Math.sin(k * Math.PI) * 90 + 4); c.rotate(i + k * 4 * s); c.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU, q = r * (0.75 + (i * j * 13 % 10) / 28); j ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q * 0.8) : c.moveTo(q, 0); } c.closePath(); c.fillStyle = ['#7b5141', '#6a4337', '#8f6350'][i % 3]; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2b1710'; c.stroke(); c.restore(); } }
const dupla = (J, c, x, y, esc, f, t, extra = {}) => { for (const [q, dx, d] of [['daniel', -56, 1], ['aline', 56, -1]]) { sombra(c, x + dx * esc, y + 2, 26 * esc); drawHero(c, { who: q, outfit: extra.roupa || 'guerreiro', head: J.img[q], x: x + dx * esc, y, scale: esc, dir: extra.frente ? 1 : d, pose: typeof f === 'function' ? f(q) : f, t, wind: extra.wind ?? 0.12 }); } };

/** cena: { falas:[{t:texto, quem?, s:segundos}], som?, ini?(J), draw(c, J, i, tf, t) } — i = fala atual, tf = tempo nessa fala. */
export const CENAS = {
  abertura: {
    musica: 'historia',
    falas: [
      { t: 'Há aproximadamente 66 milhões de anos, um asteroide com cerca de 10 a 15 km de diâmetro atingiu a região onde hoje está localizada a Península de Yucatán, no México.', s: 11 },
      { t: 'Esse evento ficou conhecido como Impacto de Chicxulub e é considerado o principal responsável pela extinção em massa que marcou o fim do período Cretáceo e o início do Paleógeno.', s: 11 },
      { t: 'O impacto liberou uma quantidade extraordinária de energia, provocando terremotos, tsunamis, incêndios e a ejeção de enormes volumes de poeira, partículas e gases para a atmosfera.', s: 11, som: 'impacto' },
      { t: 'Após milhões de anos, aparecem dos escombros de rochas os pequenos guerreiros Daniel e Aline, os sobreviventes do impacto do asteroide.', s: 9, som: 'racha' },
      { t: 'Agora, a missão deles é salvar a Terra e impedir um novo choque de asteroides.', s: 7 },
    ],
    evento(J, i) { if (i === 2) { J.fx.kick(20); J.fx.light(1, '255,220,160'); } if (i === 3) { J.audio.tocar('explosao', { k: 1.2 }); J.fx.kick(8); } },
    draw(c, J, i, f, t) {
      const W = J.W, m = J.img;
      if (i === 0) { espaco(c, W, t); const k = clamp(f / 11, 0, 1); luz(c, W * 0.3, 285, 320 + k * 20, '60,130,255', 0.5); c.save(); c.translate(W * 0.3, 285); c.rotate(-0.12 + k * 0.1); img(c, m.terra, 0, 0, 340 + k * 60); c.restore(); const x = lerp(W * 1.04, W * 0.52, smooth(k)), y = lerp(-40, 170, smooth(k)); luz(c, x, y, 220, '255,130,50', 0.7); asteroide(c, m.asteroide, x, y, 34 + k * 42, Math.PI - 0.42 - k * 0.1); }
      else if (i === 1) { fundoDevastado(c, W, 200 + t * 6, m, t, true); const k = f / 11; asteroide(c, m.asteroide, lerp(W * 0.98, W * 0.2, k), lerp(20, 150, k), 26, Math.PI - 0.3); const h = 330 * (1 + k * 0.08); img(c, m.dinos, W * 0.52 - k * 24, 270, h); }
      else if (i === 2) { espaco(c, W, t); const k = clamp(f / 5, 0, 1), a = clamp((f - 5.2) * 1.2, 0, 1), j = Math.max(0, 1 - f / 4) * 7; c.save(); c.translate((Math.random() - 0.5) * j, (Math.random() - 0.5) * j); luz(c, W / 2, 210, 460, '255,120,40', 0.7); img(c, m.impacto, W / 2, 205, 400 + k * 70); if (Math.random() < 0.6) J.fx.spark(W / 2 - 10, 225, 2, '255,170,80', 420, 6); c.restore(); if (a > 0) { c.globalAlpha = a; cobrir(c, m.devastada, W, 620, 0.5, 0.45, 1.1 + (f - 5) * 0.012); const g = c.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, 'rgba(50,14,20,.25)'); g.addColorStop(1, 'rgba(50,14,20,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, 540); c.globalAlpha = 1; if (Math.random() < 0.3) J.fx.smoke(Math.random() * W, 380, 1, 'dark', 60, 60); } }
      else { const f3 = i === 3 ? f : 9, z = i === 3 ? 1 + smooth(f / 9) * 0.25 : 1.25 + smooth(f / 6) * 0.75; c.save(); c.translate(W / 2, 290 - (i === 4 ? smooth(f / 6) * 6 : 0)); c.scale(z, z); c.translate(-W / 2, -366); fundoDevastado(c, W, 640, m, t, true); const ab = clamp((f3 - 0.7) / 1.3, 0, 1), sobe = smooth((f3 - 0.9) / 1.4); if (ab > 0.05 && ab < 0.9 && Math.random() < 0.7) J.fx.dust(W / 2 + (Math.random() - 0.5) * 200, 420, 2);
        c.save(); c.beginPath(); c.rect(0, 0, W, 436); c.clip(); dupla(J, c, W / 2, 432 + (1 - sobe) * 150, 1, q => f3 < 3 ? POSES.crouch() : mix(POSES.crouch(), i === 4 && f > 3 ? POSES.hero(t) : POSES.look(t + (q === 'aline' ? 1 : 0)), smooth((f3 - 3) / 0.9)), t); c.restore(); entulho(c, W / 2, 432, ab); c.restore(); }
    },
  },
  titulo: { musica: 'menu', falas: [{ t: '', s: 3.6, som: 'titulo' }], evento(J) { J.fx.kick(22); J.fx.light(1); }, draw(c, J, i, f, t) { const W = J.W; c.save(); c.translate(W / 2, 330); c.scale(1.45, 1.45); c.translate(-W / 2, -330); fundoDevastado(c, W, 640, J.img, t, true); dupla(J, c, W / 2, 432, 1, POSES.hero(t), t); c.restore(); if (f < 0.5) linhas(c, W, 540, t, 0.6 - f); titulo(c, W, 12, 400, f < 0.22 ? 3 - f / 0.22 * 2 : 1 + Math.sin(t * 2) * 0.008); } },
  depois1: {
    musica: 'historia',
    falas: [{ t: 'Do outro lado do portal, o campus da UFV ainda está de pé.', s: 5 }, { t: 'Mas o céu volta a queimar: novos asteroides Chicxulub estão a caminho. É hora de pegar o estilingue!', s: 7, som: 'alerta' }],
    draw(c, J, i, f, t) { const W = J.W; const u = J.img.ufv; c.save(); c.translate(0, -118); cobrir(c, u, W, 560, 0.5, 1, 1.04); c.restore(); c.drawImage(u, 0, u.height - 26, u.width, 25, 0, 440, W, 100); const a = i ? clamp(f / 2, 0, 1) : 0; const g = c.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, `rgba(90,20,40,${a * 0.75})`); g.addColorStop(1, `rgba(200,80,40,${a * 0.3})`); c.fillStyle = g; c.fillRect(0, 0, W, 540); if (i) for (let n = 0; n < 7; n++) { const k = ((t * 0.16 + n * 0.143) % 1); asteroide(c, J.img.asteroide, W * (0.12 + n * 0.14) - k * 60, -60 + k * 260, 10 + n % 3 * 7, Math.PI / 2 + 0.25, a * Math.sin(k * Math.PI)); } dupla(J, c, W * 0.5, 402, 1.2, () => i ? POSES.look(t) : f < 2.4 ? POSES.cheer(t) : POSES.idle(t), t, { frente: true }); },
  },
  depois2: {
    musica: 'historia',
    falas: [{ t: 'Os asteroides viraram poeira, e a Terra parecia voltar a respirar.', s: 6.5, som: 'vida' }, { t: 'Mas uma sombra ainda maior surge no horizonte...', s: 4.5, som: 'trovao' }, { quem: 'Chiriforinfola', t: 'HA HA HA! Pensaram que eram só pedras? Fui EU que mandei os asteroides de Chicxulub. E agora vou terminar o serviço!', s: 9, som: 'risada' }, { quem: '@', t: 'Não enquanto a gente estiver aqui. Vou lutar pela Terra com toda a minha força!', s: 7.5, som: 'transforma' }],
    evento(J, i) { if (i === 2) { J.fx.kick(18); J.fx.light(0.9, '255,120,220'); } },
    draw(c, J, i, f, t) {
      const W = J.W, m = J.img;
      if (i === 0) { terraCinza ||= cinza(m.terra); espaco(c, W, t); const k = smooth((f - 1.2) / 3.2); luz(c, W / 2, 205, 330 + k * 60, k > 0.5 ? '90,190,255' : '160,150,160', 0.3 + k * 0.4); img(c, terraCinza, W / 2, 205, 330); if (k > 0) { c.save(); c.beginPath(); c.arc(W / 2, 205, 190 * k * 1.1, 0, TAU); c.clip(); img(c, m.terra, W / 2, 205, 330); c.restore(); } if (Math.random() < 0.08 && f < 5) { const a = Math.random() * TAU; J.fx.boom(W / 2 + Math.cos(a) * (240 + Math.random() * 160), 205 + Math.sin(a) * 160, 30); J.fx.rocks(W / 2 + Math.cos(a) * 280, 205 + Math.sin(a) * 160, 5); } return; }
      c.save(); c.translate(0, -34);
      fundoFinal(c, W, 300 + t * 5, t, Math.max(0, Math.sin(t * 1.7) ** 21)); const bx = W * 0.66;
      if (i === 1) { const k = smooth(f / 4); c.save(); c.globalAlpha = 0.9 * k; drawBoss(c, { imgs: m.chefe, x: bx, y: 440, h: 330, face: -1, t, form: 1, aura: 0.5, white: 0 }); c.globalAlpha = 1; c.restore(); c.fillStyle = `rgba(8,3,14,${0.93 - k * 0.12})`; c.fillRect(0, 0, W, 600); for (const [x, y] of [[238, 238], [365, 252]]) { const q = 330 / 642; luz(c, bx - (545 - x) * q, 440 - (628 - y) * q, 30 + Math.sin(t * 8) * 4, '190,255,60', k); } }
      else if (i === 2) { const k = smooth(f / 0.35); drawBoss(c, { imgs: m.chefe, x: bx, y: 420, h: 300 + (1 - k) * 160, face: -1, t: t * 1.6, form: 1, rot: 0.06 + Math.sin(t * 20) * (f < 1.6 ? 0.03 : 0.008), headUp: -12, armRot: 0.35 + Math.sin(t * 7) * 0.15, tailAmp: 2 }); sombra(c, W * 0.2, 418, 30); drawHero(c, { who: J.quem, outfit: 'guerreiro', head: m[J.quem], x: W * 0.2, y: 416, scale: 1.05, pose: POSES.guard(t), t, wind: 0.5 }); }
      else { drawBoss(c, { imgs: m.chefe, x: W * 0.78, y: 420, h: 240, face: -1, t, form: 1, tailAmp: 1.6 }); const x = W * 0.33, virou = f > 1.15; if (!J._virou && virou) { J._virou = true; J.fx.light(1.2); J.fx.kick(16); J.fx.ring(x, 340, 330, '255,240,190', 0.7, 18); } if (!virou) J._virou = false; const cor = J.quem === 'daniel' ? '255,205,80' : '255,130,215'; luz(c, x, 330, 160 + (virou ? 30 : f * 80) + Math.sin(t * 30) * 9, cor, virou ? 0.55 : 0.9); sombra(c, x, 418, 36); drawHero(c, { who: J.quem, outfit: virou ? 'luta' : 'guerreiro', head: m[J.quem], x, y: 416, scale: 1.3, pose: virou ? POSES.guard(t) : POSES.gather(t), t, wind: 0.5 }); if (Math.random() < 0.7) J.fx.ember(x + (Math.random() - 0.5) * 130, 390, cor, 6, 0, -170, 0.8); }
      c.restore();
    },
  },
  final: {
    musica: 'final', falas: [{ t: '', s: 6.5 }],
    draw(c, J, i, f, t) { finalCinza ||= cinza(J.img.final); const W = J.W, z = 1.26 - smooth(f / 7) * 0.1, k = smooth((f - 1) / 4.5); cobrir(c, finalCinza, W, 540, 0.5, 1, z); c.globalAlpha = k; cobrir(c, J.img.final, W, 540, 0.5, 1, z); c.globalAlpha = 1; if (k > 0.3) { luz(c, W * 0.5, 330, 340 + Math.sin(t) * 20, '255,225,150', (k - 0.3) * 0.32); if (Math.random() < 0.25) J.fx.ember(Math.random() * W, 540, ['255,235,170', '150,240,170'][Math.random() * 2 | 0], 4, (Math.random() - 0.5) * 30, -60, 3); } },
  },
};
export const fala = (f, quem) => f.quem === '@' ? NOMES[quem] : f.quem;

/** Fundo do menu e da escolha de personagem. */
export function fundoMenu(c, J, t, modo, sel) {
  const W = J.W;
  if (modo === 'menu') { // a capa ocupa a tela toda, com os rostos inteiros
    const im = J.img.capa, k = Math.max(W / im.width, 540 / im.height), w = im.width * k, h = im.height * k, x = (W - w) / 2, y = -Math.min(h - 540, 54 * k); c.drawImage(im, x, y, w, h);
    luz(c, x + 540 * k, y + 285 * k, (190 + Math.sin(t * 5) * 14) * k, '255,150,50', 0.2 + Math.sin(t * 7) * 0.05);
    if (Math.random() < 0.3) J.fx.ember(Math.random() * W, 540, '255,150,60', 2 + Math.random() * 3, 20 - Math.random() * 50, -60 - Math.random() * 60, 3); J.fx.draw(c);
    titulo(c, W, 14, W * 0.3); return;
  }
  fundoDevastado(c, W, 640, J.img, t, true);
  c.fillStyle = 'rgba(28,8,16,.42)'; c.fillRect(0, 0, W, 540);
  for (const [q, x] of [['daniel', W * 0.3], ['aline', W * 0.7]]) { const on = sel === q; if (on) { luz(c, x, 260, 230 + Math.sin(t * 4) * 10, '255,205,110', 0.65); } sombra(c, x, 384, 46); drawHero(c, { who: q, outfit: 'guerreiro', head: J.img[q], x, y: 382, scale: on ? 1.72 : 1.5, dir: q === 'daniel' ? 1 : -1, pose: on ? POSES.cheer(t * 0.7) : POSES.hero(t), t, wind: 0.2, alpha: sel && !on ? 0.55 : 1 }); }
}
