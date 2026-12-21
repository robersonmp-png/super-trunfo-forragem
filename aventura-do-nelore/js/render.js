// render.js: desenha a fase no canvas (2.5D), com animações, partículas e câmera que segue o Nelore.
import { COLS, ROWS, TILE, BOMB, ITEMS } from './config.js';
import { SPRITES, scaled, makeTileset, paintFloor, drawGate, drawItemIcon, LIFT } from './art.js';

const MIN_TILE = 40;      // tamanho mínimo da casa em pixels de tela (CSS)

// Como cada desenho é mostrado: altura em casas, para que lado olha, onde ficam os pés.
const LOOK = {
  boi:       { h: 1.16, face: -1, foot: 0.42 },
  cigarra:   { h: 0.72, face: -1, foot: 0.3 },
  fogo:      { h: 1.18, face: 1, foot: 0.42 },
  carroca:   { h: 1.02, face: 1, foot: 0.4 },
  rato:      { h: 0.5, face: 1, foot: 0.3 },
  onca:      { h: 0.78, face: 1, foot: 0.36 },
  minotauro: { h: 2.2, face: 1, foot: 0.45 },
};

const tintCache = new Map();
function tinted(name, h, color) {
  const k = name + h + color;
  if (tintCache.has(k)) return tintCache.get(k);
  const base = scaled(name, h);
  if (!base) return null;
  const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
  const g = c.getContext('2d');
  g.drawImage(base, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  tintCache.set(k, c);
  return c;
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.particles = [];
    this.floats = [];
    this.shake = 0;
    this.flash = 0;
    this.time = 0;
    this.cam = { x: 0, y: 0 };
    this.cssW = 1; this.cssH = 1; this.dpr = 1; this.TS = 40;
    this.blockAnim = new Map();
  }

  resize(cssW, cssH) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = cssW; this.cssH = cssH;
    this.cv.width = Math.round(cssW * this.dpr);
    this.cv.height = Math.round(cssH * this.dpr);
    this.cv.style.width = cssW + 'px'; this.cv.style.height = cssH + 'px';
    this.tilesetFor = null; // refaz as peças no novo tamanho
    tintCache.clear();
  }

  /** Tamanho da casa. Na batalha final a arena inteira fica sempre à vista, para o chefão nunca atacar de fora da tela. */
  computeTS(game) {
    const fit = Math.min(this.cssW / COLS, this.cssH / ROWS);
    let ts;
    if (game && game.phase.boss) ts = Math.max(20, Math.floor(fit));
    else ts = fit >= MIN_TILE ? Math.floor(fit) : Math.max(MIN_TILE, Math.min(46, Math.floor(this.cssH / ROWS)));
    return Math.round(ts * this.dpr);
  }

  prepare(game) {
    const ts = this.computeTS(game);
    if (ts !== this.TS) { this.TS = ts; this.tilesetFor = null; tintCache.clear(); }
    const key = game.phase.key + ':' + this.TS + ':' + game.seed;
    if (this.tilesetFor === key && this.game === game) return;
    this.game = game;
    this.tiles = makeTileset(game.phase.key, this.TS);
    this.floor = paintFloor(game.phase.key, game.level, this.TS);
    this.tilesetFor = key;
    this.particles.length = 0; this.floats.length = 0;
    this.snapCamera(game);
  }

  snapCamera(game) { const c = this.cameraTarget(game); this.cam.x = c.x; this.cam.y = c.y; }

  cameraTarget(game) {
    const TS = this.TS, W = this.cv.width, H = this.cv.height;
    const mapW = COLS * TS, mapH = ROWS * TS;
    const p = game.player;
    let x, y;
    if (mapW <= W) x = (mapW - W) / 2; else x = Math.max(0, Math.min(mapW - W, (p.x + 0.5) * TS - W / 2));
    if (mapH <= H) y = (mapH - H) / 2; else y = Math.max(-TS * LIFT, Math.min(mapH - H, (p.y + 0.5) * TS - H / 2));
    if (mapH <= H) y -= TS * LIFT * 0.5;
    return { x, y };
  }

  // ---------- efeitos a partir dos eventos do jogo ----------
  onEvents(events, game) {
    const TS = this.TS;
    const P = (x, y) => [(x + 0.5) * TS, (y + 0.5) * TS];
    for (const e of events) {
      switch (e.type) {
        case 'place': { const [px, py] = P(e.x, e.y); for (let i = 0; i < 6; i++) this.puff(px, py + TS * 0.25, '#d9c9a0', 0.12, 0.5); break; }
        case 'explode': {
          const [px, py] = P(e.x, e.y);
          this.shake = Math.max(this.shake, e.giant ? 0.45 : 0.22);
          const browns = ['#5a3518', '#744622', '#8f5c2e', '#a9763f', '#c39259'];
          // fumaça que se espalha pelos braços da cruz e vai sumindo devagar
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < 3; i++) {
            const sp = TS * (1.2 + Math.random() * 1.4) * (e.giant ? 1.4 : 1);
            this.particles.push({ k: 'puff', x: px, y: py, vx: dx * sp + (Math.random() - 0.5) * TS * 0.6, vy: dy * sp + (Math.random() - 0.5) * TS * 0.6 - TS * 0.3, r: TS * (0.14 + Math.random() * 0.1), c: browns[(i + dx + 2) % 5], life: 1.1 + Math.random() * 0.5, max: 1.6 });
          }
          for (let i = 0; i < 8; i++) this.puff(px, py, browns[i % 5], 0.24, 1.3);
          for (let i = 0; i < 10; i++) this.spark(px, py, browns[i % 3], 0.06, 7); // respingos cartunescos
          this.float(px, py - TS * 0.5, e.giant ? 'BOOM!' : 'PLOFT!', '#fff3d6', '#5a3518', 0.7);
          break;
        }
        case 'block': {
          const [px, py] = P(e.x, e.y);
          const col = { verde: '#6fbf45', seca: '#e3bf62', estrada: '#e6d3a3', curral: '#a06b38', pantanal: '#58a845', arena: '#e7c56a' }[game.phase.key];
          for (let i = 0; i < 10; i++) this.spark(px, py, col, 0.06, 6);
          this.blockAnim.set(e.y * COLS + e.x, this.time);
          break;
        }
        case 'pickup': {
          const [px, py] = P(e.x, e.y);
          this.ring(px, py, ITEMS[e.item].color);
          this.float(px, py - TS * 0.6, e.gained ? ITEMS[e.item].short : 'No máximo! +50', '#fff', ITEMS[e.item].color, 1.6);
          for (let i = 0; i < 14; i++) this.spark(px, py, ['#fff6a0', '#ffffff', ITEMS[e.item].color][i % 3], 0.05, 6, true);
          break;
        }
        case 'kill': {
          const [px, py] = P(e.x, e.y);
          for (let i = 0; i < 8; i++) this.puff(px, py, '#ffffff', 0.16, 0.6);
          this.float(px, py - TS * 0.3, '+' + e.points, '#fff', '#e0502a', 1.1);
          break;
        }
        case 'shield': this.hurtT = 0.6; this.flash = 0.25; this.ring((game.player.x + 0.5) * TS, (game.player.y + 0.5) * TS, '#1aa39a'); break;
        case 'bosshit': { const [px, py] = P(e.x, e.y); this.float(px, py - TS * 1.8, 'AI!', '#fff', '#d4352e', 0.9); this.shake = 0.35; break; }
        case 'bossstage': this.shake = 0.6; this.flash = 0.35; break;
        case 'bossstun': { const [px, py] = P(e.x, e.y); this.shake = 0.3; for (let i = 0; i < 10; i++) this.puff(px, py + TS * 0.3, '#cdb48a', 0.2, 0.7); break; }
        case 'bossbreak': { const [px, py] = P(e.x, e.y); for (let i = 0; i < 10; i++) this.spark(px, py, '#e7c56a', 0.07, 7); break; }
        case 'bossdown': this.shake = 0.8; this.flash = 0.6; break;
        case 'exitfound': { const [px, py] = P(e.x, e.y); this.float(px, py - TS * 0.6, 'Porteira!', '#fff', '#8a5a2b', 1.4); break; }
        case 'exitopen': if (game.exit) { const [px, py] = P(game.exit[0], game.exit[1]); for (let i = 0; i < 20; i++) this.spark(px, py, '#fff2a0', 0.05, 5, true); } break;
        case 'summon': { const [px, py] = P(e.x, e.y); for (let i = 0; i < 12; i++) this.spark(px, py, '#ff9a2a', 0.06, 5, true); break; }
        case 'death': this.shake = 0.3; break;
      }
    }
  }

  puff(x, y, color, size, life) {
    const TS = this.TS, a = Math.random() * Math.PI * 2, s = Math.random() * TS * 1.6;
    this.particles.push({ k: 'puff', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - TS * 0.4, r: TS * size * (0.6 + Math.random() * 0.8), c: color, life, max: life });
  }
  spark(x, y, color, size, speed, up) {
    const TS = this.TS, a = up ? -Math.PI / 2 + (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2, s = TS * (speed * (0.4 + Math.random() * 0.8));
    this.particles.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - TS * 1.5, r: TS * size * (0.5 + Math.random()), c: color, life: 0.7, max: 0.7, grav: TS * 9 });
  }
  ring(x, y, color) { this.particles.push({ k: 'ring', x, y, r: this.TS * 0.3, c: color, life: 0.5, max: 0.5 }); }
  float(x, y, text, color, stroke, life) { this.floats.push({ x, y, text, color, stroke, life, max: life }); }

  // ---------- quadro ----------
  draw(game, dt) {
    this.time += dt;
    this.prepare(game);
    const g = this.g, TS = this.TS, W = this.cv.width, H = this.cv.height;
    const t = this.time;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = game.phase.bg; g.fillRect(0, 0, W, H);

    const target = this.cameraTarget(game);
    const k = Math.min(1, dt * 8);
    this.cam.x += (target.x - this.cam.x) * k; this.cam.y += (target.y - this.cam.y) * k;
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake -= dt; const m = TS * 0.12 * Math.min(1, this.shake * 4); sx = (Math.random() - 0.5) * m; sy = (Math.random() - 0.5) * m; }
    g.translate(Math.round(-this.cam.x + sx), Math.round(-this.cam.y + sy));

    g.drawImage(this.floor, 0, 0);
    if (game.phase.key === 'pantanal') this.drawWaterShine(game, g, TS, t);

    // objetos por linha (de cima para baixo) para que o de baixo cubra o de cima
    const ents = [];
    for (const e of game.enemies) if (e.alive || e.dyingT < 0.7 || (e.type === 'minotauro' && e.dyingT < 3)) ents.push({ y: e.y, e });
    ents.push({ y: game.player.y, p: game.player });
    ents.sort((a, b) => a.y - b.y);
    let ei = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const tt = game.grid[y][x];
        const px = x * TS, py = y * TS - TS * LIFT;
        if (tt === TILE.WALL) {
          const border = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
          const img = border ? ((x === 0 || x === COLS - 1) && y !== 0 && y !== ROWS - 1 ? this.tiles.borderV : this.tiles.borderH) : (game.level.deco[y][x] < 0.5 ? this.tiles.pillarA : this.tiles.pillarB);
          g.drawImage(img, px, py);
        } else if (tt === TILE.BLOCK) {
          const kk = y * COLS + x;
          if (game.breaking.has(kk)) {
            const f = game.breaking.get(kk) / 0.35;
            g.save(); g.globalAlpha = f; g.translate(px + TS / 2, py + TS * 0.9); g.scale(0.6 + 0.4 * f, 0.4 + 0.6 * f); g.rotate((1 - f) * 0.3 * (x % 2 ? 1 : -1));
            g.drawImage(this.tiles.block, -TS / 2, -TS * 0.9); g.restore();
          } else g.drawImage(this.tiles.block, px, py);
        } else {
          const kk = y * COLS + x;
          if (game.exit && game.exitRevealed && game.exit[0] === x && game.exit[1] === y) drawGate(g, (x + 0.5) * TS, (y + 0.5) * TS, TS, game.exitOpen, t);
          if (game.revealed.has(kk)) {
            const bob = Math.sin(t * 4 + x) * TS * 0.05;
            drawItemIcon(g, game.revealed.get(kk), (x + 0.5) * TS, (y + 0.45) * TS + bob, TS * 0.72, t + x);
          }
        }
      }
      for (const b of game.bombs) if (Math.round(b.fy) === y) this.drawBomb(g, b, TS, t);
      while (ei < ents.length && ents[ei].y < y + 0.5) { const it = ents[ei++]; if (it.p) this.drawPlayer(g, game, TS, t); else this.drawEnemy(g, game, it.e, TS, t); }
    }
    while (ei < ents.length) { const it = ents[ei++]; if (it.p) this.drawPlayer(g, game, TS, t); else this.drawEnemy(g, game, it.e, TS, t); }

    this.drawFire(g, game, TS, t);
    this.drawThemeExtras(g, game, TS, t);
    this.drawParticles(g, dt);

    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawGrade(g, game, W, H, t);
    if (this.flash > 0) { this.flash -= dt; g.fillStyle = `rgba(255,255,255,${Math.max(0, this.flash) * 1.6})`; g.fillRect(0, 0, W, H); }
  }

  drawWaterShine(game, g, TS, t) {
    g.save();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, TS * 0.03);
    for (const k of game.level.water) {
      const x = k % COLS, y = (k / COLS) | 0;
      if (game.grid[y][x] !== TILE.WATER) continue;
      for (let i = 0; i < 2; i++) {
        const ph = (t * 0.6 + i * 0.5 + (x * 0.37 + y * 0.21)) % 1;
        g.globalAlpha = 1 - ph;
        g.beginPath(); g.ellipse((x + 0.35 + i * 0.3) * TS, (y + 0.4 + i * 0.25) * TS, TS * 0.1 + ph * TS * 0.22, TS * 0.05 + ph * TS * 0.1, 0, 0, Math.PI * 2); g.stroke();
      }
    }
    g.restore();
  }

  drawBomb(g, b, TS, t) {
    const x = (b.fx + 0.5) * TS, y = (b.fy + 0.5) * TS;
    const left = Math.max(0, b.timer);
    const urgent = left < 0.9;
    const pulse = 1 + Math.sin(b.t * (urgent ? 26 : 9)) * (urgent ? 0.09 : 0.04);
    const shakeX = urgent ? (Math.random() - 0.5) * TS * 0.08 : 0;
    const size = (b.giant ? 1.45 : 1.0) * pulse;
    const img = scaled('placa', TS * (urgent ? 0.56 : 0.46) * size);
    g.save(); g.translate(x + shakeX, y + TS * 0.2);
    const spawn = Math.min(1, b.t / 0.18);
    g.scale(spawn * (1.15 - 0.15 * spawn), spawn);
    if (b.giant) { const grd = g.createRadialGradient(0, 0, TS * 0.1, 0, 0, TS * 0.8); grd.addColorStop(0, 'rgba(120,70,30,.45)'); grd.addColorStop(1, 'rgba(120,70,30,0)'); g.fillStyle = grd; g.fillRect(-TS, -TS, TS * 2, TS * 2); }
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(0, TS * 0.05, TS * 0.38 * size, TS * 0.1 * size, 0, 0, Math.PI * 2); g.fill();
    if (img) g.drawImage(img, -img.width / 2, -img.height + TS * 0.08);
    // anel do tempo
    g.strokeStyle = urgent ? '#ff3b1f' : '#fff2b0'; g.lineWidth = TS * 0.05;
    g.beginPath(); g.arc(0, -TS * 0.55 * size, TS * 0.1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (left / b.fuse)); g.stroke();
    g.restore();
    // fumacinha
    if (Math.random() < (urgent ? 0.5 : 0.12)) this.particles.push({ k: 'puff', x: x + (Math.random() - 0.5) * TS * 0.2, y: y - TS * 0.2, vx: (Math.random() - 0.5) * TS * 0.3, vy: -TS * 0.8, r: TS * 0.06, c: urgent ? '#8f5c2e' : '#b8946a', life: 0.7, max: 0.7 });
  }

  drawPlayer(g, game, TS, t) {
    const p = game.player;
    const L = LOOK.boi;
    let x = (p.x + 0.5) * TS, y = (p.y + 0.5) * TS + TS * L.foot;
    const dying = game.status === 'dying' || game.status === 'dead';
    let rot = 0, sxs = 1, sys = 1, alpha = 1;
    const walk = p.moving ? p.walkT * 2.2 : 0;
    if (p.moving) { y -= Math.abs(Math.sin(walk * Math.PI)) * TS * 0.07; rot = Math.sin(walk * Math.PI * 2) * 0.04; }
    else { sys = 1 + Math.sin(t * 2.5) * 0.015; }
    if (p.celebrateT > 0 || game.status === 'cleared') {
      const c = game.status === 'cleared' ? game.statusT : 0.8 - p.celebrateT;
      y -= Math.abs(Math.sin(c * 7)) * TS * 0.35; sxs = 1 + Math.sin(c * 14) * 0.06;
      if (Math.random() < 0.3) this.spark(x, y - TS * 0.8, ['#ffd23a', '#ff6fa8', '#7fd6ff'][Math.floor(Math.random() * 3)], 0.05, 4, true);
    }
    if (p.scared && !dying) { x += Math.sin(t * 60) * TS * 0.025; }
    if (this.hurtT > 0) { this.hurtT -= 1 / 60; x += Math.sin(t * 70) * TS * 0.06; rot += Math.sin(t * 50) * 0.12; } // levou um golpe
    if (p.moving && p.speed >= 2 && Math.random() < 0.25) this.puff(x - p.face * TS * -0.3, y - TS * 0.05, '#d8c49a', 0.07, 0.4); // correndo: poeira
    if (dying) { const d = Math.min(1, game.statusT / 0.6); rot = d * Math.PI / 2 * p.face; alpha = Math.max(0, 1 - Math.max(0, game.statusT - 1.0) / 0.7); y -= Math.sin(d * Math.PI) * TS * 0.3; }
    if (p.invuln > 0 && !dying && game.status !== 'cleared' && Math.floor(t * 12) % 2) alpha *= 0.35;
    const h = TS * L.h;
    const img = dying && game.statusT > 0.15 ? tinted('boi', h, 'rgba(60,40,30,.55)') : (this.hurtT > 0.3 ? tinted('boi', h, 'rgba(255,255,255,.7)') : scaled('boi', h));
    g.save(); g.translate(x, y); g.globalAlpha = alpha;
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(0, -TS * 0.02, TS * 0.42, TS * 0.11, 0, 0, Math.PI * 2); g.fill();
    g.rotate(rot); g.scale(sxs * (p.face === L.face ? 1 : -1), sys);
    if (img) g.drawImage(img, -img.width / 2, -img.height);
    g.restore();
    if (p.shield && !dying) {
      g.save(); g.globalAlpha = 0.35 + Math.sin(t * 5) * 0.12;
      const grd = g.createRadialGradient(x, y - h * 0.5, h * 0.2, x, y - h * 0.5, h * 0.75);
      grd.addColorStop(0, 'rgba(120,255,240,0)'); grd.addColorStop(0.8, 'rgba(120,255,240,.35)'); grd.addColorStop(1, 'rgba(200,255,250,.9)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y - h * 0.5, h * 0.72, 0, Math.PI * 2); g.fill(); g.restore();
    }
    if (p.scared && !dying) { // gota de suor e "!"
      g.save(); g.fillStyle = '#8fd8ff'; g.beginPath(); g.ellipse(x + TS * 0.28 * p.face, y - h * 0.9, TS * 0.06, TS * 0.09, 0, 0, Math.PI * 2); g.fill();
      g.font = `900 ${TS * 0.42}px Archivo, sans-serif`; g.textAlign = 'center'; g.lineWidth = TS * 0.08; g.strokeStyle = '#7a1a10'; g.fillStyle = '#ffd23a';
      const by = y - h - TS * 0.12 - Math.abs(Math.sin(t * 10)) * TS * 0.08;
      g.strokeText('!', x, by); g.fillText('!', x, by); g.restore();
    }
    if (dying && game.statusT > 0.4) { // estrelinhas de tontura
      for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; drawStar(g, x + Math.cos(a) * TS * 0.35, y - TS * 0.7 + Math.sin(a) * TS * 0.12, TS * 0.09, '#ffd23a'); }
    }
  }

  drawEnemy(g, game, e, TS, t) {
    const L = LOOK[e.type];
    let x = (e.x + 0.5) * TS, y = (e.y + 0.5) * TS + TS * L.foot;
    let sxs = 1, sys = 1, rot = 0, alpha = 1;
    const T = e.animT;
    if (!e.alive && e.type !== 'minotauro') { const d = e.dyingT / 0.7; sxs = sys = 1 - d; rot = d * 6; alpha = 1 - d; y -= d * TS * 0.4; }
    switch (e.type) {
      case 'cigarra': y -= Math.abs(Math.sin(T * 9)) * TS * 0.12; sys *= 1 + Math.sin(T * 40) * 0.04; break;
      case 'fogo': sxs *= 1 + Math.sin(T * 13) * 0.04; sys *= 1 + Math.cos(T * 11) * 0.05; break;
      case 'carroca': rot += Math.sin(T * 12) * 0.025; y -= Math.abs(Math.sin(T * 6)) * TS * 0.03; break;
      case 'rato': y -= Math.abs(Math.sin(T * 18)) * TS * 0.05; break;
      case 'onca':
        if (e.crouchT > 0) { sys *= 0.82; sxs *= 1.08; x += (Math.random() - 0.5) * TS * 0.05; }
        else if (e.pounceT > 0) { sxs *= 1.15; sys *= 0.92; }
        else y -= Math.abs(Math.sin(T * 7)) * TS * 0.04;
        break;
    }
    if (e.wait > 0 && e.alive && e.type !== 'minotauro' && game.time < 3) alpha *= 0.55 + 0.45 * Math.abs(Math.sin(t * 8)); // aparecendo
    if (e.type === 'minotauro') return this.drawBoss(g, game, e, TS, t, x, y);
    const h = TS * L.h;
    const img = scaled(e.type, h);
    if (!img) return;
    g.save(); g.translate(x, y); g.globalAlpha = Math.max(0, alpha);
    if (e.type === 'fogo') { const grd = g.createRadialGradient(0, -h * 0.5, 2, 0, -h * 0.5, h * 0.7); grd.addColorStop(0, 'rgba(255,170,40,.45)'); grd.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = grd; g.fillRect(-h, -h * 1.2, h * 2, h * 1.6); }
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, -TS * 0.02, Math.min(img.width * 0.42, TS * 0.6), TS * 0.1, 0, 0, Math.PI * 2); g.fill();
    g.rotate(rot); g.scale(sxs * ((e.face || 1) === L.face ? 1 : -1), sys);
    g.drawImage(img, -img.width / 2, -img.height);
    g.restore();
    if (e.type === 'fogo' && e.alive && Math.random() < 0.35) this.particles.push({ k: 'spark', x: x + (Math.random() - 0.5) * TS * 0.4, y: y - h * 0.6, vx: (Math.random() - 0.5) * TS * 0.4, vy: -TS * 1.2, r: TS * 0.04, c: Math.random() < 0.5 ? '#ffb02a' : '#ff6a1a', life: 0.5, max: 0.5, grav: -TS });
    if (e.type === 'onca' && e.crouchT > 0) { g.save(); g.font = `900 ${TS * 0.36}px Archivo, sans-serif`; g.textAlign = 'center'; g.fillStyle = '#ffd23a'; g.strokeStyle = '#5a2a00'; g.lineWidth = TS * 0.06; g.strokeText('!!', x, y - h - TS * 0.1); g.fillText('!!', x, y - h - TS * 0.1); g.restore(); }
  }

  drawBoss(g, game, b, TS, t, x, y) {
    const L = LOOK.minotauro;
    const h = TS * L.h;
    let sxs = 1, sys = 1, rot = 0, alpha = 1, img = scaled('minotauro', h);
    if (b.state === 'walk') { y -= Math.abs(Math.sin(b.animT * 5)) * TS * 0.06; rot = Math.sin(b.animT * 5) * 0.03; }
    if (b.state === 'warn') { x += (Math.random() - 0.5) * TS * 0.12; sys = 0.94; if (Math.random() < 0.5) this.puff(x + TS * 0.25 * (b.face || 1), y - h * 0.78, '#ffffff', 0.08, 0.5); }
    if (b.state === 'charge') { rot = 0.18 * (b.dir[0] || 0); if (Math.random() < 0.7) this.puff(x - b.dir[0] * TS * 0.4, y - TS * 0.1 - b.dir[1] * TS * 0.4, '#d8c49a', 0.14, 0.5); }
    if (b.roarT > 0) { sxs = 1.08 + Math.sin(t * 40) * 0.03; sys = 1.08; }
    if (!b.alive) { const d = Math.min(1, b.dyingT / 1.2); rot = d * 1.4; alpha = 1 - Math.max(0, b.dyingT - 1.6) / 1.2; y -= Math.sin(d * Math.PI) * TS * 0.3; img = tinted('minotauro', h, 'rgba(40,30,30,.45)'); }
    if (b.invuln > 0 && b.alive && Math.floor(t * 14) % 2) img = tinted('minotauro', h, 'rgba(255,255,255,.75)');
    g.save(); g.translate(x, y); g.globalAlpha = Math.max(0, alpha);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(0, -TS * 0.02, TS * 0.7, TS * 0.18, 0, 0, Math.PI * 2); g.fill();
    if (b.stage === 2 && b.alive) { const grd = g.createRadialGradient(0, -h * 0.5, h * 0.1, 0, -h * 0.5, h * 0.7); grd.addColorStop(0, 'rgba(255,40,20,.25)'); grd.addColorStop(1, 'rgba(255,40,20,0)'); g.fillStyle = grd; g.fillRect(-h, -h * 1.2, h * 2, h * 1.5); }
    g.rotate(rot); g.scale(sxs * ((b.face || 1) === L.face ? 1 : -1), sys);
    if (img) g.drawImage(img, -img.width / 2, -img.height);
    if (b.state === 'warn' || b.roarT > 0 || b.stage === 2) { // olhos vermelhos
      g.fillStyle = `rgba(255,30,10,${0.6 + Math.sin(t * 20) * 0.3})`;
      g.beginPath(); g.arc(-h * 0.055, -h * 0.795, TS * 0.06, 0, Math.PI * 2); g.arc(h * 0.075, -h * 0.795, TS * 0.06, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    if (b.state === 'stun') for (let i = 0; i < 4; i++) { const a = t * 6 + i * 1.57; drawStar(g, x + Math.cos(a) * TS * 0.6, y - h * 0.95 + Math.sin(a) * TS * 0.15, TS * 0.12, '#ffd23a'); }
    if (b.state === 'warn') { // linha de alerta da investida
      g.save(); g.globalAlpha = 0.35 + 0.25 * Math.sin(t * 25);
      g.fillStyle = '#ff3b1f'; g.strokeStyle = '#fff3c4'; g.lineWidth = TS * 0.04;
      let cx = b.x, cy = b.y;
      for (let i = 0; i < 14; i++) { cx += b.dir[0]; cy += b.dir[1]; const tt = game.tile(cx, cy); if (tt === TILE.WALL) break; g.beginPath(); g.moveTo((cx + 0.5 - b.dir[0] * 0.3 - b.dir[1] * 0.3) * TS, (cy + 0.5 - b.dir[1] * 0.3 - b.dir[0] * 0.3) * TS); g.lineTo((cx + 0.5 + b.dir[0] * 0.3) * TS, (cy + 0.5 + b.dir[1] * 0.3) * TS); g.lineTo((cx + 0.5 - b.dir[0] * 0.3 + b.dir[1] * 0.3) * TS, (cy + 0.5 - b.dir[1] * 0.3 + b.dir[0] * 0.3) * TS); g.closePath(); g.fill(); g.stroke(); }
      g.restore();
    }
  }

  /** Explosão de esterco: nuvem de fumaça marrom que se expande, se espalha e some (nada de fogo). */
  drawFire(g, game, TS, t) {
    g.save();
    const SHADES = ['#5a3518', '#744622', '#8f5c2e', '#a9763f', '#c39259'];
    for (let k = 0; k < game.fire.length; k++) {
      const f = game.fire[k];
      if (f <= 0) continue;
      const cx = k % COLS, cy = (k / COLS) | 0;
      const x = (cx + 0.5) * TS, y = (cy + 0.5) * TS;
      const life = 1 - f / BOMB.fireTime;                       // 0 -> 1
      const grow = 1 - Math.pow(1 - Math.min(1, life / 0.45), 3);  // expansão rápida, depois assenta
      const fade = life < 0.12 ? life / 0.12 : 1 - Math.max(0, life - 0.35) / 0.65 * 0.75;
      const h = game.fireH[k], v = game.fireV[k];
      const big = game.fireGiant[k] ? 1.12 : 1;
      // 7 bolotas por casa, com posições fixas por casa (não piscam) e leve deriva
      for (let i = 0; i < 7; i++) {
        const seed = Math.sin(k * 12.9898 + i * 78.233) * 43758.5453;
        const rA = seed - Math.floor(seed), rB = (seed * 7.13) - Math.floor(seed * 7.13);
        let ox = (rA - 0.5) * 0.7, oy = (rB - 0.5) * 0.7;
        if (h && !v) oy *= 0.45; if (v && !h) ox *= 0.45;     // segue o braço da cruz
        ox *= TS * (0.6 + grow * 0.5); oy *= TS * (0.6 + grow * 0.5);
        const drift = life * TS * 0.18;
        const r = TS * (0.2 + 0.16 * rA + 0.1 * grow) * big * (0.75 + grow * 0.45);
        const px = x + ox, py = y + oy - drift;
        g.globalAlpha = Math.max(0, fade) * 0.82;
        g.fillStyle = SHADES[(i + k) % 3];
        g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
        g.globalAlpha = Math.max(0, fade) * 0.7;
        g.fillStyle = SHADES[3 + (i % 2)];                     // brilho cartunesco por cima
        g.beginPath(); g.arc(px - r * 0.25, py - r * 0.3, r * 0.55, 0, Math.PI * 2); g.fill();
      }
      if (h && v && life < 0.5) { // miolo: anel de choque marrom claro
        g.globalAlpha = (1 - life / 0.5) * 0.8;
        g.strokeStyle = '#d9b07a'; g.lineWidth = TS * 0.08;
        g.beginPath(); g.arc(x, y, TS * (0.3 + life * 1.6) * big, 0, Math.PI * 2); g.stroke();
      }
    }
    g.globalAlpha = 1;
    g.restore();
  }

  drawThemeExtras(g, game, TS, t) {
    const key = game.phase.key;
    if (key === 'curral') { // moscas zumbindo nas bordas
      const fly = scaled('mosca', TS * 0.32);
      if (fly) for (let i = 0; i < 12; i++) {
        const side = i % 4, u = ((i * 0.37 + t * 0.05 * (1 + i % 3)) % 1);
        let fx, fy;
        if (side === 0) { fx = u * COLS; fy = 0.3; } else if (side === 1) { fx = u * COLS; fy = ROWS - 0.6; } else if (side === 2) { fx = 0.4; fy = u * ROWS; } else { fx = COLS - 0.6; fy = u * ROWS; }
        fx += Math.sin(t * 7 + i) * 0.35; fy += Math.cos(t * 9 + i * 2) * 0.3;
        g.save(); g.translate(fx * TS, fy * TS); g.scale(Math.sin(t * 3 + i) > 0 ? 1 : -1, 1); g.rotate(Math.sin(t * 30 + i) * 0.15); g.drawImage(fly, -fly.width / 2, -fly.height / 2); g.restore();
      }
    } else if (key === 'pantanal') { // cipós pendurados
      const vine = scaled('cipo', TS * 1.5);
      if (vine) for (let x = 1; x < COLS - 1; x += 3) { g.save(); g.translate((x + 0.5) * TS, -TS * 0.35); g.rotate(Math.sin(t * 1.3 + x) * 0.04); g.drawImage(vine, -vine.width / 2, 0); g.restore(); }
    } else if (key === 'arena') { // tochas no muro
      for (let x = 2; x < COLS - 1; x += 4) {
        const px = (x + 0.5) * TS, py = TS * -0.05;
        g.fillStyle = '#5e3b1d'; g.fillRect(px - TS * 0.05, py, TS * 0.1, TS * 0.35);
        const fl = 1 + Math.sin(t * 17 + x) * 0.15;
        const grd = g.createRadialGradient(px, py, 1, px, py, TS * 0.9 * fl); grd.addColorStop(0, 'rgba(255,200,90,.5)'); grd.addColorStop(1, 'rgba(255,160,60,0)');
        g.fillStyle = grd; g.fillRect(px - TS, py - TS, TS * 2, TS * 2);
        g.fillStyle = '#ff8a1f'; g.beginPath(); g.ellipse(px, py - TS * 0.08, TS * 0.09 * fl, TS * 0.17 * fl, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffe07a'; g.beginPath(); g.ellipse(px, py - TS * 0.04, TS * 0.05, TS * 0.09 * fl, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }

  drawGrade(g, game, W, H, t) { // iluminação de cada fase
    const key = game.phase.key;
    if (key === 'seca') { g.fillStyle = 'rgba(255,170,60,.08)'; g.fillRect(0, 0, W, H); }
    if (key === 'curral') { g.fillStyle = 'rgba(60,30,10,.08)'; g.fillRect(0, 0, W, H); }
    if (key === 'pantanal') { g.fillStyle = 'rgba(40,120,110,.07)'; g.fillRect(0, 0, W, H); }
    if (key === 'arena' || key === 'pantanal' || key === 'curral') {
      const grd = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, key === 'arena' ? 'rgba(40,10,0,.45)' : 'rgba(0,0,0,.25)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
    }
  }

  drawParticles(g, dt) {
    const TS = this.TS;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy = p.vy * 0.92 + (p.grav || 0) * dt; }
      const a = Math.max(0, p.life / p.max);
      g.globalAlpha = a;
      if (p.k === 'puff') { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r * (1.6 - a * 0.6), 0, Math.PI * 2); g.fill(); }
      else if (p.k === 'spark') { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
      else if (p.k === 'ring') { g.strokeStyle = p.c; g.lineWidth = TS * 0.08 * a; g.beginPath(); g.arc(p.x, p.y, p.r + (1 - a) * TS * 0.9, 0, Math.PI * 2); g.stroke(); }
    }
    g.globalAlpha = 1;
    this.particles = this.particles.filter(p => p.life > 0);
    if (this.particles.length > 400) this.particles.splice(0, this.particles.length - 400);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const f of this.floats) {
      f.life -= dt;
      const a = Math.max(0, f.life / f.max);
      const yy = f.y - (1 - a) * TS * 0.8;
      g.globalAlpha = Math.min(1, a * 2);
      g.font = `900 ${TS * 0.34}px Archivo, sans-serif`;
      g.lineWidth = TS * 0.09; g.strokeStyle = f.stroke; g.strokeText(f.text, f.x, yy);
      g.fillStyle = f.color; g.fillText(f.text, f.x, yy);
    }
    g.globalAlpha = 1;
    this.floats = this.floats.filter(f => f.life > 0);
  }
}

function capsule(g, x, y, w, h) {
  const r = Math.min(w, h) / 2;
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
}

function drawStar(g, x, y, r, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
