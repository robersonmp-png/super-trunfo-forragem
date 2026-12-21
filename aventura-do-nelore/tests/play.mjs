// play.mjs: o bot joga cada fase com várias sementes (vidas infinitas) e mostra se conclui.
import { Game } from '../js/core.js';
import { botInput } from './bot.mjs';
const seeds = +(process.argv[2] || 5), only = process.argv[3];
const out = [];
for (let ph = 0; ph < 6; ph++) {
  if (only !== undefined && +only !== ph) continue;
  for (let s = 0; s < seeds; s++) {
    const g = new Game(ph, 1000 + s * 17, { lives: 999 });
    const mem = {}; let steps = 0, deaths = 0, maxSteps = 60 * 60 * 12;
    while (g.status !== 'complete' && steps < maxSteps) {
      g.step(1 / 60, botInput(g, mem)); g.events.length = 0; steps++;
      if (g.status === 'dead') { deaths++; g.restart(); }
    }
    out.push({ fase: ph + 1, seed: s, ok: g.status === 'complete', mortes: deaths, tempo: Math.round(steps / 60), bossHp: g.boss ? g.boss.hp : '-', vivos: g.enemies.filter(e => e.alive).length });
  }
}
console.table(out);
const fail = out.filter(o => !o.ok);
console.log(fail.length ? `FALHOU em ${fail.length}` : 'todas concluídas');
process.exit(fail.length ? 1 : 0);
