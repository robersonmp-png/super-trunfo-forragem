// Testes automáticos das mecânicas críticas. Rodar com: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/core.js';
import { generate, validate, reachable } from '../js/level.js';
import { COLS, ROWS, TILE, PHASES, CAPS, BOMB, BOSS } from '../js/config.js';

const STEP = 1 / 60;
const run = (g, secs, inp = {}) => { for (let i = 0; i < Math.round(secs * 60); i++) g.step(STEP, typeof inp === 'function' ? inp(i) : inp); };

/** Fase vazia e controlada: só bordas e pilares, sem blocos nem inimigos. */
function emptyGame(phase = 0) {
  const g = new Game(phase, 1);
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) if (g.grid[y][x] !== TILE.WALL) g.grid[y][x] = TILE.FLOOR;
  g.hidden.clear(); g.enemies = []; g.totalEnemies = 0; g.exit = null;
  if (g.phase.pattern !== 'arena') { g.player.x = 1; g.player.y = 1; }
  return g;
}
const put = (g, x, y) => { g.player.x = x; g.player.y = y; };

// ---------- mapa ----------
test('mapas: 300 sementes por fase são válidos (bordas, conexão, saída escondida e alcançável, inimigos longe)', () => {
  for (let ph = 0; ph < PHASES.length; ph++) {
    for (let s = 0; s < 300; s++) {
      const lv = generate(ph, s * 7 + 3);
      const v = validate(lv, PHASES[ph]);
      assert.ok(v.ok, `fase ${ph + 1} semente ${s}: ${v.errs.join(', ')}`);
    }
  }
});

test('mapas: mesma semente gera o mesmo mapa (reinício restaura o cenário)', () => {
  const a = generate(2, 99), b = generate(2, 99);
  assert.deepEqual(a.grid, b.grid);
  assert.deepEqual([...a.items], [...b.items]);
  assert.deepEqual(a.exit, b.exit);
});

// ---------- movimento ----------
test('movimento: não atravessa a borda nem pilares', () => {
  const g = emptyGame();
  run(g, 2, { dx: -1, dy: 0 }); assert.equal(g.player.x, 1);
  run(g, 2, { dx: 0, dy: -1 }); assert.equal(g.player.y, 1);
  put(g, 1, 2); run(g, 2, { dx: 1, dy: 0 }); // (2,2) é pilar
  assert.equal(g.player.x, 1);
});

test('movimento: alinha sozinho na quina (curva sem travar)', () => {
  const g = emptyGame();
  put(g, 1, 1.3); // meio desalinhado
  run(g, 1, { dx: 1, dy: 0 });
  assert.equal(g.player.y, 1, 'voltou para a linha');
  assert.ok(g.player.x > 2, 'e seguiu em frente');
});

test('movimento: diagonal no joystick não trava nem atravessa paredes', () => {
  const g = emptyGame();
  run(g, 3, { dx: 0.7, dy: 0.7 });
  const cx = Math.round(g.player.x), cy = Math.round(g.player.y);
  assert.notEqual(g.grid[cy][cx], TILE.WALL);
  assert.ok(g.player.x > 1.5 || g.player.y > 1.5);
});

test('movimento: 20 mil passos aleatórios em todas as fases sem sair do mapa nem entrar em obstáculo', () => {
  for (let ph = 0; ph < PHASES.length; ph++) {
    const g = new Game(ph, 77 + ph);
    g.player.invuln = 1e9;
    let dx = 1, dy = 0;
    for (let i = 0; i < 20000; i++) {
      if (i % 23 === 0) { const r = Math.sin(i * 12.9898 + ph) * 43758.5453 % 1; const a = Math.abs(r) * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a); }
      g.step(STEP, { dx, dy, bomb: i % 97 === 0 });
      const p = g.player;
      assert.ok(p.x >= 1 && p.y >= 1 && p.x <= COLS - 2 && p.y <= ROWS - 2, `fora do mapa na fase ${ph + 1}`);
      const t = g.grid[Math.round(p.y)][Math.round(p.x)];
      assert.ok(t === TILE.FLOOR || t === TILE.WATER, `dentro de obstáculo na fase ${ph + 1}`);
      assert.ok(Math.abs(p.x - Math.round(p.x)) < 1e-6 || Math.abs(p.y - Math.round(p.y)) < 1e-6, 'fora do trilho da grade');
      if (g.status === 'dead') g.restart();
      g.events.length = 0;
    }
  }
});

test('movimento: Nelore sai de cima da própria placa, mas não volta para ela', () => {
  const g = emptyGame();
  g.step(STEP, { bomb: true });
  assert.equal(g.bombs.length, 1);
  run(g, 0.5, { dx: 1, dy: 0 });
  assert.ok(g.player.x >= 2, 'saiu');
  run(g, 0.5, { dx: -1, dy: 0 });
  assert.ok(g.player.x >= 2 - 1e-9, 'não voltou para dentro da placa');
});

test('movimento: água do Pantanal deixa o Nelore mais lento', () => {
  const a = emptyGame(), b = emptyGame();
  b.grid[1][1] = TILE.WATER; b.grid[1][2] = TILE.WATER; b.grid[1][3] = TILE.WATER;
  run(a, 0.3, { dx: 1, dy: 0 }); run(b, 0.3, { dx: 1, dy: 0 });
  assert.ok(b.player.x < a.player.x);
});

// ---------- placas e explosões ----------
test('explosão: alcance em cruz respeita paredes e limites', () => {
  const g = emptyGame();
  put(g, 1, 1); g.player.range = 5;
  g.placeBomb(false);
  g.bombs[0].timer = 0;
  g.player.invuln = 99;
  g.step(STEP, {});
  const f = (x, y) => g.fire[y * COLS + x] > 0;
  assert.ok(f(1, 1) && f(6, 1) && f(1, 6));
  assert.ok(!f(7, 1), 'alcance 5');
  assert.ok(!f(0, 1) && !f(1, 0), 'não sai pela borda');
  assert.ok(!f(2, 2), 'não vai na diagonal');
});

test('explosão: para no primeiro bloco e o destrói; parede não é destruída', () => {
  const g = emptyGame();
  g.grid[1][3] = TILE.BLOCK; g.grid[1][4] = TILE.BLOCK;
  g.player.range = 5; g.placeBomb(false); g.bombs[0].timer = 0; g.player.invuln = 99;
  run(g, 0.6);
  assert.equal(g.grid[1][3], TILE.FLOOR, 'bloco 1 destruído');
  assert.equal(g.grid[1][4], TILE.BLOCK, 'bloco 2 protegido');
  assert.equal(g.grid[2][2], TILE.WALL);
});

test('placa gigante: atravessa blocos, tem alcance maior e não passa paredes', () => {
  const g = emptyGame();
  g.grid[1][3] = TILE.BLOCK; g.grid[1][4] = TILE.BLOCK;
  g.player.giant = 1; g.player.range = 2;
  assert.ok(g.placeBomb(true));
  assert.equal(g.bombs[0].range, 2 + BOMB.giantBonus);
  g.bombs[0].timer = 0; g.player.invuln = 99;
  run(g, 0.6);
  assert.equal(g.grid[1][3], TILE.FLOOR); assert.equal(g.grid[1][4], TILE.FLOOR);
  assert.equal(g.player.giant, 0);
});

test('reação em cadeia e explosões simultâneas', () => {
  const g = emptyGame();
  g.player.bombs = 3; g.player.range = 2; g.player.invuln = 99;
  g.placeBomb(false); put(g, 3, 1); g.placeBomb(false); put(g, 5, 1); g.placeBomb(false);
  g.bombs[0].timer = 0;
  g.step(STEP, {});
  assert.equal(g.bombs.length, 0, 'as três explodiram juntas');
  assert.ok(g.fire[1 * COLS + 7] > 0);
});

test('placas: não empilha na mesma casa e respeita o limite', () => {
  const g = emptyGame();
  g.player.bombs = 2;
  assert.ok(g.placeBomb(false));
  assert.ok(!g.placeBomb(false), 'mesma casa');
  put(g, 3, 1); assert.ok(g.placeBomb(false));
  put(g, 5, 1); assert.ok(!g.placeBomb(false), 'limite de 2');
});

test('o Nelore é atingido pela própria explosão; o escudo protege uma vez', () => {
  const g = emptyGame();
  g.player.shield = 1;
  g.placeBomb(false); g.bombs[0].timer = 0;
  g.step(STEP, {});
  assert.equal(g.status, 'playing'); assert.equal(g.player.shield, 0);
  run(g, 2.5);
  put(g, 1, 1); g.placeBomb(false); g.bombs[0].timer = 0; g.step(STEP, {});
  assert.equal(g.status, 'dying');
});

// ---------- artefatos ----------
test('artefatos: cada um ativa e nenhum passa do limite', () => {
  const g = emptyGame();
  for (const t of ['bomb', 'fire', 'speed', 'kick', 'giant', 'shield', 'detonator', 'life']) for (let i = 0; i < 20; i++) g.collect(t);
  const p = g.player;
  assert.equal(p.bombs, CAPS.bombs); assert.equal(p.range, CAPS.range); assert.equal(p.speed, CAPS.speed);
  assert.equal(p.kick, 1); assert.equal(p.giant, CAPS.giant); assert.equal(p.shield, 1); assert.equal(p.detonator, 1);
  assert.equal(g.lives, CAPS.lives);
});

test('artefato escondido aparece ao quebrar o bloco e é coletado ao passar', () => {
  const g = emptyGame();
  g.grid[1][3] = TILE.BLOCK; g.hidden.set(1 * COLS + 3, 'fire');
  const r0 = g.player.range;
  g.placeBomb(false); g.bombs[0].timer = 0; g.player.invuln = 99;
  run(g, 0.7);
  assert.ok(g.revealed.has(1 * COLS + 3));
  run(g, 1.5, { dx: 1, dy: 0 });
  assert.equal(g.player.range, r0 + 1);
});

test('chute: placa desliza até o obstáculo e para antes dele (não atravessa)', () => {
  const g = emptyGame();
  g.player.kick = 1;
  g.grid[1][8] = TILE.BLOCK;
  put(g, 3, 1); g.placeBomb(false);
  put(g, 2, 1); g.player.dir = [1, 0];
  g.bombs[0].passable = false;
  g.step(STEP, { kick: true });
  assert.ok(g.bombs[0].slide);
  run(g, 1.2);
  assert.equal(g.bombs[0].x, 7, 'parou encostada no bloco');
  assert.equal(g.grid[1][8], TILE.BLOCK);
});

test('chute: andando contra a placa também chuta; sem o poder, não chuta', () => {
  const g = emptyGame();
  put(g, 3, 1); g.placeBomb(false); put(g, 1, 1); g.bombs[0].passable = false;
  run(g, 0.6, { dx: 1, dy: 0 });
  assert.equal(g.bombs[0].x, 3, 'sem chute a placa fica');
  g.player.kick = 1;
  run(g, 0.3, { dx: 1, dy: 0 });
  assert.ok(g.bombs[0].x > 3 || g.bombs[0].slide, 'com chute ela anda');
});

test('detonação especial explode a placa mais antiga na hora', () => {
  const g = emptyGame();
  g.player.detonator = 1; g.player.bombs = 2; g.player.invuln = 99;
  g.placeBomb(false); put(g, 5, 1); g.placeBomb(false);
  g.step(STEP, { detonate: true });
  assert.equal(g.bombs.length, 1);
  assert.equal(g.bombs[0].x, 5);
});

// ---------- inimigos ----------
test('inimigos: nunca entram em obstáculos nem ficam parados para sempre', () => {
  for (let ph = 0; ph < 5; ph++) {
    const g = new Game(ph, 500 + ph);
    g.player.invuln = 1e9;
    const start = g.enemies.map(e => [e.x, e.y]);
    const moved = g.enemies.map(() => 0);
    for (let i = 0; i < 60 * 40; i++) {
      g.step(STEP, {});
      g.enemies.forEach((e, j) => {
        const t = g.grid[Math.round(e.y)][Math.round(e.x)];
        assert.ok(t === TILE.FLOOR || t === TILE.WATER, `inimigo em obstáculo na fase ${ph + 1}`);
        assert.ok(Math.abs(e.x - Math.round(e.x)) < 1e-6 || Math.abs(e.y - Math.round(e.y)) < 1e-6, 'inimigo fora do trilho');
        moved[j] += Math.abs(e.x - start[j][0]) + Math.abs(e.y - start[j][1]);
      });
    }
    moved.forEach((m, j) => assert.ok(m > 0, `inimigo ${j} da fase ${ph + 1} nunca se moveu`));
  }
});

test('inimigos: todos podem ser derrotados por explosão', () => {
  for (let ph = 0; ph < 5; ph++) {
    const g = new Game(ph, 9);
    for (const e of g.enemies) { g.fire[e.y * COLS + e.x] = 0.5; }
    g.step(STEP, {});
    assert.ok(g.enemies.every(e => !e.alive), `fase ${ph + 1}`);
  }
});

test('inimigos: placa no caminho faz o inimigo voltar (não atravessa placa)', () => {
  const g = emptyGame();
  const e = g.makeEnemy('cigarra', 5, 1); e.wait = 0; g.enemies.push(e); g.totalEnemies = 1;
  g.player.invuln = 99;
  put(g, 3, 1); g.placeBomb(false); put(g, 1, 3);
  for (let i = 0; i < 120; i++) { g.step(STEP, {}); assert.ok(Math.round(e.x) !== 3 || Math.round(e.y) !== 1 || !e.alive); }
});

// ---------- progressão ----------
test('porteira: só abre com todos os inimigos eliminados e conclui a fase', () => {
  const g = emptyGame();
  g.exit = [5, 1]; g.grid[1][5] = TILE.BLOCK;
  const e = g.makeEnemy('cigarra', 9, 7); e.wait = 1e9; g.enemies.push(e); g.totalEnemies = 1;
  put(g, 3, 1); g.placeBomb(false); put(g, 1, 3); run(g, 3.5);
  assert.ok(g.exitRevealed); assert.ok(!g.exitOpen);
  put(g, 5, 1); run(g, 0.2);
  assert.equal(g.status, 'playing', 'não sai com inimigo vivo');
  g.killEnemy(e); run(g, 0.2);
  assert.ok(g.exitOpen);
  assert.equal(g.status, 'cleared');
  run(g, 2.5);
  assert.equal(g.status, 'complete');
  assert.ok(g.result.total > 0 && g.result.stars >= 1);
});

test('reinício restaura blocos, inimigos e artefatos, e mantém as vidas', () => {
  const g = new Game(0, 42);
  const grid0 = JSON.stringify(g.grid), en0 = JSON.stringify(g.enemies.map(e => [e.x, e.y])), it0 = JSON.stringify([...g.hidden]);
  g.player.invuln = 99;
  run(g, 5, i => ({ dx: 1, bomb: i % 50 === 0 }));
  g.lives = 2;
  g.restart();
  assert.equal(JSON.stringify(g.grid), grid0);
  assert.equal(JSON.stringify(g.enemies.map(e => [e.x, e.y])), en0);
  assert.equal(JSON.stringify([...g.hidden]), it0);
  assert.equal(g.lives, 2);
  assert.equal(g.bombs.length, 0);
});

// ---------- chefão ----------
test('Minotauro: recebe dano, fica invulnerável por um instante, muda de etapa e, ao cair, conclui a fase', () => {
  const g = new Game(5, 3);
  const b = g.boss;
  assert.equal(b.hp, BOSS.hp);
  g.player.invuln = 1e9;
  const hitAt = () => { g.fire[Math.round(b.y) * COLS + Math.round(b.x)] = 0.5; g.step(STEP, {}); };
  hitAt();
  assert.equal(b.hp, BOSS.hp - 1);
  hitAt(); assert.equal(b.hp, BOSS.hp - 1, 'invulnerável logo após o golpe');
  const stages = new Set([b.stage]);
  for (let i = 0; i < 40 && b.alive; i++) { b.invuln = 0; b.roarT = 0; hitAt(); stages.add(b.stage); }
  assert.deepEqual([...stages].sort(), [0, 1, 2]);
  assert.ok(!b.alive);
  run(g, 6);
  assert.equal(g.status, 'complete');
});

test('Minotauro: investida para na parede e ele fica tonto; placa no caminho explode nele', () => {
  const g = emptyGame(5);
  const b = g.makeEnemy('minotauro', 12, 1); b.wait = 0; g.enemies = [b]; g.totalEnemies = 1;
  g.player.invuln = 1e9; put(g, 1, 1);
  b.cooldown = 0;
  let sawCharge = false, sawStun = false;
  for (let i = 0; i < 60 * 8 && !sawStun; i++) { g.step(STEP, {}); if (b.state === 'charge') sawCharge = true; if (b.state === 'stun') sawStun = true; }
  assert.ok(sawCharge && sawStun);
  // placa no caminho
  const g2 = emptyGame(5);
  const b2 = g2.makeEnemy('minotauro', 12, 1); g2.enemies = [b2]; g2.totalEnemies = 1;
  g2.player.invuln = 1e9;
  put(g2, 6, 1); g2.placeBomb(false); put(g2, 1, 1); g2.bombs[0].passable = false; g2.bombs[0].timer = 99;
  b2.state = 'charge'; b2.dir = [-1, 0]; b2.tx = b2.x; b2.ty = b2.y; b2.wait = 0;
  for (let i = 0; i < 120; i++) g2.step(STEP, {});
  assert.ok(b2.hp < BOSS.hp, 'a placa explodiu no Minotauro');
});

test('Minotauro: na etapa 2 a investida quebra fardos', () => {
  const g = emptyGame(5);
  const b = g.makeEnemy('minotauro', 12, 5); g.enemies = [b]; g.totalEnemies = 1;
  b.hp = 7; b.stage = 1; g.player.invuln = 1e9; put(g, 1, 5);
  g.grid[5][9] = TILE.BLOCK;
  b.state = 'charge'; b.dir = [-1, 0]; b.tx = b.x; b.ty = b.y; b.wait = 0;
  for (let i = 0; i < 90; i++) g.step(STEP, {});
  assert.equal(g.grid[5][9], TILE.FLOOR);
});
