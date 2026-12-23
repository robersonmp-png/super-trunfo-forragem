// sim-run.js: regras da Fase 1 (corrida). Sem tela: pode ser testado no Node.
import { CORRIDA as C } from './config.js';
import { rng } from './rng.js';

export const dist = t => C.v0 * t + (C.v1 - C.v0) * t * t / (2 * C.duracao);
/** Caixas de colisão relativas à posição: [meia largura, base, topo], um pouco menores que o desenho. */
export const CAIXA = { gato: [17, 0, 36], cao: [26, 0, 44], galoBaixo: [20, 22, 54], galoAlto: [20, 158, 196] };
export const HEROI = [13, 6, 96];

/** Percurso: cada obstáculo é marcado pela hora em que cruza com o jogador, então a distância entre eles é sempre justa. */
export function percurso(seed) {
  const r = rng(seed), obs = [], itens = []; let t = 3, n = 0, ant = '';
  const VEL = { gato: 0, cao: 85, galoBaixo: 75, galoAlto: 75 };
  while (t < C.duracao - 3) {
    const k = t / C.duracao; let tipo;
    if (n < 2) tipo = 'gato'; else if (n < 4) tipo = 'cao'; else if (n === 4) tipo = 'galoBaixo'; else if (n === 5) tipo = 'galoAlto';
    else { const q = r(); tipo = q < 0.34 ? 'gato' : q < 0.64 ? 'cao' : q < 0.84 ? 'galoBaixo' : 'galoAlto'; if (tipo === ant && tipo === 'galoAlto') tipo = 'gato'; }
    ant = tipo;
    const põe = (tp, dt = 0) => obs.push({ tipo: tp, t: t + dt, v: VEL[tp], x: dist(t + dt), h: 0, var: (r() * 3) | 0, id: obs.length });
    põe(tipo);
    if (tipo === 'gato' && k > 0.35 && r() < 0.4) põe('gato', 46 / (C.v0 + (C.v1 - C.v0) * k)); // dupla de gatos colados
    const X = dist(t); // cristais em arco por cima (ou em linha por baixo do galo alto)
    if (n % 2 === 0) for (let i = -2; i <= 2; i++) itens.push({ tipo: 'cristal', x: X + i * 46, y: tipo === 'galoAlto' ? 50 : 168 - i * i * 15 });
    n++;
    t += C.folga0 + (C.folga1 - C.folga0) * k + r() * C.folgaExtra;
  }
  for (const k of [0.3, 0.55, 0.8]) itens.push({ tipo: 'vida', x: dist(C.duracao * k) + 60, y: 150 });
  itens.forEach((q, i) => q.id = i);
  return { obs, itens, fim: dist(C.duracao) };
}

export class Corrida {
  constructor({ seed = 7 } = {}) {
    Object.assign(this, percurso(seed)); this.t = 0; this.y = 0; this.vy = 0; this.pulos = 0; this.vidas = C.vidas; this.inv = 0; this.pontos = 0; this.cristais = 0; this.estado = 'jogo'; this.ev = [];
  }
  get x() { return dist(this.t); }
  get vel() { return C.v0 + (C.v1 - C.v0) * this.t / C.duracao; }
  posObs(o) { return o.x + o.v * (o.t - this.t); }
  pular() {
    if (this.estado !== 'jogo') return false;
    if (this.y <= 0) { this.vy = C.pulo; this.y = 0.01; this.pulos = 1; this.ev.push({ e: 'pulo' }); return true; }
    if (this.pulos < 2) { this.vy = C.pulo2; this.pulos = 2; this.ev.push({ e: 'pulo2' }); return true; }
    this.guardado = 0.13; return false; // toque um pouco antes de cair ainda vale
  }
  update(dt) {
    if (this.estado !== 'jogo') return;
    this.t += dt; this.inv = Math.max(0, this.inv - dt); this.guardado = Math.max(0, (this.guardado || 0) - dt);
    if (this.y > 0) { this.y += this.vy * dt - C.gravidade * dt * dt / 2; this.vy -= C.gravidade * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.pulos = 0; this.ev.push({ e: 'chao' }); if (this.guardado > 0) this.pular(); } }
    const X = this.x;
    for (const o of this.obs) {
      if (o.fora) continue; const dx = this.posObs(o) - X; if (dx < -260) { o.fora = true; continue; } if (dx > 90) continue;
      const [w, b, tp] = CAIXA[o.tipo];
      if (!o.bateu && this.inv <= 0 && Math.abs(dx) < w + HEROI[0] && this.y + HEROI[1] < tp && this.y + HEROI[2] > b) { o.bateu = true; this.vidas--; this.inv = C.invencivel; this.ev.push({ e: 'dano', tipo: o.tipo }); if (this.vidas <= 0) { this.estado = 'derrota'; this.ev.push({ e: 'derrota' }); return; } }
      else if (!o.passou && dx < -w - 14) { o.passou = true; if (!o.bateu) this.pontos += 20; }
    }
    for (const q of this.itens) {
      if (q.pego) continue; const dx = q.x - X; if (Math.abs(dx) < 34 && q.y > this.y - 14 && q.y < this.y + 128) { q.pego = true; if (q.tipo === 'vida') { this.vidas = Math.min(C.vidas, this.vidas + 1); this.ev.push({ e: 'vida', q }); } else { this.cristais++; this.pontos += C.pontosCristal; this.ev.push({ e: 'cristal', q }); } }
    }
    if (this.t >= C.duracao) { this.estado = 'vitoria'; this.pontos += this.vidas * 200; this.ev.push({ e: 'vitoria' }); }
  }
}
