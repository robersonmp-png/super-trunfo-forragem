// core.js: a simulação do jogo, sem tela nem som. Roda igual no navegador e nos testes (Node).
import { COLS, ROWS, TILE, PLAYER, BOMB, CAPS, ENEMIES, BOSS, PHASES, SCORE } from './config.js';
import { generate, rng, inside } from './level.js';

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => y * COLS + x;
const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
const EPS = 1e-6;

export class Game {
  /**
   * @param {number} phaseIndex 0..5
   * @param {number} seed semente do mapa
   * @param {{lives?:number}} opts
   */
  constructor(phaseIndex, seed, opts = {}) {
    this.phaseIndex = phaseIndex;
    this.phase = PHASES[phaseIndex];
    this.seed = seed >>> 0;
    this.lives = opts.lives ?? PLAYER.startLives;
    this.deathsThisPhase = 0;
    this.load();
  }

  /** (Re)monta a fase do zero a partir da semente: usado no início e em cada reinício. */
  load() {
    const lv = generate(this.phaseIndex, this.seed);
    this.level = lv;
    this.grid = lv.grid.map(row => row.slice());
    this.hidden = new Map(lv.items);        // artefatos ainda dentro de blocos
    this.revealed = new Map();              // artefatos à vista no chão
    this.exit = lv.exit ? lv.exit.slice() : null;
    this.exitRevealed = false;
    this.exitOpen = false;
    this.bombs = [];
    this.fire = new Float32Array(COLS * ROWS);
    this.fireH = new Uint8Array(COLS * ROWS);
    this.fireV = new Uint8Array(COLS * ROWS);
    this.fireGiant = new Uint8Array(COLS * ROWS);
    this.breaking = new Map();
    this.events = [];
    this.time = 0;
    this.score = 0;
    this.stats = { kills: 0, items: 0, blocks: 0 };
    this.status = 'playing';
    this.statusT = 0;
    this.r = rng((this.seed ^ 0x9e3779b9) + (this.deathsThisPhase || 0) * 101);
    this.nextId = 1;
    const st = this.phase.start;
    const [sx, sy] = lv.start;
    this.player = {
      x: sx, y: sy, dir: [1, 0], face: 1, moving: false, alive: true,
      bombs: st.bombs || 1, range: st.range || 2, speed: st.speed || 0, kick: st.kick || 0,
      giant: st.giant || 0, shield: st.shield || 0, detonator: st.detonator || 0,
      invuln: 0, celebrateT: 0, scared: false, walkT: 0,
    };
    this.enemies = lv.enemies.map(e => this.makeEnemy(e.type, e.x, e.y, e.chaser));
    this.totalEnemies = this.enemies.length;
  }

  makeEnemy(type, x, y, chaser = false) {
    const def = ENEMIES[type];
    const e = {
      id: this.nextId++, type, x, y, fx: x, fy: y, tx: x, ty: y, dir: [0, 0], face: 1,
      speed: def.speed, alive: true, dyingT: 0, chaser, wait: type === 'minotauro' ? 1.2 : (type === 'onca' ? 2.6 : 1.6) + this.r() * 1.2, animT: this.r() * 10,
      pounceT: 0, pounceCd: 2 + this.r() * 2, crouchT: 0,
    };
    if (type === 'minotauro') {
      Object.assign(e, { hp: BOSS.hp, maxHp: BOSS.hp, state: 'walk', stateT: 0, cooldown: 2.5, invuln: 0, stage: 0, roarT: 0 });
    }
    return e;
  }

  // ---------- consultas ----------
  tile(x, y) { return inside(x, y) ? this.grid[y][x] : TILE.WALL; }
  isFloor(x, y) { const t = this.tile(x, y); return t === TILE.FLOOR || t === TILE.WATER; }
  bombAt(x, y) { return this.bombs.find(b => b.x === x && b.y === y && !b.done) || null; }
  bombAtRounded(x, y) { return this.bombs.find(b => Math.round(b.fx) === x && Math.round(b.fy) === y && !b.done) || null; }
  get boss() { return this.phase.boss ? this.enemies.find(e => e.type === 'minotauro') : null; }
  get enemiesLeft() { return this.enemies.filter(e => e.alive).length; }
  get progress() {
    const b = this.boss;
    if (b) return 1 - Math.max(0, b.hp) / b.maxHp;
    const dead = this.enemies.filter(e => !e.alive).length;
    return this.totalEnemies ? dead / this.totalEnemies : 1;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  /** Casa pode ser ocupada pelo Nelore? Placas só deixam passar enquanto ele ainda está em cima delas. */
  playerOpen(x, y) {
    if (!this.isFloor(x, y)) return false;
    const b = this.bombAt(x, y);
    if (b && !b.passable) return false;
    return true;
  }

  enemyOpen(x, y, e) {
    if (!this.isFloor(x, y)) return false;
    if (this.bombAt(x, y) || this.bombAtRounded(x, y)) return false;
    if (e && (e.type === 'onca' || e.type === 'minotauro') && this.fire[key(x, y)] > 0) return false;
    return true;
  }

  // ---------- passo principal ----------
  /** input: {dx,dy, bomb, giant, kick, detonate} (botões são pulsos de um passo) */
  step(dt, input = {}) {
    if (this.status === 'complete' || this.status === 'dead') return;
    this.statusT += dt;
    if (this.status === 'playing') {
      this.time += dt;
      this.updatePlayer(dt, input);
    } else if (this.status === 'dying') {
      if (this.statusT >= PLAYER.dyingTime) { this.status = 'dead'; this.emit('dead'); }
    } else if (this.status === 'cleared') {
      this.player.celebrateT += dt;
      if (this.statusT >= (this.phase.boss ? 3.2 : 2.0)) { this.status = 'complete'; this.emit('complete'); }
      this.updateFire(dt);
      return;
    }
    this.updateBombs(dt);
    this.updateFire(dt);
    this.updateBreaking(dt);
    this.updateEnemies(dt);
    this.applyFire();
    this.checkContacts();
    this.checkExit();
  }

  // ---------- Nelore ----------
  updatePlayer(dt, inp) {
    const p = this.player;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.celebrateT > 0) p.celebrateT = Math.max(0, p.celebrateT - dt);
    const cx = Math.round(p.x), cy = Math.round(p.y);
    const water = this.tile(cx, cy) === TILE.WATER;
    const spd = (PLAYER.baseSpeed + PLAYER.speedStep * p.speed) * (water ? PLAYER.waterFactor : 1);
    let dx = inp.dx || 0, dy = inp.dy || 0;
    p.moving = false;
    if (dx || dy) {
      // eixo principal = o mais forte; se travado, tenta o secundário (ajuda nas curvas e nas diagonais)
      const primX = Math.abs(dx) >= Math.abs(dy);
      const order = primX ? [['x', sgn(dx)], ['y', sgn(dy)]] : [['y', sgn(dy)], ['x', sgn(dx)]];
      let moved = false;
      for (const [ax, d] of order) {
        if (!d) continue;
        const dist = spd * dt;
        if (this.moveAxis(p, ax, d, dist)) { moved = true; p.dir = ax === 'x' ? [d, 0] : [0, d]; break; }
      }
      if (!moved) { const [ax, d] = order[0]; if (d) p.dir = ax === 'x' ? [d, 0] : [0, d]; }
      p.moving = moved;
      if (p.dir[0]) p.face = p.dir[0];
      if (moved) p.walkT += dt * spd;
    }
    // placas: libera a passagem quando o Nelore sai de cima
    for (const b of this.bombs) if (b.passable && !(Math.abs(p.x - b.fx) < 1 - EPS && Math.abs(p.y - b.fy) < 1 - EPS)) b.passable = false;

    if (inp.bomb) this.placeBomb(false);
    if (inp.giant) this.placeBomb(true);
    if (inp.kick) this.kickFacing();
    if (inp.detonate) this.detonate();

    // apanhar artefatos
    const k = key(Math.round(p.x), Math.round(p.y));
    if (this.revealed.has(k)) {
      const type = this.revealed.get(k);
      this.revealed.delete(k);
      this.collect(type);
    }
    // susto: está no raio de uma placa prestes a explodir?
    p.scared = this.inBlastSoon(Math.round(p.x), Math.round(p.y), 1.1);
  }

  /** Move num eixo com alinhamento automático na grade. Retorna true se houve movimento. */
  moveAxis(p, ax, d, dist) {
    const perp = ax === 'x' ? 'y' : 'x';
    const c = Math.round(p[perp]);
    const off = p[perp] - c;
    const ac = Math.round(p[ax]);
    const cellOpen = (along, across) => (ax === 'x' ? this.playerOpen(along, across) : this.playerOpen(across, along));
    if (Math.abs(off) > EPS) {
      // fora do trilho: desliza para o centro da linha se der para seguir por ela
      const roomInCell = (ac - p[ax]) * d > EPS;
      if (cellOpen(ac + d, c) || roomInCell) {
        const s = Math.min(dist, Math.abs(off));
        p[perp] -= Math.sign(off) * s;
        if (Math.abs(p[perp] - c) < EPS) p[perp] = c;
        return true;
      }
      // ajuda de quina: se a linha vizinha (para onde já está pendendo) estiver livre, vai para ela
      const c2 = c + Math.sign(off);
      if (Math.abs(off) > 0.18 && cellOpen(ac, c2) && cellOpen(ac + d, c2)) {
        const s = Math.min(dist, 1 - Math.abs(off));
        p[perp] += Math.sign(off) * s;
        return true;
      }
      return false;
    }
    p[perp] = c;
    const ahead = cellOpen(ac + d, c);
    if (!ahead) {
      // chute: empurra a placa à frente
      const nx = ax === 'x' ? ac + d : c, ny = ax === 'x' ? c : ac + d;
      const b = this.bombAt(nx, ny);
      if (b && p.kick && !b.slide && Math.abs(p[ax] - ac) < 0.12) this.kickBomb(b, ax === 'x' ? d : 0, ax === 'y' ? d : 0);
      const toCenter = ac - p[ax];
      if (toCenter * d > EPS) { const s = Math.min(dist, Math.abs(toCenter)); p[ax] += d * s; return true; }
      return false;
    }
    let t = p[ax] + d * dist;
    const nac = Math.round(t);
    if ((t - nac) * d > 0 && !cellOpen(nac + d, c)) t = Math.abs(t - nac) < 0.5 ? nac : t;
    p[ax] = t;
    return true;
  }

  placeBomb(giant) {
    const p = this.player;
    const cx = Math.round(p.x), cy = Math.round(p.y);
    if (!this.isFloor(cx, cy) || this.bombAt(cx, cy) || this.bombAtRounded(cx, cy)) return false;
    const mine = this.bombs.filter(b => !b.done).length;
    if (mine >= p.bombs) { this.emit('nobomb'); return false; }
    if (giant && p.giant <= 0) return false;
    if (giant) p.giant--;
    const b = {
      id: this.nextId++, x: cx, y: cy, fx: cx, fy: cy, timer: BOMB.fuse, fuse: BOMB.fuse,
      range: giant ? Math.min(p.range + BOMB.giantBonus, BOMB.maxRange) : p.range,
      giant, passable: true, slide: null, done: false, t: 0,
    };
    this.bombs.push(b);
    this.emit('place', { x: cx, y: cy, giant });
    return true;
  }

  kickFacing() {
    const p = this.player;
    if (!p.kick) return false;
    const cx = Math.round(p.x), cy = Math.round(p.y);
    let b = this.bombAt(cx, cy);
    if (!b) b = this.bombAt(cx + p.dir[0], cy + p.dir[1]);
    if (!b || b.slide) return false;
    return this.kickBomb(b, p.dir[0], p.dir[1]);
  }

  kickBomb(b, dx, dy) {
    if (!this.bombCanEnter(b.x + dx, b.y + dy, b)) return false;
    b.slide = [dx, dy];
    this.emit('kick', { x: b.x, y: b.y });
    return true;
  }

  bombCanEnter(x, y, b) {
    if (!this.isFloor(x, y)) return false;
    if (this.bombs.some(o => o !== b && !o.done && (o.x === x && o.y === y || Math.round(o.fx) === x && Math.round(o.fy) === y))) return false;
    if (this.enemies.some(e => e.alive && Math.abs(e.x - x) < 0.8 && Math.abs(e.y - y) < 0.8)) return false;
    const p = this.player;
    if (Math.abs(p.x - x) < 0.9 && Math.abs(p.y - y) < 0.9) return false;
    return true;
  }

  detonate() {
    if (!this.player.detonator) return false;
    const b = this.bombs.filter(b => !b.done).sort((a, c) => a.id - c.id)[0];
    if (!b) return false;
    b.timer = 0;
    this.emit('detonate');
    return true;
  }

  collect(type) {
    const p = this.player;
    let gained = true;
    switch (type) {
      case 'bomb': if (p.bombs < CAPS.bombs) p.bombs++; else gained = false; break;
      case 'fire': if (p.range < CAPS.range) p.range++; else gained = false; break;
      case 'speed': if (p.speed < CAPS.speed) p.speed++; else gained = false; break;
      case 'kick': if (!p.kick) p.kick = 1; else gained = false; break;
      case 'giant': if (p.giant < CAPS.giant) p.giant++; else gained = false; break;
      case 'shield': if (p.shield < CAPS.shield) p.shield = 1; else gained = false; break;
      case 'detonator': if (!p.detonator) p.detonator = 1; else gained = false; break;
      case 'life': if (this.lives < CAPS.lives) this.lives++; else gained = false; break;
    }
    this.stats.items++;
    this.score += SCORE.item;
    p.celebrateT = 0.8;
    this.emit('pickup', { item: type, gained, x: Math.round(p.x), y: Math.round(p.y) });
  }

  // ---------- placas e fogo ----------
  updateBombs(dt) {
    for (const b of this.bombs) {
      if (b.done) continue;
      b.t += dt;
      b.timer -= dt;
      if (b.slide) this.slideBomb(b, dt);
    }
    // explode as que venceram (em ordem, com reação em cadeia)
    for (const b of this.bombs) if (!b.done && b.timer <= 0) this.explode(b);
    this.bombs = this.bombs.filter(b => !b.done);
  }

  slideBomb(b, dt) {
    let dist = BOMB.kickSpeed * dt;
    const [dx, dy] = b.slide;
    while (dist > EPS && b.slide) {
      const tx = b.x + dx, ty = b.y + dy;
      const atCenter = Math.abs(b.fx - b.x) < EPS && Math.abs(b.fy - b.y) < EPS;
      if (atCenter && !this.bombCanEnter(tx, ty, b)) { b.slide = null; b.fx = b.x; b.fy = b.y; this.emit('bombstop', { x: b.x, y: b.y }); break; }
      const rem = Math.abs(tx - b.fx) + Math.abs(ty - b.fy);
      const s = Math.min(dist, rem);
      b.fx += dx * s; b.fy += dy * s; dist -= s;
      if (s >= rem - EPS) { b.x = tx; b.y = ty; b.fx = tx; b.fy = ty; }
    }
  }

  explode(first) {
    const queue = [first];
    const cells = [];
    while (queue.length) {
      const b = queue.shift();
      if (b.done) continue;
      b.done = true;
      const cx = Math.round(b.fx), cy = Math.round(b.fy);
      const mark = (x, y, h, v) => {
        const k = key(x, y);
        this.fire[k] = BOMB.fireTime;
        if (h) this.fireH[k] = 1; if (v) this.fireV[k] = 1;
        if (b.giant) this.fireGiant[k] = 1;
        cells.push([x, y]);
      };
      mark(cx, cy, 1, 1);
      for (const [dx, dy] of DIRS) {
        for (let i = 1; i <= b.range; i++) {
          const x = cx + dx * i, y = cy + dy * i;
          const t = this.tile(x, y);
          if (t === TILE.WALL) break;
          if (t === TILE.BLOCK) {
            mark(x, y, dx, dy);
            this.breakBlock(x, y);
            if (!b.giant) break;
            continue;
          }
          const other = this.bombs.find(o => !o.done && Math.round(o.fx) === x && Math.round(o.fy) === y);
          mark(x, y, dx, dy);
          if (other) { other.timer = 0; queue.push(other); break; }
        }
      }
      this.emit('explode', { x: cx, y: cy, giant: b.giant, range: b.range });
    }
    return cells;
  }

  breakBlock(x, y, instant = false) {
    const k = key(x, y);
    if (this.tile(x, y) !== TILE.BLOCK) return;
    if (instant) { this.finishBreak(k); return; }
    if (this.breaking.has(k)) return;
    this.breaking.set(k, 0.35);
    this.emit('block', { x, y });
  }

  finishBreak(k) {
    const x = k % COLS, y = (k / COLS) | 0;
    this.breaking.delete(k);
    if (this.grid[y][x] !== TILE.BLOCK) return;
    this.grid[y][x] = TILE.FLOOR;
    this.stats.blocks++;
    this.score += SCORE.block;
    if (this.hidden.has(k)) { this.revealed.set(k, this.hidden.get(k)); this.hidden.delete(k); this.emit('reveal', { x, y, item: this.revealed.get(k) }); }
    if (this.exit && this.exit[0] === x && this.exit[1] === y) { this.exitRevealed = true; this.emit('exitfound', { x, y }); }
  }

  updateBreaking(dt) {
    for (const [k, t] of [...this.breaking]) {
      const nt = t - dt;
      if (nt <= 0) this.finishBreak(k); else this.breaking.set(k, nt);
    }
  }

  updateFire(dt) {
    for (let k = 0; k < this.fire.length; k++) {
      if (this.fire[k] > 0) {
        this.fire[k] -= dt;
        if (this.fire[k] <= 0) { this.fire[k] = 0; this.fireH[k] = 0; this.fireV[k] = 0; this.fireGiant[k] = 0; }
      }
    }
  }

  /** Fogo atinge quem estiver na casa: inimigos, chefão, Nelore e placas (deslizando para dentro do fogo). */
  applyFire() {
    for (const b of this.bombs) if (!b.done && this.fire[key(Math.round(b.fx), Math.round(b.fy))] > 0) this.explode(b);
    this.bombs = this.bombs.filter(b => !b.done);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.type === 'minotauro') {
        // o chefão é grande: a fumaça em qualquer casa que o corpo dele ocupa já acerta
        let hitK = -1;
        for (const cx of [Math.floor(e.x), Math.ceil(e.x)]) for (const cy of [Math.floor(e.y), Math.ceil(e.y)]) {
          if (Math.abs(e.x - cx) < 0.75 && Math.abs(e.y - cy) < 0.75 && this.fire[key(cx, cy)] > 0) hitK = key(cx, cy);
        }
        if (hitK >= 0) this.hurtBoss(e, this.fireGiant[hitK] ? 2 : 1);
        continue;
      }
      const k = key(Math.round(e.x), Math.round(e.y));
      if (this.fire[k] <= 0) continue;
      this.killEnemy(e);
    }
    const p = this.player;
    if (this.status === 'playing' && this.fire[key(Math.round(p.x), Math.round(p.y))] > 0) this.hurtPlayer('fire');
  }

  killEnemy(e) {
    if (!e.alive) return;
    e.alive = false; e.dyingT = 0;
    this.stats.kills++;
    this.score += ENEMIES[e.type].points;
    this.emit('kill', { enemy: e.type, x: e.x, y: e.y, points: ENEMIES[e.type].points });
    // os últimos ficam um pouco mais rápidos
    for (const o of this.enemies) if (o.alive && o.type !== 'minotauro') o.speed = Math.min(o.speed * 1.06, ENEMIES[o.type].speed * 1.3);
    if (!this.phase.boss && this.enemies.every(o => !o.alive)) { this.emit('allclear'); }
  }

  hurtPlayer(src) {
    const p = this.player;
    if (this.status !== 'playing' || p.invuln > 0) return false;
    if (p.shield) {
      p.shield = 0; p.invuln = PLAYER.invulnAfterShield;
      this.emit('shield', { src });
      return false;
    }
    p.alive = false;
    this.status = 'dying'; this.statusT = 0;
    this.lives--;
    this.deathsThisPhase++;
    this.emit('death', { src });
    return true;
  }

  inBlastSoon(x, y, within) {
    for (const b of this.bombs) {
      if (b.done || b.timer > within) continue;
      const bx = Math.round(b.fx), by = Math.round(b.fy);
      if (bx === x && by === y) return true;
      if (bx !== x && by !== y) continue;
      const dx = sgn(x - bx), dy = sgn(y - by), n = Math.abs(x - bx) + Math.abs(y - by);
      if (n > b.range) continue;
      let blocked = false;
      for (let i = 1; i < n; i++) { const t = this.tile(bx + dx * i, by + dy * i); if (t === TILE.WALL || (t === TILE.BLOCK && !b.giant)) { blocked = true; break; } }
      if (!blocked) return true;
    }
    return false;
  }

  checkContacts() {
    const p = this.player;
    if (this.status !== 'playing') return;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const reach = (PLAYER.hitBox + ENEMIES[e.type].hit) / 2;
      if (Math.abs(e.x - p.x) < reach && Math.abs(e.y - p.y) < reach) {
        if (e.type === 'minotauro' && e.state === 'dying') continue;
        this.hurtPlayer(e.type);
        if (this.status !== 'playing') return;
      }
    }
  }

  checkExit() {
    if (this.status !== 'playing') return;
    if (this.phase.boss) {
      const b = this.boss;
      if (b && !b.alive && b.dyingT > 2.2) this.finishPhase();
      return;
    }
    const allDead = this.enemies.every(e => !e.alive);
    if (allDead && this.exitRevealed && !this.exitOpen) { this.exitOpen = true; this.emit('exitopen'); }
    if (allDead && !this.exitRevealed && !this.exitHinted) { this.exitHinted = true; this.emit('findexit'); }
    if (this.exitOpen) {
      const p = this.player;
      if (Math.abs(p.x - this.exit[0]) < 0.3 && Math.abs(p.y - this.exit[1]) < 0.3) this.finishPhase();
    }
  }

  finishPhase() {
    this.status = 'cleared'; this.statusT = 0;
    this.player.celebrateT = 0.01;
    const par = this.phase.par;
    const timeBonus = Math.max(0, Math.round((par - this.time) * SCORE.timeBonusPerSec));
    const itemBonus = this.stats.items * SCORE.itemBonus;
    const stars = 1 + (this.time <= par ? 1 : 0) + (this.time <= par && this.deathsThisPhase === 0 ? 1 : 0);
    this.result = { base: this.score, timeBonus, itemBonus, clear: SCORE.phaseClear, total: this.score + timeBonus + itemBonus + SCORE.phaseClear, stars, time: this.time };
    this.emit('cleared', this.result);
  }

  /** Recomeça a fase (após perder uma vida ou pelo botão Reiniciar) mantendo as vidas. */
  restart() {
    const lives = this.lives;
    this.load();
    this.lives = lives;
  }

  // ---------- inimigos ----------
  updateEnemies(dt) {
    for (const e of this.enemies) {
      e.animT += dt;
      if (!e.alive) { e.dyingT += dt; continue; }
      if (e.type === 'minotauro') { this.updateBoss(e, dt); continue; }
      this.updateWalker(e, dt);
    }
  }

  updateWalker(e, dt) {
    if (e.wait > 0) { e.wait -= dt; return; }
    if (e.crouchT > 0) { e.crouchT -= dt; if (e.crouchT <= 0) e.pounceT = 0.9; return; }
    if (e.pounceT > 0) e.pounceT -= dt;
    if (e.pounceCd > 0) e.pounceCd -= dt;
    let spd = e.speed * (e.pounceT > 0 ? 1.55 : 1);
    if (e.type === 'carroca' && e.chaser) spd *= 1.05;
    // placa surgiu no caminho? volta
    if ((e.tx !== e.fx || e.ty !== e.fy) && this.bombAt(e.tx, e.ty)) {
      const d = Math.abs(e.x - e.tx) + Math.abs(e.y - e.ty);
      if (d > 0.5) this.reverse(e);
    }
    // rato muda de ideia no meio do caminho
    if (e.type === 'rato' && (e.tx !== e.fx || e.ty !== e.fy) && this.r() < 0.5 * dt) this.reverse(e);
    let dist = spd * dt;
    let guard = 0;
    while (dist > EPS && guard++ < 4) {
      if (e.x === e.tx && e.y === e.ty) {
        e.fx = e.x; e.fy = e.y;
        const d = this.chooseDir(e);
        if (!d) { e.wait = 0.25; return; }
        e.dir = d; e.tx = e.x + d[0]; e.ty = e.y + d[1];
        if (d[0]) e.face = d[0];
        if (e.type === 'onca' && this.tryPounce(e)) return;
      }
      const rem = Math.abs(e.tx - e.x) + Math.abs(e.ty - e.y);
      const s = Math.min(dist, rem);
      e.x += e.dir[0] * s; e.y += e.dir[1] * s; dist -= s;
      if (s >= rem - EPS) { e.x = e.tx; e.y = e.ty; }
    }
  }

  reverse(e) {
    if (!this.enemyOpen(e.fx, e.fy, e) && !(Math.round(e.x) === e.fx && Math.round(e.y) === e.fy)) return;
    [e.tx, e.ty, e.fx, e.fy] = [e.fx, e.fy, e.tx, e.ty];
    e.dir = [-e.dir[0], -e.dir[1]];
    if (e.dir[0]) e.face = e.dir[0];
  }

  options(e) {
    return DIRS.filter(([dx, dy]) => this.enemyOpen(e.x + dx, e.y + dy, e));
  }

  chooseDir(e) {
    const opts = this.options(e);
    if (!opts.length) return null;
    const back = [-e.dir[0], -e.dir[1]];
    const isBack = d => d[0] === back[0] && d[1] === back[1];
    const forward = opts.find(d => d[0] === e.dir[0] && d[1] === e.dir[1] && (d[0] || d[1]));
    const fwdAll = opts.filter(d => !isBack(d));
    const pick = arr => arr[Math.floor(this.r() * arr.length)];
    const p = this.player;
    const px = Math.round(p.x), py = Math.round(p.y);
    switch (e.type) {
      case 'cigarra':
        if (forward && this.r() < 0.55) return forward;
        return pick(fwdAll.length ? fwdAll : opts);
      case 'fogo': {
        const los = this.lineOfSight(e.x, e.y, px, py, 4);
        if (los && this.status === 'playing' && this.r() < 0.75) { const d = opts.find(o => o[0] === los[0] && o[1] === los[1]); if (d) return d; }
        if (forward && this.r() < 0.75) return forward;
        return pick(fwdAll.length ? fwdAll : opts);
      }
      case 'carroca': {
        if (e.chaser && this.status === 'playing' && Math.abs(e.x - px) + Math.abs(e.y - py) <= 8 && this.r() < 0.7) {
          const d = this.pathStep(e, px, py, false);
          if (d) return d;
        }
        if (forward) return forward;
        return pick(fwdAll.length ? fwdAll : opts);
      }
      case 'rato':
        if (forward && this.r() < 0.35) return forward;
        if (this.r() < 0.2) return pick(opts);
        return pick(fwdAll.length ? fwdAll : opts);
      case 'onca': {
        // percebe o perigo só em cima da hora, e nem sempre: dá para encurralar
        const danger = this.r() < 0.65 ? this.dangerMap(0.45) : new Set();
        const safe = opts.filter(([dx, dy]) => !danger.has(key(e.x + dx, e.y + dy)));
        if (danger.has(key(e.x, e.y)) && safe.length) return pick(safe);
        // fareja o Nelore quando ele está por perto; longe, ronda o território
        if (this.status === 'playing' && Math.abs(e.x - px) + Math.abs(e.y - py) <= 5 && this.r() < 0.8) {
          const d = this.pathStep(e, px, py, true, danger);
          if (d) return d;
        }
        const pool = safe.length ? safe : opts;
        const nb = pool.filter(d => !isBack(d));
        return pick(nb.length ? nb : pool);
      }
      default:
        return pick(opts);
    }
  }

  tryPounce(e) {
    if (e.pounceCd > 0 || this.status !== 'playing') return false;
    const p = this.player;
    const los = this.lineOfSight(e.x, e.y, Math.round(p.x), Math.round(p.y), 3);
    if (!los || los[0] !== e.dir[0] || los[1] !== e.dir[1]) return false;
    e.crouchT = 0.45; e.pounceCd = 5.5;
    this.emit('pounce', { x: e.x, y: e.y });
    return true;
  }

  /** Direção (se houver) em linha reta e desimpedida até o alvo, até n casas. */
  lineOfSight(x, y, tx, ty, n) {
    if (x !== tx && y !== ty) return null;
    const d = Math.abs(tx - x) + Math.abs(ty - y);
    if (d === 0 || d > n) return null;
    const dx = sgn(tx - x), dy = sgn(ty - y);
    for (let i = 1; i < d; i++) if (!this.isFloor(x + dx * i, y + dy * i) || this.bombAt(x + dx * i, y + dy * i)) return null;
    return [dx, dy];
  }

  /** Primeiro passo do caminho mais curto (busca em largura) do inimigo até o alvo. */
  pathStep(e, tx, ty, avoid, danger) {
    const start = key(e.x, e.y), goal = key(tx, ty);
    if (start === goal) return null;
    const prev = new Map([[start, -1]]);
    const q = [start];
    while (q.length) {
      const k = q.shift();
      if (k === goal) break;
      const x = k % COLS, y = (k / COLS) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy, nk = key(nx, ny);
        if (prev.has(nk)) continue;
        if (nk !== goal && !this.enemyOpen(nx, ny, e)) continue;
        if (nk === goal && !this.isFloor(nx, ny)) continue;
        if (avoid && danger && danger.has(nk)) continue;
        prev.set(nk, k); q.push(nk);
      }
    }
    if (!prev.has(goal)) return null;
    let k = goal;
    while (prev.get(k) !== start) { k = prev.get(k); if (k === -1 || k === undefined) return null; }
    const nx = k % COLS, ny = (k / COLS) | 0;
    return [nx - e.x, ny - e.y];
  }

  dangerMap(within) {
    const s = new Set();
    for (let k = 0; k < this.fire.length; k++) if (this.fire[k] > 0) s.add(k);
    for (const b of this.bombs) {
      if (b.done || b.timer > within) continue;
      const bx = Math.round(b.fx), by = Math.round(b.fy);
      s.add(key(bx, by));
      for (const [dx, dy] of DIRS) for (let i = 1; i <= b.range; i++) {
        const x = bx + dx * i, y = by + dy * i, t = this.tile(x, y);
        if (t === TILE.WALL) break;
        s.add(key(x, y));
        if (t === TILE.BLOCK && !b.giant) break;
      }
    }
    return s;
  }

  // ---------- chefão ----------
  stageOf(b) {
    const f = b.hp / b.maxHp;
    return f > BOSS.stages[0].above ? 0 : f > BOSS.stages[1].above ? 1 : 2;
  }

  updateBoss(b, dt) {
    if (b.invuln > 0) b.invuln -= dt;
    if (b.roarT > 0) { b.roarT -= dt; return; }
    const st = BOSS.stages[b.stage];
    b.stateT += dt;
    const p = this.player;
    const px = Math.round(p.x), py = Math.round(p.y);
    if (b.state === 'walk') {
      b.cooldown -= dt;
      let dist = st.walk * dt, guard = 0;
      while (dist > EPS && guard++ < 4) {
        if (b.x === b.tx && b.y === b.ty) {
          b.fx = b.x; b.fy = b.y;
          // alinhado com o Nelore? prepara a investida
          if (b.cooldown <= 0 && this.status === 'playing' && this.chargeLine(b, px, py, st.breaks)) {
            const d = [sgn(px - b.x), sgn(py - b.y)];
            b.state = 'warn'; b.stateT = 0; b.dir = d; if (d[0]) b.face = d[0];
            this.emit('bosswarn', { x: b.x, y: b.y });
            return;
          }
          let d = this.status === 'playing' ? this.pathStep(b, px, py, true, this.dangerMap(0.4)) : null;
          if (!d || this.r() < 0.12) { const o = this.options(b); d = o.length ? o[Math.floor(this.r() * o.length)] : null; }
          if (!d) { return; }
          b.dir = d; b.tx = b.x + d[0]; b.ty = b.y + d[1]; if (d[0]) b.face = d[0];
        }
        const rem = Math.abs(b.tx - b.x) + Math.abs(b.ty - b.y);
        const s = Math.min(dist, rem);
        b.x += b.dir[0] * s; b.y += b.dir[1] * s; dist -= s;
        if (s >= rem - EPS) { b.x = b.tx; b.y = b.ty; }
      }
    } else if (b.state === 'warn') {
      if (b.stateT >= st.warn) { b.state = 'charge'; b.stateT = 0; b.tx = b.x; b.ty = b.y; this.emit('bosscharge'); }
    } else if (b.state === 'charge') {
      let dist = st.charge * dt, guard = 0;
      while (dist > EPS && guard++ < 6) {
        if (b.x === b.tx && b.y === b.ty) {
          const nx = b.x + b.dir[0], ny = b.y + b.dir[1];
          const t = this.tile(nx, ny);
          const bomb = this.bombAt(nx, ny) || this.bombAtRounded(nx, ny);
          if (bomb) { bomb.timer = 0; this.explode(bomb); this.bombs = this.bombs.filter(o => !o.done); this.stun(b, st.stun + 0.4); return; }
          if (t === TILE.WALL) { this.stun(b, st.stun); return; }
          if (t === TILE.BLOCK) {
            if (st.breaks) { this.breakBlock(nx, ny, true); this.emit('bossbreak', { x: nx, y: ny }); }
            else { this.breakBlock(nx, ny); this.stun(b, st.stun * 0.8); return; }
          }
          b.fx = b.x; b.fy = b.y; b.tx = nx; b.ty = ny;
        }
        const rem = Math.abs(b.tx - b.x) + Math.abs(b.ty - b.y);
        const s = Math.min(dist, rem);
        b.x += b.dir[0] * s; b.y += b.dir[1] * s; dist -= s;
        if (s >= rem - EPS) { b.x = b.tx; b.y = b.ty; }
      }
    } else if (b.state === 'stun') {
      if (b.stateT >= b.stunFor) {
        b.state = 'walk'; b.stateT = 0; b.cooldown = st.cooldown;
        b.tx = Math.round(b.x); b.ty = Math.round(b.y); b.x = b.tx; b.y = b.ty;
        if (st.summon) this.summon(b, st.summon);
      }
    }
  }

  /** O alvo está na mesma linha/coluna, sem parede (e sem bloco, se ainda não quebra blocos) no meio? */
  chargeLine(b, px, py, breaks) {
    if (b.x !== px && b.y !== py) return false;
    const d = Math.abs(px - b.x) + Math.abs(py - b.y);
    if (d === 0 || d > 9) return false;
    const dx = sgn(px - b.x), dy = sgn(py - b.y);
    for (let i = 1; i < d; i++) {
      const t = this.tile(b.x + dx * i, b.y + dy * i);
      if (t === TILE.WALL) return false;
      if (t === TILE.BLOCK && !breaks) return false;
    }
    return true;
  }

  stun(b, time) {
    b.state = 'stun'; b.stateT = 0; b.stunFor = time;
    b.tx = b.x; b.ty = b.y;
    this.emit('bossstun', { x: b.x, y: b.y });
  }

  summon(b, max) {
    const alive = this.enemies.filter(e => e.alive && e.type === 'fogo').length;
    if (alive >= max) return;
    const p = this.player;
    const spots = [];
    for (let y = 1; y < ROWS - 1; y++) for (let x = 1; x < COLS - 1; x++) {
      if (!this.enemyOpen(x, y)) continue;
      const dp = Math.abs(x - Math.round(p.x)) + Math.abs(y - Math.round(p.y));
      const db = Math.abs(x - b.x) + Math.abs(y - b.y);
      if (dp >= 5 && db <= 4) spots.push([x, y]);
    }
    if (!spots.length) return;
    const [x, y] = spots[Math.floor(this.r() * spots.length)];
    const e = this.makeEnemy('fogo', x, y);
    e.wait = 0.8;
    this.enemies.push(e);
    this.emit('summon', { x, y });
  }

  hurtBoss(b, dmg) {
    if (b.invuln > 0 || !b.alive) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.invuln = BOSS.invuln;
    this.emit('bosshit', { hp: b.hp, x: b.x, y: b.y });
    if (b.hp <= 0) {
      b.alive = false; b.dyingT = 0; b.state = 'dying';
      this.score += ENEMIES.minotauro.points;
      this.stats.kills++;
      for (const o of this.enemies) if (o.alive) this.killEnemy(o);
      this.player.invuln = 99;
      this.emit('bossdown', { x: b.x, y: b.y });
      return;
    }
    const ns = this.stageOf(b);
    if (ns !== b.stage) {
      b.stage = ns; b.roarT = 1.0;
      if (b.state === 'warn' || b.state === 'charge') this.stun(b, 0.6);
      this.emit('bossstage', { stage: ns });
    }
  }
}
