// sim-defense.js: regras da Fase 2 (estilingue contra os asteroides Chicxulub). Sem tela. y cresce para baixo.
import { DEFESA as D } from './config.js';
import { rng } from './rng.js';

/** Ângulo de tiro (trajetória baixa) que faz a pedra passar por (dx, dy); dy negativo = para cima. */
export function angulo(dx, dy, v = D.vPedra, g = D.gravidade) {
  const x = Math.max(1, Math.abs(dx)), y = -dy, q = v ** 4 - g * (g * x * x + 2 * y * v * v);
  let a = q > 0 ? Math.atan2(v * v - Math.sqrt(q), g * x) : Math.PI / 4;
  if (Math.abs(dx) < 1) a = Math.PI / 2;
  a = Math.max(0.12, a); return dx >= 0 ? -a : -(Math.PI - a);
}
export class Defesa {
  constructor({ quem = 'daniel', W = 960, seed = 3 } = {}) {
    this.quem = quem; this.W = W; this.r = rng(seed); this.chao = 470; this.px = W * 0.5; this.py = 384;
    this.t = 0; this.integ = D.integridade; this.ast = []; this.ped = []; this.rec = 0; this.super = 0; this.superPronta = false; this.pontos = 0; this.combo = 0; this.mortos = 0;
    this.onda = -1; this.espera = 1.6; this.fila = []; this.estado = 'jogo'; this.ev = []; this.id = 0; this.total = D.ondas.reduce((n, o) => n + o[0].length, 0);
  }
  tempoAte(dx, a) { return Math.abs(dx) / Math.max(1, Math.abs(Math.cos(a)) * D.vPedra); }
  /** Mira no dedo; perto de um asteroide, calcula sozinho onde ele vai estar. */
  mirar(tx, ty) {
    let alvo = null, m = 1e9; for (const a of this.ast) { const d = Math.hypot(a.x - tx, a.y - ty) - a.r; if (d < D.mira && d < m && a.y > -a.r * 0.6) { m = d; alvo = a; } }
    let x = tx, y = ty;
    if (alvo) for (let i = 0; i < 4; i++) { const tt = Math.hypot(x - this.px, y - this.py) / D.vPedra; x = alvo.x + alvo.vx * tt; y = alvo.y + alvo.vy * tt; }
    y = Math.min(y, this.py - 12); return { ang: angulo(x - this.px, y - this.py), x, y, alvo };
  }
  disparar(tx, ty) {
    if (this.estado !== 'jogo' || this.rec > 0) return false;
    const m = this.mirar(tx, ty), sp = this.superPronta; this.rec = D.recarga[this.quem];
    if (sp) { this.superPronta = false; this.super = 0; }
    this.ped.push({ x: this.px, y: this.py, vx: Math.cos(m.ang) * D.vPedra, vy: Math.sin(m.ang) * D.vPedra, sp, t: 0 });
    this.ev.push({ e: sp ? 'supertiro' : 'tiro', ang: m.ang }); return true;
  }
  usarSuper() { if (this.super >= 1 && !this.superPronta) { this.superPronta = true; this.ev.push({ e: 'superpronta' }); return true; } return false; }
  nasce(tp, x, y, vx, vy) {
    const T = D.tipos[tp], r = this.r, v = T.v[0] + r() * (T.v[1] - T.v[0]);
    if (x == null) { const m = tp === 'X' ? this.W * 0.32 : 60; x = m + r() * (this.W - 2 * m); y = -T.r - 20; const alvo = Math.min(this.W - m, Math.max(m, x + (r() - 0.5) * 360)); vy = v; vx = (alvo - x) / ((this.chao - y) / v); if (tp === 'X') { x = this.W * 0.5 + (r() < 0.5 ? -1 : 1) * this.W * 0.17; vx = 0; } }
    this.ast.push({ id: this.id++, tp, x, y, vx, vy, r: T.r, vida: T.vida, max: T.vida, giro: r() * 6, hit: 0 });
  }
  explodir(x, y, raio, dano, sp) {
    let n = 0; this.ev.push({ e: 'explosao', x, y, raio, sp });
    for (const a of [...this.ast]) if (Math.hypot(a.x - x, a.y - y) < raio + a.r) {
      a.vida -= dano; a.hit = 0.14; n++;
      if (a.vida <= 0) { a.morto = true; this.mortos++; this.combo++; const T = D.tipos[a.tp]; this.pontos += T.pts + Math.min(10, this.combo) * 5; this.super = Math.min(1, this.super + D.super.carga); this.ev.push({ e: 'destruido', x: a.x, y: a.y, r: a.r, tp: a.tp, pts: T.pts });
        for (let i = 0; i < (T.parte || 0); i++) { const k = (i - (T.parte - 1) / 2); this.nasce('P', a.x + k * 26, a.y - 8, k * 46, 58 + this.r() * 22); this.total++; } }
      else this.ev.push({ e: 'rachou', x: a.x, y: a.y, r: a.r });
    }
    return n;
  }
  update(dt) {
    if (this.estado !== 'jogo') return;
    this.t += dt; this.rec = Math.max(0, this.rec - dt); this.espera -= dt;
    if (!this.fila.length && this.espera <= 0 && this.onda < D.ondas.length - 1 && this.ast.length <= 1) { this.onda++; this.fila = [...D.ondas[this.onda][0]]; this.espera = 0.9; this.ev.push({ e: 'onda', n: this.onda + 1 }); }
    else if (this.fila.length && this.espera <= 0) { const tp = this.fila.shift(); this.nasce(tp); if (tp === 'X') this.ev.push({ e: 'gigante' }); this.espera = this.fila.length ? D.ondas[this.onda][1] : 2; }
    for (const a of this.ast) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.hit = Math.max(0, a.hit - dt);
      if (a.y + a.r * 0.7 >= this.chao) { a.morto = true; this.combo = 0; const d = D.tipos[a.tp].dano; this.integ = Math.max(0, this.integ - d); this.ev.push({ e: 'impacto', x: a.x, y: this.chao, r: a.r, d }); }
    }
    for (const p of this.ped) {
      p.t += dt; const n = 3; // passos menores: a pedra não atravessa asteroide pequeno
      for (let i = 0; i < n && !p.fim; i++) { const h = dt / n; p.vy += D.gravidade * h; p.x += p.vx * h; p.y += p.vy * h;
        for (const a of this.ast) if (!a.morto && Math.hypot(a.x - p.x, a.y - p.y) < a.r + 9) { p.fim = true; this.explodir(p.x, p.y, p.sp ? D.super.raio : D.raio[this.quem], p.sp ? D.super.dano : 1, p.sp); break; } }
      if (p.y > this.chao || p.x < -60 || p.x > this.W + 60) { p.fim = true; if (p.y > this.chao) this.ev.push({ e: 'pedraNoChao', x: p.x, y: this.chao }); }
    }
    this.ast = this.ast.filter(a => !a.morto); this.ped = this.ped.filter(p => !p.fim);
    if (this.integ <= 0) { this.estado = 'derrota'; this.ev.push({ e: 'derrota' }); }
    else if (this.onda === D.ondas.length - 1 && !this.fila.length && !this.ast.length) { this.estado = 'vitoria'; this.pontos += Math.round(this.integ) * 10; this.ev.push({ e: 'vitoria' }); }
  }
  /** Avanço da fase, 0 a 1. */
  get avanco() { return Math.min(1, this.mortos / this.total); }
}
