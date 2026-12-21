// bot.mjs: um jogador automático simples, usado só nos testes para provar que cada fase pode ser concluída.
import { COLS, ROWS, TILE } from '../js/config.js';
import { DIRS } from '../js/core.js';

const key = (x, y) => y * COLS + x;

function blastCells(g, bx, by, range, giant) {
  const s = [key(bx, by)];
  for (const [dx, dy] of DIRS) for (let i = 1; i <= range; i++) {
    const x = bx + dx * i, y = by + dy * i, t = g.tile(x, y);
    if (t === TILE.WALL) break;
    s.push(key(x, y));
    if (t === TILE.BLOCK && !giant) break;
  }
  return s;
}

function danger(g, extra) {
  const d = new Map(); // casa -> segundos até o fogo
  for (let k = 0; k < g.fire.length; k++) if (g.fire[k] > 0) d.set(k, 0);
  const list = g.bombs.map(b => ({ x: Math.round(b.fx), y: Math.round(b.fy), r: b.range, giant: b.giant, t: b.timer }));
  if (extra) list.push(extra);
  for (const b of list) for (const k of blastCells(g, b.x, b.y, b.r, b.giant)) d.set(k, Math.min(d.get(k) ?? 99, b.t));
  return d;
}

function enemyNear(g, x, y, r) {
  return g.enemies.some(e => e.alive && Math.abs(e.x - x) + Math.abs(e.y - y) <= r);
}

/** BFS por casas livres; devolve o caminho até a primeira casa que satisfaz goal. */
function bfs(g, sx, sy, goal, opts = {}) {
  const { dmap, avoidEnemies = 1, maxLen = 99, allowStartBomb = true } = opts;
  const start = key(sx, sy);
  const prev = new Map([[start, -1]]);
  const dist = new Map([[start, 0]]);
  const q = [start];
  const spd = 3;
  while (q.length) {
    const k = q.shift();
    const x = k % COLS, y = (k / COLS) | 0;
    if (goal(x, y, k) && k !== start) {
      const path = [];
      let c = k;
      while (c !== start) { path.unshift(c); c = prev.get(c); }
      return path;
    }
    if (dist.get(k) >= maxLen) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, nk = key(nx, ny);
      if (prev.has(nk)) continue;
      if (!g.isFloor(nx, ny)) continue;
      if (g.bombAt(nx, ny) || g.bombAtRounded(nx, ny)) continue;
      if (g.fire[nk] > 0) continue;
      if (avoidEnemies && enemyNear(g, nx, ny, avoidEnemies) && !goal(nx, ny, nk)) continue;
      const arrive = (dist.get(k) + 1) / spd;
      if (dmap && dmap.has(nk) && Math.abs(dmap.get(nk) - arrive) < 0.9) continue;
      prev.set(nk, k); dist.set(nk, dist.get(k) + 1); q.push(nk);
    }
  }
  if (goal(sx, sy, start)) return [];
  return null;
}

export function botInput(g, mem = {}) {
  const p = g.player;
  const inp = { dx: 0, dy: 0 };
  if (g.status !== 'playing') return inp;
  const cx = Math.round(p.x), cy = Math.round(p.y);
  const here = key(cx, cy);
  // segue até o centro da casa escolhida antes de decidir de novo
  if (mem.target) {
    const [tx, ty] = mem.target;
    const done = Math.abs(p.x - tx) < 0.04 && Math.abs(p.y - ty) < 0.04;
    if (!done && g.fire[key(tx, ty)] <= 0 && !enemyNear(g, tx, ty, 1.5) && !(g.bombAt(tx, ty) && !(tx === cx && ty === cy)) && (mem.stuck = (mem.stuck || 0) + 1) < 40) return steer(p, tx, ty);
    mem.target = null; mem.stuck = 0;
  }
  const dm = danger(g);
  const safeCell = (x, y, k) => !dm.has(k) && !enemyNear(g, x, y, 1);

  let path = null;
  if (dm.has(here)) {
    path = bfs(g, cx, cy, safeCell, { dmap: dm }) || bfs(g, cx, cy, safeCell, { avoidEnemies: 0 });
  } else {
    // vale a pena soltar uma placa aqui?
    const boss = g.boss;
    const useful = () => {
      const cells = blastCells(g, cx, cy, p.range, false);
      const hitsBlock = cells.some(k => g.grid[(k / COLS) | 0][k % COLS] === TILE.BLOCK);
      const hitsEnemy = g.enemies.some(e => e.alive && cells.includes(key(Math.round(e.x), Math.round(e.y))));
      const nearEnemy = g.enemies.some(e => e.alive && Math.abs(e.x - cx) + Math.abs(e.y - cy) <= 2);
      return hitsBlock || hitsEnemy || nearEnemy || (boss && boss.alive && (boss.x === cx || boss.y === cy));
    };
    if (g.bombs.length < p.bombs && !g.bombAt(cx, cy) && Math.abs(p.x - cx) < 0.25 && Math.abs(p.y - cy) < 0.25 && useful()) {
      const extra = { x: cx, y: cy, r: p.range, giant: false, t: 2.6 };
      const dm2 = danger(g, extra);
      const esc = bfs(g, cx, cy, (x, y, k) => !dm2.has(k) && !enemyNear(g, x, y, 1), { dmap: dm2, allowStartBomb: true, maxLen: 8 });
      if (esc && esc.length && esc.length <= 6) {
        inp.bomb = true;
        if (p.giant > 0 && (boss || mem.t % 3 === 0)) { inp.bomb = false; inp.giant = true; }
        path = esc;
      }
    }
    if (!path && enemyNear(g, p.x, p.y, 2.2)) {
      path = bfs(g, cx, cy, (x, y, k) => !dm.has(k) && !enemyNear(g, x, y, 3), { dmap: dm, avoidEnemies: 0.9, maxLen: 6 });
    }
    if (!path) {
      const enemiesAlive = g.enemies.some(e => e.alive);
      const goals = [];
      if (g.revealed.size) goals.push((x, y, k) => g.revealed.has(k));
      if (!enemiesAlive && g.exitRevealed) goals.push((x, y) => x === g.exit[0] && y === g.exit[1]);
      // perto de inimigo (para atacar) ou ao lado de bloco (para abrir caminho)
      goals.push((x, y, k) => {
        if (dm.has(k)) return false;
        const cells = blastCells(g, x, y, p.range, false);
        if (g.enemies.some(e => e.alive && cells.includes(key(Math.round(e.x), Math.round(e.y))))) return true;
        return DIRS.some(([dx, dy]) => g.tile(x + dx, y + dy) === TILE.BLOCK);
      });
      for (const goal of goals) { path = bfs(g, cx, cy, goal, { dmap: dm }); if (path && path.length) break; }
      if (!path || !path.length) {
        // nada a fazer: espera parado numa casa segura, ou vagueia
        mem.wander = (mem.wander || 0) + 1;
        if (mem.wander % 90 === 0) { const d = DIRS[(mem.wander / 90) % 4]; inp.dx = d[0]; inp.dy = d[1]; }
        return inp;
      }
    }
  }
  mem.t = (mem.t || 0) + 1;
  if (path && path.length) {
    const nk = path[0];
    mem.target = [nk % COLS, (nk / COLS) | 0]; mem.stuck = 0;
    return Object.assign(steer(p, mem.target[0], mem.target[1]), { bomb: inp.bomb, giant: inp.giant });
  }
  return inp;
}

function steer(p, tx, ty) {
  const ox = tx - p.x, oy = ty - p.y;
  const inp = { dx: 0, dy: 0 };
  if (Math.abs(ox) > Math.abs(oy)) { inp.dx = Math.sign(ox); inp.dy = Math.abs(oy) > 0.03 ? Math.sign(oy) * 0.5 : 0; }
  else if (Math.abs(oy) > 0.001) { inp.dy = Math.sign(oy); inp.dx = Math.abs(ox) > 0.03 ? Math.sign(ox) * 0.5 : 0; }
  return inp;
}
