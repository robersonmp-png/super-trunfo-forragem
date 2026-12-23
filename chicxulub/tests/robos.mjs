// robos.mjs: jogadores automáticos simples, usados nos testes para provar que as fases têm saída.
import { Corrida, CAIXA } from '../js/sim-run.js';
import { Defesa } from '../js/sim-defense.js';
import { Luta } from '../js/sim-fight.js';
import { rng } from '../js/rng.js';
const DT = 1 / 60;
export function correr(seed, { reacao = 1, erro = 0 } = {}) {
  const g = new Corrida({ seed }), r = rng(seed + 1);
  for (let i = 0; i < 60 * 90 && g.estado === 'jogo'; i++) {
    for (const o of g.obs) if (!o.visto && o.tipo !== 'galoAlto' && g.y <= 0) { const dx = g.posObs(o) - g.x; if (dx > 0 && dx < (g.vel + o.v) * 0.27 * reacao) { o.visto = true; if (r() >= erro) g.pular(); } }
    g.update(DT);
  }
  return g;
}
export function defender(quem, seed, { cadencia = 0.5, erro = 30, W = 960 } = {}) {
  const g = new Defesa({ quem, W, seed }), r = rng(seed + 9); let c = 0;
  for (let i = 0; i < 60 * 240 && g.estado === 'jogo'; i++) {
    c -= DT; const a = g.ast.filter(q => q.y > 0).sort((p, q) => q.y - p.y)[0]; if (a && c <= 0) { if (g.super >= 1) g.usarSuper(); if (g.disparar(a.x + (r() - 0.5) * 2 * erro, a.y + (r() - 0.5) * 2 * erro)) c = cadencia; } g.update(DT);
  }
  return g;
}
export function lutar(quem, seed, { habil = 0.5, tentativa = 0, max = 300 } = {}) {
  const g = new Luta({ quem, seed, tentativa }), r = rng(seed + 4); g.comecar(); let c = 0, inp = {}; const vistos = {};
  for (let i = 0; i < 60 * max && g.estado === 'jogo'; i++) {
    const p = g.p, b = g.b, d = b.x - p.x; c -= DT; vistos[b.st] = 1;
    if (c <= 0) {
      c = 0.16; inp = { ax: 0 };
      const perigo = (b.st === 'garra' && Math.abs(d) < 220) || g.proj.some(q => q.de === 'b' && Math.abs(q.x - p.x) < 130) || (g.raio && g.raio.t < 0.5) || (b.st === 'raio' && b.ts > 0.7) || (b.st === 'salto' && b.fez === 1 && b.vh < 0), zona = g.zonas.find(z => Math.abs(z.x - p.x) < 75);
      if (zona && r() < habil) inp.ax = p.x < zona.x ? -1 : 1;
      else if (perigo && r() < habil) inp.def = true;
      else if (p.en >= 100) g.supremo();
      else if (Math.abs(d) > 170) { inp.ax = Math.sign(d); if (p.en > 45 && r() < 0.18) { p.seguraP = 0.05; g.soltarPoder(); } }
      else if (r() < 0.75) g.atacar();
    }
    g.update(DT, inp);
  }
  return Object.assign(g, { vistos });
}
