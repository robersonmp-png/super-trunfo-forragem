// view-run.js: Fase 1 na tela.
import { Corrida, dist } from './sim-run.js';
import { CORRIDA as C } from './config.js';
import { drawHero, POSES, mix, lerp } from './rig.js';
import * as A from './art.js';
import { texto, barra, retrato, sombra, asteroide, luz } from './hud.js';
let CEN = null; const Y = 430, ESC = 0.88;
export const cenarioDevastado = () => CEN || (CEN = A.buildWaste());
export function fundoDevastado(c, W, X, img, t, solo = true) {
  const L = cenarioDevastado(); c.drawImage(L.sky, 0, 0, W, 540);
  for (let i = 0; i < 3; i++) { const k = ((t * (0.05 + i * 0.013) + i * 0.37) % 1), x = W * (1.15 - k * 0.9) - i * 60, y = -40 + k * 330; asteroide(c, img.asteroide, x, y, 7 + i * 3, Math.PI - 0.52, 0.55 * Math.sin(k * Math.PI)); }
  A.tile(c, L.far, X * 0.07, Y - L.far.lh + 10, W); A.tile(c, L.mid, X * 0.22, Y - L.mid.lh + 8, W); A.tile(c, L.near, X * 0.52, Y - L.near.lh + 10, W); if (solo) { A.tile(c, L.ground, X, Y, W); c.fillStyle = '#7b472f'; c.fillRect(0, Y + 129, W, 160); }
}
export class FaseCorrida {
  constructor(J) { this.J = J; this.s = new Corrida({ seed: 7 }); this.t = 0; this.ph = 0; this.pose = POSES.idle(0); this.fimT = 0; this.xe = 0; this.px = Math.max(170, J.W * 0.2); this.pisca = 0; this.dica = 0; }
  toque() { this.s.pular(); }
  acao(a, v) { if (a === 'pulo' && v) this.s.pular(); }
  get fimX() { return dist(C.duracao) + this.J.W * 0.62; }
  update(dt) {
    const { J, s } = this, fx = J.fx; this.t += dt; s.update(dt);
    if (s.estado === 'vitoria') { this.fimT += dt; if (this.xe < this.J.W * 0.62 - 40) this.xe += C.v1 * dt * (this.fimT > 0.4 ? 0.8 : 1); else if (!this.festa) { this.festa = this.fimT; J.audio.tocar('vitoria'); J.fx.light(0.6, '255,250,225'); } if (this.festa && this.fimT > this.festa + 2.6 && !this.ok) { this.ok = true; J.fim(true, s.pontos); } }
    if (s.estado === 'derrota') { this.fimT += dt; if (this.fimT > 1.5 && !this.ok) { this.ok = true; J.fim(false, s.pontos); } }
    const X = s.x + this.xe;
    for (const e of s.ev.splice(0)) {
      const hy = Y - s.y;
      if (e.e === 'pulo') { J.audio.tocar('pulo'); fx.dust(X, Y, 4); } if (e.e === 'pulo2') { J.audio.tocar('pulo2'); fx.ring(X, hy - 10, 40, '180,240,255', 0.35, 5, 0.35); this.giro = 0.42; } if (e.e === 'chao') { J.audio.tocar('chao'); fx.dust(X, Y, 5); }
      if (e.e === 'cristal') { J.audio.tocar('cristal', { i: s.cristais }); fx.spark(e.q.x, Y - e.q.y, 7, '110,225,255', 190, 4); } if (e.e === 'vida') { J.audio.tocar('vida'); fx.text(X, hy - 130, '+1 vida', '#ff8f9a', 28); }
      if (e.e === 'dano') { J.audio.tocar('dano'); J.audio.tocar(e.tipo.startsWith('galo') ? 'galo' : e.tipo); fx.kick(9); fx.light(0.3, '255,70,60'); fx.text(X + 30, hy - 125, 'Ai!', '#ffd84a', 34); fx.spark(X + 20, hy - 60, 12); J.vibra(60); } if (e.e === 'derrota') J.audio.tocar('derrota');
    }
    // sons dos bichos ao se aproximar
    for (const o of s.obs) if (!o.som && !o.fora && s.posObs(o) - s.x < J.W * 0.62) { o.som = true; if (s.estado === 'jogo' && o.id % 2 === 0) J.audio.tocar(o.tipo.startsWith('galo') ? 'galo' : o.tipo); }
    this.ph += dt * (11 + s.vel / 80); this.giro = Math.max(0, (this.giro || 0) - dt);
    let P; if (s.estado === 'derrota') P = POSES.ko(); else if (this.festa) P = POSES.cheer(this.t); else if (s.inv > C.invencivel - 0.35) P = POSES.hurt(); else if (this.giro > 0) P = POSES.flip(1 - this.giro / 0.42); else if (s.y > 0) P = s.vy > 0 ? POSES.jump() : POSES.fall(); else P = POSES.run(this.ph);
    this.pose = this.giro > 0 ? P : mix({ ...this.pose, rot: this.pose.rot > 3 ? 0 : this.pose.rot }, P, Math.min(1, dt * 22));
    if (s.y <= 0 && s.estado === 'jogo' && Math.random() < dt * 14) fx.dust(X - 14, Y, 1);
  }
  draw(c) {
    const { J, s } = this, W = J.W, X = s.x + this.xe, ox = X - this.px;
    fundoDevastado(c, W, ox, J.img, this.t);
    // portal da UFV no fim do caminho
    const gx = this.fimX - ox; if (gx < W + 260) { luz(c, gx, Y - 130, 330, '150,220,255', 0.75 + Math.sin(this.t * 3) * 0.1); const im = J.img.portal, h = 330, w = h * im.width / im.height; c.drawImage(im, gx - w / 2, Y - h * 0.905, w, h); }
    for (const q of s.itens) { const x = q.x - ox; if (q.pego || x < -40 || x > W + 40) continue; if (q.tipo === 'vida') A.drawHeart(c, x, Y - q.y + Math.sin(this.t * 4) * 5, 1.5); else A.drawCrystal(c, x, Y - q.y, this.t); }
    const hx = X - ox, hero = () => { sombra(c, hx, Y + 4, 26 * (1 - s.y / 420)); if (!(s.inv > 0 && s.estado === 'jogo' && Math.floor(this.t * 14) % 2)) drawHero(c, { who: J.quem, outfit: 'guerreiro', head: J.img[J.quem], x: hx, y: Y + 4 - s.y, scale: ESC, pose: this.pose, t: this.t, wind: this.festa ? 0.1 : 0.62 }); };
    for (const o of s.obs) { const x = s.posObs(o) - ox - this.xe * 0; if (o.fora || x < -120 || x > W + 120) continue; if (!o.tipo.startsWith('galo')) sombra(c, x, Y + 4, o.tipo === 'cao' ? 34 : 24); else sombra(c, x, Y + 4, 16, 0.2); if (o.tipo === 'gato') A.drawCat(c, x, Y + 5, this.t + o.id, o.var, 1.02); else if (o.tipo === 'cao') A.drawDog(c, x, Y + 5, this.t + o.id, o.var, 1); else A.drawRooster(c, x, Y - (o.tipo === 'galoBaixo' ? 38 : 178), this.t + o.id, 1); }
    hero(); J.fx.draw(c, ox);
    this.hud(c, W);
  }
  hud(c, W) {
    const { J, s } = this; retrato(c, J.img[J.quem], 42, 40, 27, '#e8a35c', { z: 1.05, flip: J.quem === 'daniel' });
    for (let i = 0; i < C.vidas; i++) A.drawHeart(c, 88 + i * 31, 31, 1.05, i < s.vidas); A.drawCrystal(c, 86, 62, 0); texto(c, String(s.cristais), 101, 63, 20);
    const x = W * 0.36, w = W * 0.34, k = Math.min(1, s.t / C.duracao); barra(c, x, 24, w, 13, k, k, ['#ffd25a', '#f0862c']); const im = J.img[J.quem], hh = 32; c.save(); c.translate(x + w * k, 30); if (J.quem === 'daniel') c.scale(-1, 1); c.drawImage(im, -hh * 0.43, -hh / 2, hh * 0.86, hh); c.restore(); texto(c, 'UFV', x + w + 14, 31, 19, '#ffe9b0'); texto(c, `${Math.round(k * C.metros)} m`, x + w / 2, 55, 18, '#fff', { al: 'center' });
    texto(c, String(s.pontos), W - 78, 32, 26, '#ffe27a', { al: 'right' });
    if (s.estado === 'jogo' && s.t < 7) { const a = Math.min(1, (7 - s.t) * 2); c.globalAlpha = a; texto(c, s.t < 3.6 ? 'Toque na tela para pular' : 'Toque de novo no ar para o pulo duplo', W / 2, 132, 30, '#fff', { al: 'center' }); c.globalAlpha = 1; }
    if (this.festa) texto(c, 'Você chegou à UFV!', W / 2, 130, 52 * Math.min(1, (this.fimT - this.festa) * 4 + 0.2), '#ffe27a', { al: 'center' });
  }
}
