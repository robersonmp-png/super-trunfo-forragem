// view-defense.js: Fase 2 na tela, com o campus da UFV.
import { Defesa } from './sim-defense.js';
import { DEFESA as D } from './config.js';
import { drawHero, POSES, mix, TAU, clamp } from './rig.js';
import { texto, barra, retrato, sombra, asteroide, luz, cobrir } from './hud.js';
const ESC = 1.2, PE = 508;
export class FaseDefesa {
  constructor(J) { this.J = J; this.s = new Defesa({ quem: J.quem, W: J.W, seed: 3 + (J.tent || 0) }); this.t = 0; this.mira = null; this.ang = -1.1; this.puxa = 0; this.pose = POSES.idle(0); this.rastro = 1; this.trem = 0; this.fimT = 0; this.cr = []; this.alegre = 0; }
  toque(p) { this.mira = p; } arrasta(p) { if (this.mira) this.mira = p; else this.paira(p); } paira(p) { this.olho = p; }
  solta(p) { if (this.mira && this.s.disparar(p.x, p.y)) this.mira = null; else if (this.mira) { this.prox = p; this.mira = null; } } cancela() { this.mira = null; }
  acao(a, v) { if ((a === 'sup' || a === 'pulo') && v) this.s.usarSuper(); }
  update(dt) {
    const { J, s } = this, fx = J.fx; this.t += dt; s.update(dt); if (this.prox && s.rec <= 0) { s.disparar(this.prox.x, this.prox.y); this.prox = null; }
    this.alegre = Math.max(0, this.alegre - dt); this.solt = Math.max(0, (this.solt || 0) - dt); this.rastro += (s.integ / 100 - this.rastro) * Math.min(1, dt * 2.5);
    for (const e of s.ev.splice(0)) switch (e.e) {
      case 'tiro': J.audio.tocar('tiro'); this.solt = 0.16; this.ang = e.ang; break; case 'supertiro': J.audio.tocar('especial'); this.solt = 0.22; this.ang = e.ang; fx.ring(s.px, s.py, 60, '255,220,120', 0.4, 8); break;
      case 'explosao': fx.boom(e.x, e.y, e.raio * (e.sp ? 1 : 0.8), e.sp ? '255,220,110' : '255,165,70'); J.audio.tocar('explosao', { k: e.sp ? 1.6 : 0.7 }); fx.kick(e.sp ? 14 : 3); if (e.sp) fx.light(0.5, '255,240,200'); break;
      case 'rachou': fx.rocks(e.x, e.y, 5, 200, 7); J.audio.tocar('racha'); break;
      case 'destruido': fx.rocks(e.x, e.y, 6 + e.r / 7 | 0, 200 + e.r * 3, 5 + e.r / 6); fx.text(e.x, e.y - e.r * 0.4, `+${e.pts}`, '#ffe27a', 20 + e.r / 5); this.alegre = 0.7; if (e.tp === 'X') { fx.boom(e.x, e.y, 170, '255,190,90'); fx.light(0.9); fx.kick(22); J.audio.tocar('impacto'); } else if (e.tp === 'G') { fx.boom(e.x, e.y, 76); fx.kick(8); } break;
      case 'impacto': fx.boom(e.x, e.y - 6, 34 + e.r, '255,110,50'); fx.dust(e.x, e.y, 6); fx.rocks(e.x, e.y - 8, 8, 260, 8); fx.kick(8 + e.r / 6); fx.light(0.35, '255,80,50'); fx.text(e.x, e.y - 60, `-${e.d}`, '#ff6b5e', 32); J.audio.tocar('impacto'); J.vibra(80); this.cr.push([e.x, e.r]); break;
      case 'pedraNoChao': fx.dust(e.x, e.y, 2); break; case 'onda': J.audio.tocar('onda'); this.aviso = [`Chuva ${e.n} de ${D.ondas.length}`, 1.8]; break; case 'gigante': J.audio.tocar('alerta'); this.aviso = ['O gigante Chicxulub!', 2.6]; fx.kick(8); break;
      case 'superpronta': J.audio.tocar('carrega'); break; case 'vitoria': J.audio.tocar('vitoria'); break; case 'derrota': J.audio.tocar('derrota'); break;
    }
    if (this.aviso && (this.aviso[1] -= dt) <= 0) this.aviso = null;
    for (const a of s.ast) if (Math.random() < dt * (a.tp === 'X' ? 20 : 6)) fx.ember(a.x + (Math.random() - 0.5) * a.r, a.y - a.r * 0.6, '255,150,60', 4 + a.r / 14, -a.vx * 0.3, -50, 0.7);
    for (const p of s.ped) { if (Math.random() < 0.7) fx.ember(p.x, p.y, p.sp ? '255,225,120' : '255,190,110', p.sp ? 9 : 4, 0, 0, 0.3); }
    if (s.estado !== 'jogo') { this.fimT += dt; if (s.estado === 'vitoria' && Math.random() < dt * 5) fx.boom(Math.random() * J.W, 60 + Math.random() * 180, 34, ['255,210,90', '120,220,255', '255,130,170'][Math.random() * 3 | 0]); if (this.fimT > (s.estado === 'vitoria' ? 3 : 1.6) && !this.ok) { this.ok = true; J.fim(s.estado === 'vitoria', s.pontos); } }
    const m = this.mira; this.puxa += ((this.mira ? 1 : 0) - this.puxa) * Math.min(1, dt * 16); if (m) { const q = s.mirar(m.x, m.y); this.ang = q.ang; this.alvo = q; } else this.alvo = null;
    let P; if (s.estado === 'vitoria') P = POSES.cheer(this.t); else if (s.estado === 'derrota') P = POSES.crouch(); else { const dir = Math.cos(this.ang) >= 0 ? 1 : -1, a = dir > 0 ? this.ang : -Math.PI - this.ang; this.dir = dir; P = POSES.aim(a, this.puxa); this.angL = a; }
    this.pose = mix(this.pose, P, Math.min(1, dt * 20));
  }
  draw(c) {
    const { J, s } = this, W = J.W, im = J.img.ufv, dano = 1 - s.integ / 100;
    cobrir(c, im, W, 540, 0.5, 0.85);
    // o céu avermelha conforme o planeta perde proteção
    const g = c.createLinearGradient(0, 0, 0, 470); const v = s.estado === 'vitoria' ? Math.max(0, 1 - this.fimT) : 1; g.addColorStop(0, `rgba(70,18,40,${(0.42 + dano * 0.4) * v})`); g.addColorStop(0.6, `rgba(190,70,40,${(0.16 + dano * 0.34) * v})`); g.addColorStop(1, `rgba(60,20,20,${dano * 0.4 * v})`); c.fillStyle = g; c.fillRect(0, 0, W, 540);
    { const v = c.createRadialGradient(s.px - 30, PE - 60, 20, s.px - 30, PE - 60, 210); v.addColorStop(0, 'rgba(26,10,22,.62)'); v.addColorStop(0.55, 'rgba(26,10,22,.34)'); v.addColorStop(1, 'rgba(26,10,22,0)'); c.fillStyle = v; c.fillRect(s.px - 260, PE - 280, 460, 320); }
    for (const [x, r] of this.cr) { c.beginPath(); c.ellipse(x, s.chao + 6, r * 1.1, r * 0.26, 0, 0, TAU); c.fillStyle = 'rgba(48,26,16,.75)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(20,10,8,.6)'; c.stroke(); }
    // companheiro torcendo ao lado
    const outro = J.quem === 'daniel' ? 'aline' : 'daniel', ax = s.px - 122; sombra(c, ax, PE - 4, 26); drawHero(c, { who: outro, outfit: 'guerreiro', head: J.img[outro], x: ax, y: PE - 5, scale: 0.95, dir: 1, pose: s.estado === 'derrota' ? POSES.crouch() : this.alegre > 0 || s.estado === 'vitoria' ? POSES.cheer(this.t) : POSES.look(this.t), t: this.t });
    for (const a of s.ast) { const an = Math.atan2(a.vy, a.vx); luz(c, a.x, a.y, a.r * 2, '255,120,50', 0.35); asteroide(c, J.img.asteroide, a.x, a.y, a.r, an); if (a.hit > 0) luz(c, a.x, a.y, a.r * 1.7, '255,255,255', a.hit * 6); if (a.max > 1 && a.vida < a.max) { const w = clamp(a.r * 1.5, 40, 130); barra(c, a.x - w / 2, a.y + a.r + 6, w, 6, a.vida / a.max, a.vida / a.max, ['#ffb14a', '#e4502e']); } }
    if (this.alvo && s.estado === 'jogo') { // trajetória prevista
      const an = this.alvo.ang; c.fillStyle = '#fff'; for (let i = 1; i < 22; i++) { const t = i * 0.042 + (this.t * 0.6 % 0.042), x = s.px + Math.cos(an) * D.vPedra * t, y = s.py + Math.sin(an) * D.vPedra * t + D.gravidade * t * t / 2; if (Math.hypot(x - s.px, y - s.py) > Math.hypot(this.alvo.x - s.px, this.alvo.y - s.py)) break; c.globalAlpha = 0.95 - i * 0.03; c.beginPath(); c.arc(x, y, 5 - i * 0.12, 0, TAU); c.fill(); c.lineWidth = 1.3; c.strokeStyle = 'rgba(40,12,12,.7)'; c.stroke(); } c.globalAlpha = 1;
      const q = this.alvo, r = (q.alvo ? q.alvo.r : 16) + 10 + Math.sin(this.t * 12) * 2, x = q.alvo ? q.alvo.x : q.x, y = q.alvo ? q.alvo.y : q.y; c.lineWidth = 3.5; c.strokeStyle = q.alvo ? '#ffe14a' : 'rgba(255,255,255,.8)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x, y, r, i * TAU / 4 + this.t * 2, i * TAU / 4 + this.t * 2 + 0.9); c.stroke(); }
    }
    for (const p of s.ped) { if (p.sp) luz(c, p.x, p.y, 46, '255,215,110'); c.save(); c.translate(p.x, p.y); c.rotate(p.t * 16); c.beginPath(); c.ellipse(0, 0, p.sp ? 14 : 8, p.sp ? 12 : 6.6, 0, 0, TAU); c.fillStyle = p.sp ? '#ffd76a' : '#8d8a88'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2b1710'; c.stroke(); c.restore(); }
    sombra(c, s.px, PE, 36); if (s.superPronta) luz(c, s.px, s.py + 20, 130, '255,215,110', 0.7);
    drawHero(c, { who: J.quem, outfit: 'guerreiro', head: J.img[J.quem], x: s.px - 16 * (this.dir || 1), y: PE, scale: ESC, dir: this.dir || 1, pose: this.pose, t: this.t, wind: 0.05, prop: s.estado === 'jogo' ? 'sling' : null, slingAng: this.angL, pull: this.puxa });
    J.fx.draw(c); this.hud(c, W);
  }
  hud(c, W) {
    const { J, s } = this, im = J.img.terra; retrato(c, J.img[J.quem], 42, 40, 27, '#e8a35c', { z: 1.05, flip: J.quem === 'daniel' }); texto(c, String(s.pontos), 80, 32, 25, '#ffe27a'); if (s.combo > 2) texto(c, `${s.combo} seguidos`, 80, 58, 17);
    const w = W * 0.34, x = W * 0.36; barra(c, x, 22, w, 17, s.integ / 100, this.rastro, s.integ > 35 ? ['#7fe07a', '#2f9e58'] : ['#ff9b5a', '#d5322c']); c.drawImage(im, x - 26, 9, 44, 44); texto(c, 'Proteção da Terra', x + w / 2 + 6, 31, 15, '#fff', { al: 'center' });
    const k = s.avanco; barra(c, x + 30, 50, w - 30, 6, k, k, ['#ffd25a', '#f0862c']);
    J.super(s.super, s.superPronta);
    if (this.aviso) { const k = Math.min(1, this.aviso[1] * 3); c.globalAlpha = k; texto(c, this.aviso[0], W / 2, 150, 50, '#ffe27a', { al: 'center' }); c.globalAlpha = 1; }
    if (s.t < 9 && s.estado === 'jogo') { c.globalAlpha = Math.min(1, 9 - s.t); texto(c, 'Toque no asteroide, ou arraste para mirar e solte', W / 2, 210, 27, '#fff', { al: 'center' }); c.globalAlpha = 1; }
    if (s.estado === 'vitoria') texto(c, 'A Terra está protegida!', W / 2, 170, 52 * Math.min(1, this.fimT * 3 + 0.2), '#ffe27a', { al: 'center' });
  }
}

