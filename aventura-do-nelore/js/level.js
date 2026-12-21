// level.js: monta o mapa em grade de cada fase (determinístico pela semente) e confere se ele é jogável.
import { COLS, ROWS, TILE, PHASES } from './config.js';

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

function shuffle(arr, r) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr;
}

/** Casas alcançáveis a partir de (sx,sy) andando por tudo que não é parede (blocos podem ser destruídos). */
export function reachable(grid, sx, sy) {
  const seen = new Set([sy * COLS + sx]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny) || grid[ny][nx] === TILE.WALL) continue;
      const k = ny * COLS + nx;
      if (!seen.has(k)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  return seen;
}

function countOpen(grid) {
  let n = 0;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] !== TILE.WALL) n++;
  return n;
}

function baseGrid(pattern, r) {
  const g = [];
  for (let y = 0; y < ROWS; y++) {
    g.push([]);
    for (let x = 0; x < COLS; x++) {
      const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
      const pillar = x % 2 === 0 && y % 2 === 0;
      g[y].push(border || (pillar && pattern !== 'arena') ? TILE.WALL : TILE.FLOOR);
    }
  }
  if (pattern === 'arena') {
    for (const [x, y] of [[4, 3], [10, 3], [4, 7], [10, 7], [7, 5]]) g[y][x] = TILE.WALL;
  }
  if (pattern === 'swamp') {
    // algumas árvores a menos, e manchas de água (andável, mas deixa lento)
    for (let y = 2; y < ROWS - 1; y += 2) for (let x = 2; x < COLS - 1; x += 2) if (r() < 0.28) g[y][x] = TILE.FLOOR;
  }
  return g;
}

/** Paredes extras para estreitar corredores (Pastagem Seca) ou cochos (Curral), sem nunca isolar áreas. */
function addExtraWalls(g, n, r, start, shapeFn) {
  let tries = 0, placed = 0;
  while (placed < n && tries++ < 400) {
    const cells = shapeFn(r);
    if (!cells) continue;
    if (cells.some(([x, y]) => !inside(x, y) || g[y][x] !== TILE.FLOOR || Math.abs(x - start[0]) + Math.abs(y - start[1]) < 3)) continue;
    for (const [x, y] of cells) g[y][x] = TILE.WALL;
    // nenhuma casa pode ficar sem saída, e o mapa continua todo ligado
    const ok = reachable(g, start[0], start[1]).size === countOpen(g);
    let deadEnd = false;
    for (let y = 1; y < ROWS - 1 && !deadEnd; y++) for (let x = 1; x < COLS - 1; x++) {
      if (g[y][x] === TILE.WALL) continue;
      let open = 0; for (const [dx, dy] of DIRS) if (g[y + dy][x + dx] !== TILE.WALL) open++;
      if (open < 1) { deadEnd = true; break; }
    }
    if (!ok || deadEnd) { for (const [x, y] of cells) g[y][x] = TILE.FLOOR; continue; }
    placed++;
  }
}

export function startOf(phase) {
  return phase.pattern === 'arena' ? [1, 5] : [1, 1];
}

/**
 * Gera a fase. Retorna { grid, items: Map(k->tipo), exit:[x,y]|null, enemies:[{type,x,y,chaser}], start, deco, road }.
 */
export function generate(phaseIndex, seed) {
  const phase = PHASES[phaseIndex];
  for (let attempt = 0; attempt < 50; attempt++) {
    const lv = tryGenerate(phase, seed + attempt * 7919);
    if (validate(lv, phase).ok) return lv;
  }
  throw new Error('Falha ao gerar fase ' + phase.id);
}

function tryGenerate(phase, seed) {
  const r = rng(seed);
  const start = startOf(phase);
  const g = baseGrid(phase.pattern, r);
  const road = new Set();
  const water = new Set();

  if (phase.pattern === 'narrow') {
    addExtraWalls(g, 7, r, start, rr => {
      const x = 1 + Math.floor(rr() * (COLS - 2)), y = 1 + Math.floor(rr() * (ROWS - 2));
      if ((x % 2) === (y % 2)) return null; // só nas passagens entre pilares
      return [[x, y]];
    });
  } else if (phase.pattern === 'corral') {
    addExtraWalls(g, 5, r, start, rr => { // cochos: pilar + uma casa ao lado
      const x = 2 + 2 * Math.floor(rr() * ((COLS - 3) / 2)), y = 2 + 2 * Math.floor(rr() * ((ROWS - 3) / 2));
      return rr() < 0.5 ? [[x + 1, y]] : [[x, y + 1]];
    });
  } else if (phase.pattern === 'road') {
    const ry = 5, rx = 7; // estrada de terra em cruz
    for (let x = 1; x < COLS - 1; x++) road.add(ry * COLS + x);
    for (let y = 1; y < ROWS - 1; y++) road.add(y * COLS + rx);
  }

  const startZone = new Set();
  const [sx, sy] = start;
  for (const [x, y] of [[sx, sy], [sx + 1, sy], [sx, sy + 1], [sx, sy - 1], [sx + 2, sy]]) if (inside(x, y)) startZone.add(y * COLS + x);
  if (phase.pattern !== 'arena') { startZone.add((sy + 2) * COLS + sx); }

  if (phase.pattern === 'swamp') {
    const blobs = 4 + Math.floor(r() * 2);
    for (let b = 0; b < blobs; b++) {
      let x = 3 + Math.floor(r() * (COLS - 5)), y = 2 + Math.floor(r() * (ROWS - 4));
      for (let i = 0; i < 6; i++) {
        if (inside(x, y) && g[y][x] === TILE.FLOOR && !startZone.has(y * COLS + x) && Math.abs(x - sx) + Math.abs(y - sy) > 3) {
          g[y][x] = TILE.WATER; water.add(y * COLS + x);
        }
        const [dx, dy] = DIRS[Math.floor(r() * 4)]; x += dx; y += dy;
      }
    }
  }

  // blocos destrutíveis
  const blockCells = [];
  for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
    if (g[y][x] !== TILE.FLOOR || startZone.has(y * COLS + x)) continue;
    let d = phase.density;
    if (road.has(y * COLS + x)) d *= 0.35;
    if (phase.pattern === 'arena' && x >= 9 && y >= 3 && y <= 7) d *= 0.4; // espaço para o chefão
    if (r() < d) { g[y][x] = TILE.BLOCK; blockCells.push([x, y]); }
  }

  // saída escondida (longe do início) e artefatos
  const items = new Map();
  let exit = null;
  const far = shuffle(blockCells.filter(([x, y]) => Math.abs(x - sx) + Math.abs(y - sy) >= 8), r);
  if (!phase.boss) {
    exit = far.length ? far[0] : blockCells[blockCells.length - 1];
  }
  const free = shuffle(blockCells.filter(c => !exit || c[0] !== exit[0] || c[1] !== exit[1]), r);
  phase.items.forEach((type, i) => { if (free[i]) items.set(free[i][1] * COLS + free[i][0], type); });

  // inimigos: em chão livre, longe do Nelore, sem ficarem emparedados
  const enemies = [];
  if (phase.boss) {
    enemies.push({ type: 'minotauro', x: 12, y: 5 });
    g[5][12] = TILE.FLOOR; g[5][11] = TILE.FLOOR; g[4][12] = TILE.FLOOR; g[6][12] = TILE.FLOOR;
  } else {
    const spots = shuffle([], r);
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      if (g[y][x] === TILE.WALL) continue;
      if (Math.abs(x - sx) + Math.abs(y - sy) < (phase.spawnMin || 7)) continue;
      spots.push([x, y]);
    }
    shuffle(spots, r);
    const used = [];
    for (const [x, y] of spots) {
      if (enemies.length >= phase.count) break;
      const k = y * COLS + x;
      if (exit && x === exit[0] && y === exit[1]) continue;
      if (items.has(k)) continue;
      if (used.some(([ux, uy]) => Math.abs(ux - x) + Math.abs(uy - y) < 3)) continue;
      // abre o próprio lugar e pelo menos um vizinho
      if (g[y][x] === TILE.BLOCK) { g[y][x] = TILE.FLOOR; }
      const neigh = DIRS.map(([dx, dy]) => [x + dx, y + dy]).filter(([nx, ny]) => g[ny][nx] !== TILE.WALL);
      const openN = neigh.filter(([nx, ny]) => g[ny][nx] !== TILE.BLOCK);
      if (!openN.length) {
        const c = neigh.find(([nx, ny]) => !items.has(ny * COLS + nx) && !(exit && nx === exit[0] && ny === exit[1]));
        if (!c) continue;
        g[c[1]][c[0]] = TILE.FLOOR;
      }
      used.push([x, y]);
      enemies.push({ type: phase.enemy, x, y, chaser: phase.enemy === 'carroca' ? enemies.length % 2 === 1 : false });
    }
  }
  // limpa itens que ficaram em casas que viraram chão
  for (const k of [...items.keys()]) { const x = k % COLS, y = (k / COLS) | 0; if (g[y][x] !== TILE.BLOCK) items.delete(k); }

  const deco = [];
  for (let y = 0; y < ROWS; y++) { deco.push([]); for (let x = 0; x < COLS; x++) deco[y].push(r()); }
  return { grid: g, items, exit, enemies, start, deco, road, water, seed };
}

/** Confere as regras que tornam a fase sempre possível. */
export function validate(lv, phase) {
  const errs = [];
  const g = lv.grid;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
    if (border && g[y][x] !== TILE.WALL) errs.push('borda aberta ' + x + ',' + y);
  }
  const [sx, sy] = lv.start;
  if (g[sy][sx] !== TILE.FLOOR) errs.push('início bloqueado');
  const openFromStart = DIRS.filter(([dx, dy]) => g[sy + dy][sx + dx] === TILE.FLOOR).length;
  if (openFromStart < 1) errs.push('início sem saída');
  const reach = reachable(g, sx, sy);
  if (reach.size !== countOpen(g)) errs.push('área isolada');
  if (!phase.boss) {
    if (!lv.exit) errs.push('sem saída');
    else {
      const [ex, ey] = lv.exit;
      if (g[ey][ex] !== TILE.BLOCK) errs.push('saída não está escondida');
      if (!reach.has(ey * COLS + ex)) errs.push('saída inalcançável');
    }
  }
  if (lv.enemies.length !== phase.count) errs.push('inimigos: ' + lv.enemies.length);
  for (const e of lv.enemies) {
    if (g[e.y][e.x] === TILE.WALL || g[e.y][e.x] === TILE.BLOCK) errs.push('inimigo dentro de obstáculo');
    if (Math.abs(e.x - sx) + Math.abs(e.y - sy) < 6) errs.push('inimigo perto do início');
  }
  for (const k of lv.items.keys()) { const x = k % COLS, y = (k / COLS) | 0; if (g[y][x] !== TILE.BLOCK) errs.push('item fora de bloco'); }
  if (lv.items.size < Math.min(phase.items.length, 4)) errs.push('poucos itens');
  return { ok: errs.length === 0, errs };
}
