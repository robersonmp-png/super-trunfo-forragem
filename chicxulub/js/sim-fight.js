// sim-fight.js: regras da Fase 3 (luta contra Chiriforinfola). Sem tela. h = altura do chão, cresce para cima.
import { LUTA as L } from './config.js';
import { rng } from './rng.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const G = L.golpes;
export const TEMPOS = { // duração, janela do acerto [início, fim], alcance
  soco1: { d: 0.27, a: [0.08, 0.17], alc: 96, dano: G.soco }, soco2: { d: 0.27, a: [0.08, 0.17], alc: 100, dano: G.soco },
  chute: { d: 0.4, a: [0.14, 0.26], alc: 112, dano: G.chute, forte: 1 }, aereo: { d: 0.34, a: [0.05, 0.3], alc: 108, dano: G.aereo },
  carregado: { d: 0.5, a: [0.1, 0.26], alc: 132, dano: G.carregado, forte: 2 },
};
export class Luta {
  constructor({ quem = 'daniel', seed = 5, tentativa = 0 } = {}) {
    const H = L.heroi[quem]; this.quem = quem; this.H = H; this.r = rng(seed); this.t = 0; this.estado = 'intro'; this.ev = []; this.alivio = 1 - Math.min(0.45, tentativa * L.alivio);
    this.p = { x: 430, h: 0, vx: 0, vh: 0, dir: 1, vida: H.vida, max: H.vida, en: L.energia0, st: 'livre', ts: 0, combo: 0, comboT: 0, inv: 0, pulos: 0, dash: 0, dashT: 0, segura: 0, seguraP: 0, chegou: 0 };
    this.b = { x: 960, h: 0, vx: 0, vh: 0, face: -1, vida: L.chefe.vida, max: L.chefe.vida, forma: 1, st: 'entrada', ts: 0, pensa: 1.2, inv: 0, hits: 0, hitsT: 0, curas: L.chefe.curasMax, flash: 0, vis: 1, ult: '' };
    this.proj = []; this.zonas = []; this.raio = null; this.sup = null; this.congela = 0; this.hitCombo = 0; this.hitT = 0; this.maxCombo = 0; this.pontos = 0;
  }
  comecar() { this.estado = 'jogo'; this.b.st = 'pensa'; this.b.ts = 0; }
  emit(e, o = {}) { this.ev.push({ e, ...o }); }
  // ---------- comandos do jogador ----------
  pular() { const p = this.p; if (this.estado !== 'jogo' || !['livre', 'ataque'].includes(p.st) || p.bloq) return; if (p.h <= 0) { p.vh = L.pulo; p.h = 0.1; p.pulos = 1; p.st = 'livre'; this.emit('pulo'); } else if (p.pulos < 2) { p.vh = L.pulo2; p.pulos = 2; p.giro = 0.4; p.st = 'livre'; this.emit('pulo2'); } }
  esquivar(dir) { const p = this.p; if (this.estado !== 'jogo' || p.dashT > 0 || !['livre', 'ataque'].includes(p.st)) return false; p.st = 'dash'; p.ts = 0; p.dash = dir || -p.dir; p.dashT = 0.62; p.inv = Math.max(p.inv, 0.34); this.emit('dash'); return true; }
  atacar() {
    const p = this.p; if (this.estado !== 'jogo' || p.bloq) return;
    if (p.st === 'ataque') { p.fila = true; return; }
    if (p.st !== 'livre') return;
    this.golpe(p.h > 14 ? 'aereo' : ['soco1', 'soco2', 'chute'][p.comboT > 0 ? p.combo % 3 : (p.combo = 0)]);
  }
  golpe(nome) { const p = this.p, d = this.b.x - p.x; p.st = 'ataque'; p.golpe = nome; p.ts = 0; p.acertou = false; p.fila = false; p.dir = d >= 0 ? 1 : -1; const g = Math.abs(d); if (g < 230 && g > 96) p.avanco = p.dir * Math.min(420, (g - 84) * 6); else p.avanco = 0; this.emit('golpe', { nome }); }
  soltarAtaque() { const p = this.p; const ok = p.segura >= L.carga; p.segura = 0; if (this.estado === 'jogo' && ok && p.st === 'carga') this.golpe('carregado'); else if (p.st === 'carga') p.st = 'livre'; }
  soltarPoder() {
    const p = this.p; if (this.estado !== 'jogo') return; const forte = p.seguraP >= L.carga && p.en >= L.custo.especial; const era = p.seguraP; p.seguraP = 0; if (p.st === 'cargaP') p.st = 'livre'; if (p.st !== 'livre' || p.bloq || era === 0) return;
    p.dir = this.b.x >= p.x ? 1 : -1;
    if (forte) { p.en -= L.custo.especial; p.st = 'lanca'; p.ts = 0; p.tLanca = 0.42; this.tiro('especial'); return; }
    if (p.en < L.custo.rajada) { this.emit('semEnergia'); return; }
    p.en -= L.custo.rajada; p.st = 'lanca'; p.ts = 0; p.tLanca = 0.24; this.tiro('rajada'); if (this.quem === 'aline') p.segundo = 0.1;
  }
  tiro(tipo) {
    const p = this.p, al = this.quem === 'aline'; const forte = tipo === 'especial', dano = forte ? G.especial : G.rajada;
    this.proj.push({ de: 'p', tipo, quem: this.quem, x: p.x + p.dir * 48, h: p.h + 66, vx: p.dir * (forte ? 560 : 720), vh: 0, r: forte ? 34 : al ? 11 : 15, dano: al ? dano / (forte ? 3 : 2) : dano, cortes: forte && al ? 3 : 1, t: 0 }); this.emit(forte ? 'especial' : 'rajada');
  }
  supremo() { const p = this.p; if (this.estado !== 'jogo' || p.en < 100 || !['livre', 'ataque', 'carga', 'cargaP'].includes(p.st)) { if (p.en < 100) this.emit('semEnergia'); return false; } p.en = 0; p.st = 'supremo'; p.ts = 0; p.inv = 9; p.dir = this.b.x >= p.x ? 1 : -1; p.vh = 0; this.sup = { t: 0, tiques: 0 }; this.raio = null; this.emit('supremo'); return true; }

  // ---------- dano ----------
  ferirChefe(d, x, h, forte = 0) {
    const b = this.b; if (b.inv > 0 || this.estado !== 'jogo' || b.st === 'transforma') return false;
    d *= this.H.forca; b.vida = Math.max(0, b.vida - d); b.flash = 0.12; this.hitCombo++; this.hitT = 1.4; this.maxCombo = Math.max(this.maxCombo, this.hitCombo); this.pontos += Math.round(d * 10); b.hits++; b.hitsT = 1.1;
    this.congela = forte ? 0.09 : 0.045; this.emit('acerto', { d: Math.round(d), x, h, forte });
    if (b.st === 'cura') { b.danoCura = (b.danoCura || 0) + d; if (b.danoCura > 26 || forte === 2) { b.st = 'tonto'; b.ts = 0; this.emit('interrompe', { x: b.x }); } }
    else if (['pensa', 'anda', 'descansa'].includes(b.st)) { b.vx += (b.x > this.p.x ? 1 : -1) * (forte ? 210 : 40); }
    if (b.vida <= 0) { this.estado = 'vitoria'; this.proj = []; this.zonas = []; this.raio = null; this.sup = null; b.st = 'derrota'; b.ts = 0; this.p.st = 'livre'; this.pontos += Math.round(this.p.vida) * 50; this.emit('vitoria'); return true; }
    const f = b.vida / b.max <= L.chefe.formas[1] ? 3 : b.vida / b.max <= L.chefe.formas[0] ? 2 : 1;
    if (f > b.forma && !this.sup) this.transformar(f);
    return true;
  }
  transformar(f) { const b = this.b; b.forma = f; b.st = 'transforma'; b.ts = 0; b.inv = 2; b.h = 0; b.vh = 0; b.vis = 1; this.raio = null; this.zonas = []; this.proj = this.proj.filter(q => q.de === 'p'); if (Math.abs(this.p.x - b.x) < 260) { this.p.empurra = (this.p.x < b.x ? -1 : 1) * 520; } this.emit('transforma', { f }); }
  ferirHeroi(d, x, forca = 1) {
    const p = this.p; if (p.inv > 0 || this.estado !== 'jogo') return false;
    d *= L.chefe.dano[this.b.forma - 1] * this.alivio;
    if (p.bloq) { d *= L.defesa; p.vida = Math.max(1, p.vida - d); p.en = Math.min(100, p.en + L.energiaDefesa); p.inv = 0.25; p.empurra = (p.x < x ? -1 : 1) * 130; this.emit('defendeu', { x: p.x, h: p.h + 60 }); return true; }
    p.vida = Math.max(0, p.vida - d); p.inv = 1; p.st = 'dor'; p.ts = 0; p.segura = p.seguraP = 0; p.empurra = (p.x < x ? -1 : 1) * 250 * forca; p.en = Math.min(100, p.en + 5); this.hitCombo = 0; this.congela = 0.06; this.emit('dano', { d: Math.round(d), x: p.x, h: p.h + 60 });
    if (p.vida <= 0) { this.estado = 'derrota'; p.st = 'caido'; p.ts = 0; this.emit('derrota'); }
    return true;
  }
  // ---------- passo ----------
  update(dt, inp = {}) {
    this.t += dt; if (this.congela > 0) { this.congela -= dt; return; }
    const p = this.p, b = this.b;
    if (this.hitT > 0 && (this.hitT -= dt) <= 0) this.hitCombo = 0;
    p.ts += dt; b.ts += dt; b.flash = Math.max(0, b.flash - dt);
    if (this.estado !== 'jogo') { this.fisica(dt); return; }
    if (this.sup) { this.passoSupremo(dt); return; }
    this.passoHeroi(dt, inp); this.passoChefe(dt); this.fisica(dt); this.passoTiros(dt); this.passoPerigos(dt);
  }
  passoHeroi(dt, inp) {
    const p = this.p, ax = inp.ax || 0;
    p.inv = Math.max(0, p.inv - dt); p.dashT = Math.max(0, p.dashT - dt); p.comboT = Math.max(0, p.comboT - dt); p.giro = Math.max(0, (p.giro || 0) - dt); p.en = Math.min(100, p.en + L.energiaSeg * dt);
    p.bloq = !!inp.def && p.h <= 0 && ['livre', 'carga', 'cargaP'].includes(p.st);
    if (p.bloq) { p.st = 'livre'; p.segura = p.seguraP = 0; }
    let vx = 0;
    if (p.st === 'livre') {
      if (!p.bloq) { vx = Math.abs(ax) > 0.22 ? Math.sign(ax) * this.H.vel * (Math.abs(ax) > 0.6 ? 1 : 0.6) : 0; if (vx) p.dir = Math.sign(vx); else p.dir = this.b.x >= p.x ? 1 : -1; } else p.dir = this.b.x >= p.x ? 1 : -1;
      if (inp.atk && !p.bloq) { p.segura += dt; if (p.segura > 0.2 && p.h <= 0) { p.st = 'carga'; p.ts = 0; this.emit('carrega'); } } else if (!inp.atk) p.segura = 0;
      if (inp.pod && !p.bloq) { p.seguraP += dt; if (p.seguraP > 0.2 && p.en >= L.custo.especial && p.h <= 0) { p.st = 'cargaP'; p.ts = 0; this.emit('carrega'); } }
    } else if (p.st === 'carga') { p.segura += dt; vx = Math.abs(ax) > 0.3 ? Math.sign(ax) * 70 : 0; if (!inp.atk) this.soltarAtaque(); }
    else if (p.st === 'cargaP') { p.seguraP += dt; if (!inp.pod) this.soltarPoder(); }
    else if (p.st === 'ataque') {
      const g = TEMPOS[p.golpe], r = this.H.ritmo, tt = p.ts * r; vx = p.golpe === 'aereo' ? (Math.abs(ax) > 0.22 ? Math.sign(ax) * this.H.vel * 0.8 : 0) : (tt < g.a[1] ? p.avanco || 0 : 0);
      if (inp.atk) p.segura += dt;
      if (!p.acertou && tt >= g.a[0] && tt <= g.a[1]) { const d = (this.b.x - p.x) * p.dir, dh = p.h - this.b.h;
        if (d > -50 && d < g.alc + 62 && dh < 150 && dh > -130) { if (this.ferirChefe(g.dano, this.b.x - p.dir * 62, p.h + (p.golpe === 'chute' ? 72 : 82), g.forte || 0)) { p.acertou = true; p.en = Math.min(100, p.en + L.energiaGolpe + (g.forte ? 3 : 0)); } }
        for (const q of this.proj) if (q.tipo === 'esfera' && q.de === 'b' && Math.abs(q.x - p.x) < g.alc + q.r) this.rebater(q); }
      if (tt >= g.d) { p.st = 'livre'; p.ts = 0; if (p.golpe.startsWith('soco') || p.golpe === 'chute') { p.combo++; p.comboT = 0.42; if (p.golpe === 'chute') p.combo = 0; } if (p.fila) this.atacar(); }
    } else if (p.st === 'dash') { vx = p.dash * 690; if (p.ts > 0.24) { p.st = 'livre'; p.ts = 0; } }
    else if (p.st === 'lanca') { if (p.segundo > 0 && (p.segundo -= dt) <= 0) this.tiro('rajada'); if (p.ts > p.tLanca) { p.st = 'livre'; p.ts = 0; } }
    else if (p.st === 'dor') { if (p.ts > 0.32) { p.st = 'livre'; p.ts = 0; } }
    p.vx = vx + (p.empurra || 0); if (p.empurra) { p.empurra *= Math.exp(-dt * 7); if (Math.abs(p.empurra) < 8) p.empurra = 0; }
  }
  fisica(dt) {
    const p = this.p, b = this.b;
    if (this.estado === 'jogo') { p.x += p.vx * dt; if (p.st !== 'dash' && p.h < 90 && b.h < 40 && b.vis > 0.5) { const d = p.x - b.x; if (Math.abs(d) < 78) p.x += Math.sign(d || -1) * Math.min(78 - Math.abs(d), 300 * dt); } p.x = clamp(p.x, 50, L.arena - 50); }
    if (p.h > 0 || p.vh > 0) { p.vh -= L.gravidade * dt; p.h += p.vh * dt; if (p.h <= 0) { p.h = 0; p.vh = 0; p.pulos = 0; if (p.st === 'ataque' && p.golpe === 'aereo') p.st = 'livre'; this.emit('chao', { x: p.x }); } }
    b.x = clamp(b.x + b.vx * dt, 110, L.arena - 110); b.vx *= Math.exp(-dt * 6);
  }
  passoSupremo(dt) {
    const s = this.sup, p = this.p; s.t += dt;
    if (s.t < 0.95) { p.h = Math.max(0, p.h - 200 * dt); return; }
    const n = 12, k = Math.floor((s.t - 0.95) / 0.12);
    while (s.tiques <= k && s.tiques < n && this.sup) { s.tiques++; this.b.inv = 0; this.ferirChefe(G.supremo / n, this.b.x + (this.r() - 0.5) * 90, 40 + this.r() * 90, 0); this.congela = 0; if (this.estado !== 'jogo') { p.inv = 0; return; } }
    if (s.t > 0.95 + n * 0.12 + 0.35) { this.sup = null; p.st = 'livre'; p.inv = 1; const b = this.b; b.vx = Math.sign(b.x - p.x) * 420; const f = b.vida / b.max <= L.chefe.formas[1] ? 3 : b.vida / b.max <= L.chefe.formas[0] ? 2 : 1; if (f > b.forma) this.transformar(f); else { b.st = 'tonto'; b.ts = 0; b.vis = 1; b.h = 0; b.vh = 0; } this.emit('fimSupremo'); }
  }
  // ---------- inteligência do chefe ----------
  escolher() {
    const b = this.b, p = this.p, d = Math.abs(p.x - b.x), f = b.forma, op = [];
    const põe = (n, w) => { if (n !== b.ult) op.push([n, w]); };
    if (d < 230) põe('garra', 4); else põe('anda', 1.6);
    põe('bolas', d > 200 ? 3 : 1.3); põe('explosoes', f === 1 ? 1.5 : 2.4); põe('teleporte', d > 300 ? 2.6 : 1.4);
    if (f >= 2) { põe('salto', 2.2); põe('raio', d > 180 ? 2.6 : 1.2); }
    if (f >= 3) põe('esfera', 2.6);
    if (f >= 2 && b.curas > 0 && b.vida / b.max < (f === 2 ? 0.55 : 0.24)) põe('cura', 6);
    let s = op.reduce((a, o) => a + o[1], 0) * this.r(); for (const o of op) if ((s -= o[1]) <= 0) return o[0]; return op[0][0];
  }
  ir(st) { const b = this.b; b.st = st; b.ts = 0; b.fez = 0; b.ult = st === 'pensa' || st === 'descansa' ? b.ult : st; }
  passoChefe(dt) {
    const b = this.b, p = this.p, f = b.forma, esp = [1, 0.88, 0.76][f - 1];
    b.inv = Math.max(0, b.inv - dt); if (b.hitsT > 0 && (b.hitsT -= dt) <= 0) b.hits = 0;
    const olha = () => { b.face = p.x >= b.x ? 1 : -1; };
    if (b.hits >= 9 && ['pensa', 'anda', 'descansa'].includes(b.st)) { b.hits = 0; this.ir('teleporte'); this.emit('some', { x: b.x }); b.avisou = true; }
    switch (b.st) {
      case 'pensa': olha(); b.pensa -= dt; if (Math.abs(p.x - b.x) > 330) b.vx = Math.sign(p.x - b.x) * L.chefe.vel * 0.8; if (b.pensa <= 0) { const a = this.escolher(); if (a === 'anda') { this.ir('anda'); b.ult = ''; } else { this.ir(a); this.emit('prepara', { a, x: b.x }); } } break;
      case 'anda': olha(); b.vx = Math.sign(p.x - b.x) * L.chefe.vel * (1 + f * 0.25); if (b.ts > 1.6 || Math.abs(p.x - b.x) < 175) { b.pensa = 0.12; b.st = 'pensa'; } break;
      case 'descansa': if (b.ts > 0.35) { b.pensa = L.chefe.pensa[f - 1] * (0.75 + this.r() * 0.5); b.st = 'pensa'; } break;
      case 'tonto': if (b.ts > 1.5) this.ir('descansa'); break;
      case 'transforma': if (b.ts > 2) { b.pensa = 0.5; this.ir('pensa'); } break;
      case 'garra': { const w = 0.55 * esp; if (b.ts < w) olha(); else if (!b.fez) { b.fez = 1; b.vx = b.face * 560; this.emit('garra', { x: b.x }); } if (b.fez === 1 && b.ts > w + 0.05 && b.ts < w + 0.24 && Math.abs(p.x - b.x) < 150 && (p.x - b.x) * b.face > -60 && p.h < 95) { if (this.ferirHeroi(L.danoChefe.garra, b.x)) b.fez = 2; } if (b.ts > w + 0.5) this.ir('descansa'); break; }
      case 'bolas': { olha(); const w = 0.6 * esp, n = f + 2, gap = 0.34; if (b.ts > w + b.fez * gap && b.fez < n) { const alto = f > 1 && b.fez % 2 === 1; this.proj.push({ de: 'b', tipo: 'bola', x: b.x + b.face * 92, h: 84, vx: b.face * (300 + f * 30), alvoH: alto ? 112 : 46, vh: 0, r: 17, dano: L.danoChefe.bola, t: 0 }); b.fez++; this.emit('bola', { x: b.x + b.face * 92 }); } if (b.ts > w + n * gap + 0.25) this.ir('descansa'); break; }
      case 'explosoes': { olha(); const n = 2 + f, gap = 0.42 * esp; if (b.ts > 0.35 + b.fez * gap && b.fez < n) { const x = b.fez === 0 ? p.x : p.x + (this.r() - 0.5) * 240; this.zonas.push({ x: clamp(x, 60, L.arena - 60), t: 0, av: 1.0 * esp + 0.08, r: 58 }); b.fez++; this.emit('zona', { x }); } if (b.ts > 0.35 + n * gap + 0.6) this.ir('descansa'); break; }
      case 'teleporte': { if (!b.avisou) { b.avisou = true; this.emit('some', { x: b.x }); } b.inv = Math.max(b.inv, 0.05); if (b.ts < 0.3) b.vis = 1 - b.ts / 0.3; else if (!b.fez) { b.fez = 1; b.vis = 0; const lado = p.x < 330 ? 1 : p.x > L.arena - 330 ? -1 : (b.x > p.x ? -1 : 1); b.x = clamp(p.x + lado * 215, 110, L.arena - 110); b.vx = 0; olha(); this.emit('aparece', { x: b.x }); } else { b.vis = Math.min(1, (b.ts - 0.3) / 0.25); } if (b.ts > 0.62) { b.vis = 1; b.avisou = false; if (this.r() < 0.35 + f * 0.12) { this.ir('garra'); this.emit('prepara', { a: 'garra', x: b.x }); } else this.ir('descansa'); } break; }
      case 'salto': { const w = 0.55 * esp; if (b.ts < w) olha(); else if (!b.fez) { b.fez = 1; b.vh = 860; b.h = 1; b.alvo = clamp(p.x, 130, L.arena - 130); this.emit('salta', { x: b.x }); } if (b.fez === 1) { b.vh -= 1750 * dt; b.h += b.vh * dt; b.vx = 0; b.x += (b.alvo - b.x) * Math.min(1, dt * 3.4); if (b.h <= 0) { b.h = 0; b.fez = 2; b.tq = b.ts; this.emit('pousa', { x: b.x }); if (Math.abs(p.x - b.x) < 135 && p.h < 60) this.ferirHeroi(L.danoChefe.salto, b.x, 1.3); for (const s of [-1, 1]) this.proj.push({ de: 'b', tipo: 'onda', x: b.x + s * 90, h: 16, vx: s * 400, vh: 0, r: 22, dano: L.danoChefe.salto * 0.6, t: 0, vidaT: 0.75 }); } } if (b.fez === 2 && b.ts > b.tq + 0.75) this.ir('descansa'); break; }
      case 'raio': { const w = 1.1 * esp; if (b.ts < w - 0.25) olha(); if (b.ts >= w && !b.fez) { b.fez = 1; this.raio = { x: b.x + b.face * 92, dir: b.face, h: 58, r: 34, t: 0, dur: 0.85, bateu: false }; this.emit('raio', { x: b.x }); } if (b.ts > w + 1.15) { this.raio = null; this.ir('descansa'); } break; }
      case 'esfera': { olha(); const w = 1.2 * esp; if (b.ts >= w && !b.fez) { b.fez = 1; this.proj.push({ de: 'b', tipo: 'esfera', x: b.x + b.face * 60, h: 230, vx: b.face * 190, vh: -110, alvoH: 74, r: 46, dano: L.danoChefe.esfera, t: 0 }); this.emit('esfera', { x: b.x }); } if (b.ts > w + 0.9) this.ir('descansa'); break; }
      case 'cura': { if (!b.fez) { b.fez = 1; b.danoCura = 0; b.curas--; this.emit('cura', { x: b.x }); } b.vida = Math.min(b.max * (f === 2 ? 0.65 : 0.33), b.vida + L.chefe.cura / 3 * dt); if (b.ts > 3) this.ir('descansa'); break; }
    }
  }
  rebater(q) { q.de = 'p'; q.vx = Math.sign(this.b.x - q.x || 1) * 640; q.vh = 0; q.alvoH = 70; q.dano = 42; q.cortes = 1; q.quem = this.quem; this.congela = 0.1; this.emit('rebate', { x: q.x, h: q.h }); }
  passoTiros(dt) {
    const p = this.p, b = this.b;
    for (const q of this.proj) {
      q.t += dt; q.x += q.vx * dt; if (q.alvoH != null) q.h += (q.alvoH - q.h) * Math.min(1, dt * (q.tipo === 'esfera' ? 1.6 : 4)); if (q.x < -80 || q.x > L.arena + 80 || (q.vidaT && q.t > q.vidaT)) { q.fim = true; continue; }
      if (q.de === 'p') {
        if (q.pausa > 0) { q.pausa -= dt; continue; }
        if (b.vis > 0.5 && Math.abs(q.x - b.x) < 88 + q.r * 0.5 && q.h > b.h - 20 && q.h < b.h + 165) { if (this.ferirChefe(q.dano, q.x, q.h, q.tipo === 'rajada' ? 0 : 1)) { q.cortes--; if (q.cortes <= 0) q.fim = true; else q.pausa = 0.13; if (q.tipo === 'rajada') p.en = Math.min(100, p.en + 2); if (this.estado !== 'jogo') return; } else if (b.st === 'transforma') q.fim = true; }
        for (const z of this.proj) if (z.de === 'b' && !z.fim && z.tipo !== 'onda' && Math.hypot(z.x - q.x, z.h - q.h) < z.r + q.r) { if (z.tipo === 'esfera') { if (q.tipo === 'especial') this.rebater(z); else { z.r -= 6; if (z.r < 26) this.rebater(z); } } else z.fim = true; if (q.tipo === 'rajada') q.fim = true; this.emit('choque', { x: q.x, h: q.h }); }
      } else {
        const cy = clamp(q.h, p.h + 8, p.h + 112); if (Math.hypot(q.x - p.x, q.h - cy) < q.r * 0.82 + 16) { if (this.ferirHeroi(q.dano, q.x, q.tipo === 'esfera' ? 1.6 : 1)) { q.fim = true; this.emit('estoura', { x: q.x, h: q.h, r: q.r }); } }
      }
    }
    this.proj = this.proj.filter(q => !q.fim);
  }
  passoPerigos(dt) {
    const p = this.p;
    for (const z of this.zonas) { z.t += dt; if (z.t >= z.av && !z.foi) { z.foi = true; this.emit('erupcao', { x: z.x }); } if (z.foi && z.t < z.av + 0.28 && !z.bateu && Math.abs(p.x - z.x) < z.r && p.h < 190) { if (this.ferirHeroi(L.danoChefe.explosao, z.x)) z.bateu = true; } }
    this.zonas = this.zonas.filter(z => z.t < z.av + 0.5);
    const r = this.raio; if (r) { r.t += dt; if (r.t < r.dur && !r.bateu && (p.x - r.x) * r.dir > -20 && p.h < r.h + r.r - 8) { if (this.ferirHeroi(L.danoChefe.raio, r.x)) r.bateu = true; } if (r.t > r.dur) this.raio = null; }
  }
}
