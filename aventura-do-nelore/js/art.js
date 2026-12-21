// art.js: carrega os desenhos (sprites) e pinta, por código, o chão, as paredes, os blocos e os ícones de cada fase.
import { COLS, ROWS, TILE, ITEMS } from './config.js';

export const SPRITES = {};
const SPRITE_FILES = ['boi', 'placa', 'cigarra', 'fogo', 'carroca', 'rato', 'mosca', 'onca', 'minotauro', 'cipo', 'barranco'];

export function loadSprites(base = 'img/') {
  return Promise.all(SPRITE_FILES.map(n => new Promise(res => {
    const im = new Image();
    im.onload = () => { SPRITES[n] = im; res(); };
    im.onerror = () => res();
    im.src = base + n + '.png';
  })));
}

/** Redimensiona um sprite uma vez (com qualidade) e guarda: desenhar imagens grandes a cada quadro pesa no celular. */
const scaledCache = new Map();
export function scaled(name, h) {
  const im = SPRITES[name];
  if (!im) return null;
  h = Math.max(4, Math.round(h));
  const k = name + '@' + h;
  let c = scaledCache.get(k);
  if (c) return c;
  const w = Math.round(im.width * h / im.height);
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  // reduz em etapas para ficar nítido
  let src = im, sw = im.width, sh = im.height;
  while (sw / 2 > w * 1.4) {
    const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
    const tg = t.getContext('2d'); tg.imageSmoothingQuality = 'high'; tg.drawImage(src, 0, 0, t.width, t.height);
    src = t; sw = t.width; sh = t.height;
  }
  g.drawImage(src, 0, 0, w, h);
  scaledCache.set(k, c);
  return c;
}
export function clearScaled() { scaledCache.clear(); }

// ---------- utilidades de pintura ----------
function rnd(seed) { let a = (seed * 2654435761) >>> 0; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 10000) / 10000; }; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function blob(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function ellipse(g, x, y, rx, ry, color) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

const THEMES = {
  verde:    { floor: ['#6cb43d', '#62aa37'], blade: '#4f932c', light: '#8fd05a' },
  seca:     { floor: ['#d6ba62', '#cdb059'], blade: '#a98d3c', light: '#e8d08a' },
  estrada:  { floor: ['#86b04f', '#7da748'], blade: '#5f8f35', light: '#a8cd6c', road: ['#c49a62', '#bb915a'] },
  curral:   { floor: ['#93714a', '#8a6943'], blade: '#6f5233', light: '#b08b5f' },
  pantanal: { floor: ['#5fa04b', '#579745'], blade: '#3f7e35', light: '#7fc066', water: '#3d93b8' },
  arena:    { floor: ['#6fba4c', '#66b045'], blade: '#4e9734', light: '#95d870' },
};

// ---------- chão ----------
function paintFloorTile(g, theme, x, y, ts, seed, cell) {
  const th = THEMES[theme];
  const r = rnd(seed * 997 + x * 31 + y * 17);
  const px = x * ts, py = y * ts;
  let base = th.floor[(x + y) & 1];
  if (cell === 'road') base = th.road[(x + y) & 1];
  g.fillStyle = base; g.fillRect(px, py, ts, ts);
  if (cell === 'road') {
    g.fillStyle = 'rgba(120,80,40,.25)';
    for (let i = 0; i < 4; i++) blob(g, px + r() * ts, py + r() * ts, ts * (0.04 + r() * 0.05), 'rgba(110,75,40,.22)');
    g.strokeStyle = 'rgba(100,65,30,.25)'; g.lineWidth = ts * 0.05;
    g.beginPath(); g.moveTo(px, py + ts * 0.3); g.lineTo(px + ts, py + ts * 0.3); g.moveTo(px, py + ts * 0.7); g.lineTo(px + ts, py + ts * 0.7); g.stroke();
    return;
  }
  if (theme === 'seca') {
    g.strokeStyle = 'rgba(130,95,40,.35)'; g.lineWidth = Math.max(1, ts * 0.025);
    if (r() < 0.45) { g.beginPath(); let cx = px + r() * ts, cy = py + r() * ts; g.moveTo(cx, cy); for (let i = 0; i < 3; i++) { cx += (r() - 0.5) * ts * 0.4; cy += (r() - 0.5) * ts * 0.4; g.lineTo(cx, cy); } g.stroke(); }
  }
  if (theme === 'curral') {
    if (r() < 0.32) { // esterco estilizado, discreto
      const cx = px + ts * (0.25 + r() * 0.5), cy = py + ts * (0.3 + r() * 0.45);
      ellipse(g, cx, cy, ts * 0.16, ts * 0.09, 'rgba(84,58,32,.85)');
      ellipse(g, cx - ts * 0.03, cy - ts * 0.02, ts * 0.09, ts * 0.045, 'rgba(110,78,44,.9)');
    }
    g.strokeStyle = 'rgba(214,180,90,.55)'; g.lineWidth = Math.max(1, ts * 0.02);
    for (let i = 0; i < 3; i++) { const sx = px + r() * ts, sy = py + r() * ts; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * ts * 0.25, sy + (r() - 0.5) * ts * 0.12); g.stroke(); }
    return;
  }
  // tufos de capim
  const n = theme === 'seca' ? 3 : 6;
  g.strokeStyle = th.blade; g.lineWidth = Math.max(1, ts * 0.03); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const bx = px + r() * ts, by = py + ts * 0.15 + r() * ts * 0.8;
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - ts * 0.04, by - ts * 0.12); g.moveTo(bx, by); g.lineTo(bx + ts * 0.03, by - ts * 0.14); g.stroke();
  }
  if (theme !== 'seca' && r() < 0.16) { // florzinha
    const fx = px + ts * (0.2 + r() * 0.6), fy = py + ts * (0.2 + r() * 0.6);
    const col = ['#fff7a8', '#ffffff', '#f6a6d8', '#ffd54a'][Math.floor(r() * 4)];
    for (let a = 0; a < 5; a++) blob(g, fx + Math.cos(a * 1.256) * ts * 0.04, fy + Math.sin(a * 1.256) * ts * 0.04, ts * 0.03, col);
    blob(g, fx, fy, ts * 0.025, '#e8a317');
  }
}

function paintWater(g, x, y, ts, grid) {
  const px = x * ts, py = y * ts;
  const grd = g.createLinearGradient(px, py, px, py + ts);
  grd.addColorStop(0, '#4aa3c8'); grd.addColorStop(1, '#2f7fa6');
  g.fillStyle = grd;
  rrect(g, px + 1, py + 1, ts - 2, ts - 2, ts * 0.22); g.fill();
  // margem enlameada onde encosta no chão
  g.strokeStyle = 'rgba(80,60,30,.45)'; g.lineWidth = ts * 0.06; g.stroke();
  // aguapé
  const r = rnd(x * 13 + y * 7);
  if (r() < 0.5) {
    const cx = px + ts * (0.25 + r() * 0.5), cy = py + ts * (0.25 + r() * 0.5);
    ellipse(g, cx, cy, ts * 0.12, ts * 0.08, '#3f8f3a'); ellipse(g, cx + ts * 0.08, cy + ts * 0.03, ts * 0.08, ts * 0.06, '#4aa244');
    blob(g, cx + ts * 0.02, cy - ts * 0.05, ts * 0.04, '#b689e0'); blob(g, cx + ts * 0.02, cy - ts * 0.05, ts * 0.015, '#ffe27a');
  }
}

/** Pinta todo o chão da fase (estático) numa imagem só. */
export function paintFloor(theme, lv, ts) {
  const c = canvas(COLS * ts, ROWS * ts);
  const g = c.getContext('2d');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const k = y * COLS + x;
    paintFloorTile(g, theme, x, y, ts, lv.seed, lv.road.has(k) ? 'road' : 'floor');
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (lv.grid[y][x] === TILE.WATER) paintWater(g, x, y, ts, lv.grid);
  if (theme === 'arena') {
    const grd = g.createRadialGradient(c.width / 2, c.height / 2, ts, c.width / 2, c.height / 2, c.width * 0.6);
    grd.addColorStop(0, 'rgba(255,240,170,.22)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
    // círculo da arena
    g.strokeStyle = 'rgba(255,250,210,.35)'; g.lineWidth = ts * 0.08;
    g.beginPath(); g.ellipse(c.width / 2, c.height / 2, ts * 4.2, ts * 3.1, 0, 0, Math.PI * 2); g.stroke();
  }
  return c;
}

// ---------- peças com altura (2.5D): desenhadas com "lift" para cima ----------
export const LIFT = 0.28; // fração da casa que o objeto sobe acima da própria casa

function piece(ts, fn) {
  const c = canvas(ts, ts * (1 + LIFT));
  const g = c.getContext('2d');
  g.translate(0, ts * LIFT);
  fn(g, ts);
  return c;
}

function shadow(g, ts, w = 0.42, y = 0.86) { ellipse(g, ts / 2, ts * y, ts * w, ts * 0.12, 'rgba(0,0,0,.22)'); }

function tree(g, ts, leaf, dark, flowers) {
  shadow(g, ts, 0.44, 0.88);
  g.fillStyle = '#6b4423'; rrect(g, ts * 0.43, ts * 0.45, ts * 0.14, ts * 0.42, ts * 0.04); g.fill();
  const parts = [[0.5, 0.2, 0.36], [0.3, 0.36, 0.25], [0.7, 0.36, 0.25], [0.5, 0.45, 0.27]];
  for (const [x, y, r] of parts) blob(g, ts * x, ts * y, ts * r, dark);
  for (const [x, y, r] of parts) blob(g, ts * x - ts * 0.03, ts * y - ts * 0.04, ts * r * 0.85, leaf);
  blob(g, ts * 0.4, ts * 0.12, ts * 0.11, 'rgba(255,255,255,.18)');
  if (flowers) for (let i = 0; i < 9; i++) blob(g, ts * (0.22 + ((i * 37) % 56) / 100), ts * (0.05 + ((i * 53) % 45) / 100), ts * 0.04, flowers);
}

function fencePost(g, ts, color = '#8b5a2b') {
  g.fillStyle = shade(color, -0.25); rrect(g, ts * 0.4, ts * -0.1, ts * 0.2, ts * 0.95, ts * 0.04); g.fill();
  g.fillStyle = color; rrect(g, ts * 0.42, ts * -0.12, ts * 0.14, ts * 0.92, ts * 0.04); g.fill();
}

const PAINTERS = {
  verde: {
    border(g, ts, vertical) {
      g.fillStyle = '#5a9a35'; g.fillRect(0, 0, ts, ts);
      shadow(g, ts, 0.48, 0.9);
      if (vertical) {
        g.fillStyle = '#a8743c'; g.fillRect(ts * 0.3, -ts * 0.25, ts * 0.12, ts * 1.25); g.fillRect(ts * 0.58, -ts * 0.25, ts * 0.12, ts * 1.25);
        g.fillStyle = '#c38d4f'; g.fillRect(ts * 0.31, -ts * 0.25, ts * 0.04, ts * 1.25); g.fillRect(ts * 0.59, -ts * 0.25, ts * 0.04, ts * 1.25);
        fencePost(g, ts);
      } else {
        fencePost(g, ts);
        g.fillStyle = '#a8743c'; g.fillRect(0, ts * 0.12, ts, ts * 0.13); g.fillRect(0, ts * 0.45, ts, ts * 0.13);
        g.fillStyle = '#c38d4f'; g.fillRect(0, ts * 0.12, ts, ts * 0.04); g.fillRect(0, ts * 0.45, ts, ts * 0.04);
      }
    },
    pillar(g, ts, v) { tree(g, ts, v < 0.5 ? '#3f9a3c' : '#48a43f', '#2a6e2a'); },
    block(g, ts) { // moita de capim
      shadow(g, ts, 0.42, 0.86);
      const blades = 16;
      for (let i = 0; i < blades; i++) {
        const bx = ts * (0.14 + 0.72 * i / blades), h = ts * (0.55 + ((i * 7) % 5) * 0.08);
        g.strokeStyle = i % 2 ? '#5aa83a' : '#7cc84a'; g.lineWidth = ts * 0.085; g.lineCap = 'round';
        g.beginPath(); g.moveTo(bx, ts * 0.86); g.quadraticCurveTo(bx + (i % 3 - 1) * ts * 0.08, ts * 0.86 - h * 0.6, bx + (i % 2 ? 1 : -1) * ts * 0.08, ts * 0.86 - h); g.stroke();
      }
      ellipse(g, ts / 2, ts * 0.72, ts * 0.38, ts * 0.18, '#4f9a33');
      for (let i = 0; i < 4; i++) blob(g, ts * (0.28 + i * 0.15), ts * 0.2 + (i % 2) * ts * 0.06, ts * 0.035, '#e7d36a');
    },
  },
  seca: {
    border(g, ts, vertical) {
      g.fillStyle = '#b89a4c'; g.fillRect(0, 0, ts, ts);
      fencePost(g, ts, '#7a5530');
      g.strokeStyle = '#6d6d6d'; g.lineWidth = Math.max(1, ts * 0.03);
      const lines = vertical ? [] : [0.1, 0.35, 0.6];
      for (const yy of lines) {
        g.beginPath(); g.moveTo(0, ts * yy); g.lineTo(ts, ts * yy + ts * 0.02); g.stroke();
        for (let i = 0; i < 3; i++) { const bx = ts * (0.15 + i * 0.33); g.beginPath(); g.moveTo(bx - ts * 0.04, ts * yy - ts * 0.04); g.lineTo(bx + ts * 0.04, ts * yy + ts * 0.05); g.moveTo(bx + ts * 0.04, ts * yy - ts * 0.04); g.lineTo(bx - ts * 0.04, ts * yy + ts * 0.05); g.stroke(); }
      }
      if (vertical) {
        for (const xx of [0.3, 0.7]) {
          g.beginPath(); g.moveTo(ts * xx, -ts * 0.25); g.lineTo(ts * xx, ts); g.stroke();
          for (let i = 0; i < 3; i++) { const by = ts * (0.0 + i * 0.33); g.beginPath(); g.moveTo(ts * xx - ts * 0.05, by - ts * 0.04); g.lineTo(ts * xx + ts * 0.05, by + ts * 0.04); g.stroke(); }
        }
      }
    },
    pillar(g, ts) { // cupinzeiro
      shadow(g, ts, 0.4, 0.88);
      const grd = g.createLinearGradient(0, -ts * 0.2, ts, ts);
      grd.addColorStop(0, '#c4743c'); grd.addColorStop(1, '#7d3f1c');
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(ts * 0.12, ts * 0.88); g.quadraticCurveTo(ts * 0.18, ts * 0.2, ts * 0.42, -ts * 0.18); g.quadraticCurveTo(ts * 0.55, -ts * 0.25, ts * 0.62, -ts * 0.05);
      g.quadraticCurveTo(ts * 0.85, ts * 0.3, ts * 0.88, ts * 0.88); g.closePath(); g.fill();
      for (let i = 0; i < 6; i++) blob(g, ts * (0.3 + (i * 23 % 40) / 100), ts * (0.1 + (i * 31 % 60) / 100), ts * 0.03, 'rgba(60,25,10,.45)');
      blob(g, ts * 0.38, ts * 0.05, ts * 0.06, 'rgba(255,220,170,.25)');
    },
    block(g, ts) { // feixe de capim seco
      shadow(g, ts, 0.42, 0.88);
      const grd = g.createLinearGradient(0, 0, 0, ts);
      grd.addColorStop(0, '#f2d47a'); grd.addColorStop(1, '#c79a3a');
      g.fillStyle = grd; rrect(g, ts * 0.1, ts * 0.05, ts * 0.8, ts * 0.8, ts * 0.18); g.fill();
      g.strokeStyle = 'rgba(150,110,40,.55)'; g.lineWidth = Math.max(1, ts * 0.025);
      for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(ts * (0.1 + i * 0.1), ts * 0.08); g.lineTo(ts * (0.1 + i * 0.1) + ts * 0.03, ts * 0.82); g.stroke(); }
      g.fillStyle = '#8a5a26'; g.fillRect(ts * 0.1, ts * 0.38, ts * 0.8, ts * 0.08);
    },
  },
  estrada: {
    border(g, ts) { // barranco
      const grd = g.createLinearGradient(0, -ts * 0.25, 0, ts);
      grd.addColorStop(0, '#b0603a'); grd.addColorStop(1, '#6e3519');
      g.fillStyle = grd; g.fillRect(0, -ts * 0.15, ts, ts * 1.15);
      g.fillStyle = '#5f9a37'; rrect(g, -1, -ts * 0.25, ts + 2, ts * 0.22, ts * 0.08); g.fill();
      g.fillStyle = '#76b443'; for (let i = 0; i < 5; i++) blob(g, ts * (0.1 + i * 0.2), -ts * 0.16, ts * 0.07, '#76b443');
      g.strokeStyle = 'rgba(60,25,10,.4)'; g.lineWidth = Math.max(1, ts * 0.025);
      g.beginPath(); g.moveTo(ts * 0.2, ts * 0.1); g.quadraticCurveTo(ts * 0.3, ts * 0.4, ts * 0.15, ts * 0.7); g.moveTo(ts * 0.7, 0); g.quadraticCurveTo(ts * 0.6, ts * 0.35, ts * 0.78, ts * 0.65); g.stroke();
      blob(g, ts * 0.5, ts * 0.55, ts * 0.06, 'rgba(90,45,20,.5)');
    },
    pillar(g, ts, v) { tree(g, ts, v < 0.5 ? '#4f9e3a' : '#5aa63f', '#2f6f28', v < 0.35 ? '#ffd23a' : null); },
    block(g, ts) { // sacos de ração
      shadow(g, ts, 0.44, 0.88);
      const sack = (x, y, w, h, c) => {
        g.fillStyle = c; rrect(g, x, y, w, h, w * 0.3); g.fill();
        g.fillStyle = 'rgba(0,0,0,.12)'; rrect(g, x + w * 0.55, y + h * 0.1, w * 0.4, h * 0.85, w * 0.2); g.fill();
        g.strokeStyle = 'rgba(120,90,50,.6)'; g.lineWidth = Math.max(1, ts * 0.02); g.beginPath(); g.moveTo(x + w * 0.2, y + h * 0.18); g.lineTo(x + w * 0.8, y + h * 0.18); g.stroke();
      };
      sack(ts * 0.08, ts * 0.3, ts * 0.46, ts * 0.56, '#e6d3a3');
      sack(ts * 0.46, ts * 0.32, ts * 0.46, ts * 0.54, '#d9c38e');
      sack(ts * 0.26, -ts * 0.05, ts * 0.48, ts * 0.5, '#efdfb4');
      g.fillStyle = '#2f7d3a'; g.font = `bold ${ts * 0.14}px sans-serif`; g.textAlign = 'center'; g.fillText('MILHO', ts * 0.5, ts * 0.25);
    },
  },
  curral: {
    border(g, ts, vertical) {
      g.fillStyle = '#7a5a38'; g.fillRect(0, 0, ts, ts);
      shadow(g, ts, 0.5, 0.92);
      const plank = (y) => {
        g.fillStyle = '#7b4f2a'; g.fillRect(0, y, ts, ts * 0.2);
        g.fillStyle = '#9b6a3c'; g.fillRect(0, y, ts, ts * 0.07);
        g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, y + ts * 0.17, ts, ts * 0.03);
      };
      if (vertical) { g.fillStyle = '#7b4f2a'; g.fillRect(ts * 0.28, -ts * 0.25, ts * 0.44, ts * 1.25); g.fillStyle = '#9b6a3c'; g.fillRect(ts * 0.28, -ts * 0.25, ts * 0.1, ts * 1.25); }
      else { plank(-ts * 0.18); plank(ts * 0.15); plank(ts * 0.48); }
      fencePost(g, ts, '#5e3b1d');
    },
    pillar(g, ts, v) { // cocho com ração
      shadow(g, ts, 0.46, 0.9);
      g.fillStyle = '#6a4322'; rrect(g, ts * 0.04, ts * 0.12, ts * 0.92, ts * 0.72, ts * 0.12); g.fill();
      g.fillStyle = '#8c5d33'; rrect(g, ts * 0.04, ts * 0.06, ts * 0.92, ts * 0.32, ts * 0.12); g.fill();
      g.fillStyle = v < 0.5 ? '#7fae3f' : '#c9a54a'; rrect(g, ts * 0.12, ts * 0.1, ts * 0.76, ts * 0.2, ts * 0.08); g.fill();
      for (let i = 0; i < 5; i++) blob(g, ts * (0.2 + i * 0.15), ts * 0.15, ts * 0.04, 'rgba(255,255,255,.25)');
      g.fillStyle = '#4a2d14'; g.fillRect(ts * 0.1, ts * 0.8, ts * 0.1, ts * 0.1); g.fillRect(ts * 0.8, ts * 0.8, ts * 0.1, ts * 0.1);
    },
    block(g, ts) { // caixote de madeira
      shadow(g, ts, 0.44, 0.9);
      g.fillStyle = '#a06b38'; rrect(g, ts * 0.1, ts * 0.0, ts * 0.8, ts * 0.85, ts * 0.06); g.fill();
      g.fillStyle = '#c08648'; g.fillRect(ts * 0.1, ts * 0.0, ts * 0.8, ts * 0.12);
      g.strokeStyle = '#6e4521'; g.lineWidth = ts * 0.07;
      g.strokeRect(ts * 0.14, ts * 0.04, ts * 0.72, ts * 0.77);
      g.beginPath(); g.moveTo(ts * 0.16, ts * 0.06); g.lineTo(ts * 0.84, ts * 0.79); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(ts * 0.18, ts * 0.1, ts * 0.05, ts * 0.65);
    },
  },
  pantanal: {
    border(g, ts) { // mata fechada
      g.fillStyle = '#285c2e'; g.fillRect(0, -ts * 0.1, ts, ts * 1.1);
      const parts = [[0.2, 0.1, 0.3], [0.65, 0.0, 0.32], [0.45, 0.45, 0.3], [0.1, 0.65, 0.25], [0.85, 0.6, 0.28]];
      for (const [x, y, r] of parts) blob(g, ts * x, ts * y, ts * r, '#1f4d26');
      for (const [x, y, r] of parts) blob(g, ts * x - ts * 0.04, ts * y - ts * 0.05, ts * r * 0.8, '#2f7a35');
      g.strokeStyle = '#6b8f2a'; g.lineWidth = Math.max(1, ts * 0.035);
      g.beginPath(); g.moveTo(ts * 0.3, -ts * 0.2); g.bezierCurveTo(ts * 0.1, ts * 0.3, ts * 0.6, ts * 0.5, ts * 0.4, ts * 0.95); g.stroke();
    },
    pillar(g, ts, v) {
      tree(g, ts, '#2f8a3a', '#1d5a25');
      g.strokeStyle = '#7a9a32'; g.lineWidth = Math.max(1, ts * 0.04);
      g.beginPath(); g.moveTo(ts * 0.25, ts * 0.3); g.bezierCurveTo(ts * 0.2, ts * 0.6, ts * 0.35, ts * 0.7, ts * 0.28, ts * 0.85); g.stroke();
      g.beginPath(); g.moveTo(ts * 0.72, ts * 0.35); g.bezierCurveTo(ts * 0.8, ts * 0.55, ts * 0.66, ts * 0.7, ts * 0.75, ts * 0.82); g.stroke();
    },
    block(g, ts) { // taboa (vegetação de brejo)
      shadow(g, ts, 0.42, 0.88);
      for (let i = 0; i < 9; i++) {
        const bx = ts * (0.15 + i * 0.085);
        g.strokeStyle = i % 2 ? '#3f8a35' : '#58a845'; g.lineWidth = ts * 0.07; g.lineCap = 'round';
        g.beginPath(); g.moveTo(bx, ts * 0.86); g.quadraticCurveTo(bx + (i % 3 - 1) * ts * 0.06, ts * 0.4, bx + (i % 2 ? 0.05 : -0.05) * ts, -ts * 0.1 + (i % 3) * ts * 0.08); g.stroke();
      }
      for (const [x, y] of [[0.3, 0.05], [0.55, -0.05], [0.72, 0.12]]) { g.fillStyle = '#6b3f1f'; rrect(g, ts * x - ts * 0.04, ts * y, ts * 0.08, ts * 0.22, ts * 0.04); g.fill(); }
      ellipse(g, ts / 2, ts * 0.75, ts * 0.36, ts * 0.14, '#3a7d31');
    },
  },
  arena: {
    border(g, ts, vertical) { // muro de pedra da arena mitológica
      const grd = g.createLinearGradient(0, -ts * 0.25, 0, ts);
      grd.addColorStop(0, '#d9cfb8'); grd.addColorStop(1, '#8c8270');
      g.fillStyle = grd; g.fillRect(0, -ts * 0.22, ts, ts * 1.22);
      g.strokeStyle = 'rgba(70,60,45,.45)'; g.lineWidth = Math.max(1, ts * 0.03);
      for (let i = 0; i < 4; i++) { const y = -ts * 0.22 + i * ts * 0.3; g.beginPath(); g.moveTo(0, y); g.lineTo(ts, y); g.stroke(); const off = (i % 2) * ts * 0.5; g.beginPath(); g.moveTo(off + ts * 0.25, y); g.lineTo(off + ts * 0.25, y + ts * 0.3); g.stroke(); }
      g.fillStyle = '#c9a43a'; g.fillRect(0, -ts * 0.25, ts, ts * 0.06);
    },
    pillar(g, ts) { // coluna de mármore
      shadow(g, ts, 0.36, 0.9);
      g.fillStyle = '#bdb3a0'; rrect(g, ts * 0.12, ts * 0.72, ts * 0.76, ts * 0.16, ts * 0.04); g.fill();
      const grd = g.createLinearGradient(ts * 0.2, 0, ts * 0.8, 0);
      grd.addColorStop(0, '#9d9483'); grd.addColorStop(0.35, '#f4efe2'); grd.addColorStop(1, '#a59c8b');
      g.fillStyle = grd; g.fillRect(ts * 0.22, -ts * 0.15, ts * 0.56, ts * 0.9);
      g.strokeStyle = 'rgba(90,80,60,.3)'; g.lineWidth = Math.max(1, ts * 0.02);
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(ts * (0.22 + i * 0.112), -ts * 0.15); g.lineTo(ts * (0.22 + i * 0.112), ts * 0.75); g.stroke(); }
      g.fillStyle = '#c9a43a'; rrect(g, ts * 0.14, -ts * 0.24, ts * 0.72, ts * 0.13, ts * 0.04); g.fill();
    },
    block(g, ts) { // fardo redondo de feno
      shadow(g, ts, 0.44, 0.9);
      const grd = g.createLinearGradient(0, 0, ts, ts);
      grd.addColorStop(0, '#f3d57c'); grd.addColorStop(1, '#c4932f');
      g.fillStyle = grd; rrect(g, ts * 0.06, ts * 0.06, ts * 0.88, ts * 0.8, ts * 0.32); g.fill();
      g.strokeStyle = 'rgba(140,95,30,.55)'; g.lineWidth = Math.max(1, ts * 0.025);
      for (let r = 0.1; r < 0.34; r += 0.08) { g.beginPath(); g.ellipse(ts * 0.36, ts * 0.46, ts * r, ts * r * 1.05, 0, 0, Math.PI * 2); g.stroke(); }
      g.strokeStyle = '#8a5d22'; g.lineWidth = ts * 0.04; g.beginPath(); g.moveTo(ts * 0.68, ts * 0.08); g.lineTo(ts * 0.68, ts * 0.85); g.stroke();
    },
  },
};

/** Conjunto de peças da fase no tamanho de casa ts. */
export function makeTileset(theme, ts) {
  const P = PAINTERS[theme];
  return {
    borderH: piece(ts, (g, t) => P.border(g, t, false)),
    borderV: piece(ts, (g, t) => P.border(g, t, true)),
    pillarA: piece(ts, (g, t) => P.pillar(g, t, 0.2)),
    pillarB: piece(ts, (g, t) => P.pillar(g, t, 0.8)),
    block: piece(ts, (g, t) => P.block(g, t)),
  };
}

// ---------- porteira (saída) ----------
export function drawGate(g, x, y, ts, open, t) {
  g.save(); g.translate(x, y);
  ellipse(g, 0, ts * 0.32, ts * 0.46, ts * 0.12, 'rgba(0,0,0,.25)');
  if (open) {
    const glow = 0.5 + 0.5 * Math.sin(t * 5);
    const grd = g.createRadialGradient(0, 0, ts * 0.1, 0, 0, ts * 0.7);
    grd.addColorStop(0, `rgba(255,240,140,${0.55 + glow * 0.3})`); grd.addColorStop(1, 'rgba(255,240,140,0)');
    g.fillStyle = grd; g.fillRect(-ts, -ts, ts * 2, ts * 2);
  }
  g.fillStyle = '#5e3b1d';
  g.fillRect(-ts * 0.44, -ts * 0.45, ts * 0.12, ts * 0.8); g.fillRect(ts * 0.32, -ts * 0.45, ts * 0.12, ts * 0.8);
  const ang = open ? 0.9 : 0;
  g.save(); g.translate(-ts * 0.32, 0); g.scale(Math.cos(ang), 1);
  g.fillStyle = open ? '#e9c46a' : '#c98d4a';
  for (const yy of [-0.32, -0.1, 0.12]) g.fillRect(0, ts * yy, ts * 0.64, ts * 0.09);
  g.fillRect(0, -ts * 0.34, ts * 0.08, ts * 0.56); g.fillRect(ts * 0.56, -ts * 0.34, ts * 0.08, ts * 0.56);
  g.strokeStyle = open ? '#e9c46a' : '#c98d4a'; g.lineWidth = ts * 0.07; g.beginPath(); g.moveTo(ts * 0.04, ts * 0.18); g.lineTo(ts * 0.6, -ts * 0.3); g.stroke();
  g.restore();
  if (!open) { g.fillStyle = '#d4352e'; rrect(g, -ts * 0.14, ts * 0.0, ts * 0.28, ts * 0.22, ts * 0.05); g.fill(); g.fillStyle = '#fff'; g.font = `bold ${ts * 0.16}px sans-serif`; g.textAlign = 'center'; g.fillText('🔒', 0, ts * 0.18); }
  g.restore();
}

// ---------- ícones dos artefatos ----------
export function drawItemIcon(g, type, cx, cy, size, t = 0) {
  const info = ITEMS[type];
  const s = size;
  g.save(); g.translate(cx, cy);
  // medalhão
  const grd = g.createLinearGradient(0, -s / 2, 0, s / 2);
  grd.addColorStop(0, shade(info.color, 0.35)); grd.addColorStop(1, shade(info.color, -0.2));
  g.fillStyle = 'rgba(0,0,0,.25)'; rrect(g, -s * 0.46, -s * 0.4, s * 0.92, s * 0.92, s * 0.24); g.fill();
  g.fillStyle = grd; rrect(g, -s * 0.46, -s * 0.46, s * 0.92, s * 0.92, s * 0.24); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = s * 0.06; g.stroke();
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  const u = s / 10;
  switch (type) {
    case 'bomb': // placa + "+"
      ellipse(g, -u * 0.6, u * 1.2, u * 2.6, u * 1.4, '#fff');
      ellipse(g, -u * 0.6, u * 0.4, u * 1.8, u * 1.0, '#fff');
      ellipse(g, -u * 0.6, u * -0.3, u * 0.9, u * 0.7, '#fff');
      g.lineWidth = u * 0.9; g.beginPath(); g.moveTo(u * 2.6, -u * 2.6); g.lineTo(u * 2.6, -u * 0.2); g.moveTo(u * 1.4, -u * 1.4); g.lineTo(u * 3.8, -u * 1.4); g.stroke();
      break;
    case 'speed': // raio + linhas de velocidade
      g.beginPath(); g.moveTo(u * 1.2, -u * 4); g.lineTo(-u * 1.6, u * 0.6); g.lineTo(u * 0.2, u * 0.6); g.lineTo(-u * 0.8, u * 4); g.lineTo(u * 2.4, -u * 0.9); g.lineTo(u * 0.5, -u * 0.9); g.lineTo(u * 2, -u * 4); g.closePath(); g.fill();
      g.lineWidth = u * 0.6; for (const yy of [-1.8, 0.2, 2.2]) { g.beginPath(); g.moveTo(-u * 4.2, u * yy); g.lineTo(-u * 2.6, u * yy); g.stroke(); }
      break;
    case 'kick': // placa sendo chutada: monte + seta
      ellipse(g, -u * 0.8, u * 1.6, u * 2.4, u * 1.2, '#fff');
      ellipse(g, -u * 0.8, u * 0.7, u * 1.6, u * 0.9, '#fff');
      ellipse(g, -u * 0.8, u * 0.0, u * 0.8, u * 0.6, '#fff');
      g.lineWidth = u * 0.8; g.beginPath(); g.moveTo(u * 1.4, -u * 2.2); g.lineTo(u * 3.6, -u * 2.2); g.stroke();
      g.beginPath(); g.moveTo(u * 4.2, -u * 2.2); g.lineTo(u * 2.9, -u * 3.4); g.lineTo(u * 2.9, -u * 1.0); g.closePath(); g.fill();
      g.lineWidth = u * 0.5; for (const yy of [0.4, 1.8]) { g.beginPath(); g.moveTo(-u * 4.6, u * yy); g.lineTo(-u * 3.6, u * yy); g.stroke(); }
      break;
    case 'fire': // nuvem que se espalha (alcance)
      blob(g, -u * 1.3, u * 0.6, u * 1.7, '#fff'); blob(g, u * 1.3, u * 0.6, u * 1.7, '#fff'); blob(g, 0, -u * 0.6, u * 2, '#fff');
      g.lineWidth = u * 0.7;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(dx * u * 3.2, dy * u * 3.2 + u * 0.2); g.lineTo(dx * u * 4.4, dy * u * 4.4 + u * 0.2); g.stroke(); }
      break;
    case 'giant':
      ellipse(g, 0, u * 1.6, u * 3.8, u * 1.8, '#fff');
      ellipse(g, 0, u * 0.2, u * 2.8, u * 1.5, '#fff');
      ellipse(g, 0, -u * 1.0, u * 1.6, u * 1.1, '#fff');
      g.fillStyle = shade(info.color, -0.1); g.font = `900 ${u * 3}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('G', 0, u * 0.9);
      break;
    case 'shield':
      g.beginPath(); g.moveTo(0, -u * 3.6); g.lineTo(u * 3, -u * 2.4); g.quadraticCurveTo(u * 3, u * 2, 0, u * 3.8); g.quadraticCurveTo(-u * 3, u * 2, -u * 3, -u * 2.4); g.closePath(); g.fill();
      g.strokeStyle = shade(info.color, -0.1); g.lineWidth = u * 0.7; g.beginPath(); g.moveTo(-u * 1.4, 0); g.lineTo(-u * 0.2, u * 1.3); g.lineTo(u * 1.7, -u * 1.2); g.stroke();
      break;
    case 'detonator':
      g.fillRect(-u * 2.6, u * 0.2, u * 5.2, u * 3); g.fillRect(-u * 0.4, -u * 2.6, u * 0.8, u * 3);
      g.fillRect(-u * 2, -u * 3.2, u * 4, u * 0.9);
      g.fillStyle = shade(info.color, -0.1); g.beginPath(); g.arc(0, u * 1.7, u * 0.8, 0, Math.PI * 2); g.fill();
      break;
    case 'life':
      g.beginPath(); g.moveTo(0, u * 3.4);
      g.bezierCurveTo(-u * 5, -u * 0.4, -u * 2.4, -u * 4.2, 0, -u * 1.6);
      g.bezierCurveTo(u * 2.4, -u * 4.2, u * 5, -u * 0.4, 0, u * 3.4); g.fill();
      break;
  }
  if (t) { // brilho girando
    g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6);
    g.strokeStyle = 'rgba(255,255,220,.9)'; g.lineWidth = s * 0.05;
    rrect(g, -s * 0.5, -s * 0.5, s, s, s * 0.26); g.stroke();
  }
  g.restore();
}

/** Ícone como imagem (para os botões e o HUD). */
const iconCache = {};
export function itemIconURL(type, size = 64) {
  const k = type + size;
  if (iconCache[k]) return iconCache[k];
  const c = canvas(size, size);
  drawItemIcon(c.getContext('2d'), type, size / 2, size / 2, size * 0.92);
  return (iconCache[k] = c.toDataURL());
}
