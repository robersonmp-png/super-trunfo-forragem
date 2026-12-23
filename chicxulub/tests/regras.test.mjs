// Uso: node --test tests/regras.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { correr, defender, lutar } from './robos.mjs';
import { Corrida, percurso } from '../js/sim-run.js'; import { Defesa } from '../js/sim-defense.js'; import { Luta } from '../js/sim-fight.js';
import { LUTA, CORRIDA } from '../js/config.js';
const DT = 1 / 60, passos = (g, s, inp) => { for (let i = 0; i < s * 60; i++) g.update(DT, inp); };
const luta = q => { const g = new Luta({ quem: q || 'daniel' }); g.comecar(); g.passoChefe = () => {}; return g; };

test('corrida: o percurso sempre pode ser vencido sem dano', () => { for (let s = 1; s <= 25; s++) { const g = correr(s); assert.equal(g.estado, 'vitoria', `semente ${s}`); assert.equal(g.vidas, CORRIDA.vidas, `semente ${s}`); } });
test('corrida: quem não pula perde; galo alto só acerta quem pula', () => { const g = new Corrida(); passos(g, 70); assert.equal(g.estado, 'derrota'); const h = new Corrida(); h.obs = h.obs.filter(o => o.tipo === 'galoAlto'); passos(h, 70); assert.equal(h.vidas, 5); assert.ok(percurso(7).obs.some(o => o.tipo === 'galoAlto')); });
test('corrida: pulo duplo sobe mais e não existe terceiro pulo', () => { const g = new Corrida(); g.obs = []; g.pular(); passos(g, 0.3); const a = g.y; g.pular(); passos(g, 0.2); assert.ok(g.y > a); assert.equal(g.pular(), false); });
test('defesa: vence quem atira, perde quem fica parado', () => { for (const q of ['daniel', 'aline']) for (const W of [810, 960, 1215]) { const g = defender(q, 2, { cadencia: 0.7, erro: 50, W }); assert.equal(g.estado, 'vitoria', `${q} ${W}`); } const p = new Defesa(); passos(p, 240); assert.equal(p.estado, 'derrota'); });
test('defesa: asteroide grande pede vários tiros e se parte', () => { const g = new Defesa(); g.espera = 99; g.nasce('G', 480, 150, 0, 0); for (let i = 0; i < 3; i++) { assert.ok(g.ast.some(a => a.tp === 'G')); const a = g.ast[0]; g.disparar(a.x, a.y); passos(g, 0.6); } assert.ok(!g.ast.some(a => a.tp === 'G')); assert.equal(g.ast.filter(a => a.tp === 'P').length, 2); });
test('luta: todos os ataques do jogador acertam e gastam energia', () => {
  for (const q of ['daniel', 'aline']) {
    for (const n of ['soco1', 'soco2', 'chute', 'aereo', 'carregado']) { const g = luta(q); g.p.x = g.b.x - 100; g.golpe(n); passos(g, 0.8); assert.ok(g.b.vida < g.b.max, `${q} ${n}`); }
    let g = luta(q); g.p.seguraP = 0.05; g.soltarPoder(); assert.ok(g.p.en < LUTA.energia0); passos(g, 1.2); assert.ok(g.b.vida < g.b.max, 'rajada');
    g = luta(q); g.p.en = 80; g.p.seguraP = 0.6; g.soltarPoder(); passos(g, 1.6); assert.ok(g.b.max - g.b.vida >= 30, 'especial');
    g = luta(q); g.p.en = 100; assert.ok(g.supremo()); passos(g, 3.2); assert.ok(g.b.max - g.b.vida >= 80, 'supremo'); assert.equal(g.sup, null); assert.ok(g.p.st === 'livre'); assert.ok(g.p.inv <= 1, 'invencibilidade acaba');
  }
});
test('luta: segurar ataque carrega o golpe; esquiva e defesa protegem', () => {
  const g = luta(); g.p.x = g.b.x - 100; g.atacar(); passos(g, 1.1, { atk: true }); assert.equal(g.p.st, 'carga'); passos(g, 0.1, {}); assert.equal(g.p.golpe, 'carregado');
  const d = luta(); passos(d, 0.1, { def: true }); d.ferirHeroi(10, 900); assert.ok(d.p.vida > 97); const e = luta(); e.esquivar(-1); assert.equal(e.ferirHeroi(10, 900), false); assert.equal(e.p.vida, 100);
});
test('luta: cada ataque do chefe funciona e termina', () => {
  for (const a of ['garra', 'bolas', 'explosoes', 'teleporte', 'salto', 'raio', 'esfera', 'cura', 'anda']) { const g = new Luta({ seed: 4 }); g.comecar(); g.b.forma = 3; g.b.vida = 200; g.p.x = g.b.x - (a === 'garra' ? 120 : a === 'anda' ? 500 : 260); g.ir(a); let saiu = false; const v = g.p.vida, bv = g.b.vida; let bv2 = bv; for (let i = 0; i < 60 * 5; i++) { g.update(DT, {}); bv2 = Math.max(bv2, g.b.vida); if (g.b.st !== a) { saiu = true; if (i > 200) break; } } assert.ok(saiu, `${a} terminou`); if (a === 'cura') assert.ok(bv2 > bv); else if (!['teleporte', 'anda'].includes(a)) assert.ok(g.p.vida < v, `${a} fere`); }
});
test('luta: três formas, vitória só com a vida zerada, sem travar', () => { for (const q of ['daniel', 'aline']) for (let s = 1; s <= 12; s++) { const g = lutar(q, s, { habil: 0.4 }); assert.equal(g.estado, 'vitoria', `${q} ${s} ${g.b.st}`); assert.equal(g.b.vida, 0); assert.equal(g.b.forma, 3); } });
test('luta: parado perde; nova tentativa vem mais fraca', () => { const g = new Luta(); g.comecar(); passos(g, 240, {}); assert.equal(g.estado, 'derrota'); assert.ok(new Luta({ tentativa: 2 }).alivio < 1); });
