/* art.js: desenhos do jogo. Personagens, animais e obstáculos vêm da folha de
   arte do projeto (pasta img/); o pasto é gerado no canvas. Os desenhos em
   vetor ficam como reserva se uma imagem não carregar. */
(function () {
  const { W, H, PIVOT } = CR;
  const TAU = Math.PI * 2;

  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU); }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

  /* ---------------- sprites (folha de arte do projeto) ---------------- */
  const IMG = {};
  const SPR = ['cowboy', 'cowgirl', 'rope', 'grass', 'mound', 'wire', 'calf', 'cow', 'elite'];
  function load(done) {
    let left = SPR.length;
    const fin = () => { if (--left === 0) done(); };
    SPR.forEach(n => { const im = new Image(); im.onload = fin; im.onerror = fin; im.src = 'img/' + n + '.png'; IMG[n] = im; });
  }
  const ok = n => IMG[n] && IMG[n].complete && IMG[n].naturalWidth > 0;
  // largura de desenho (mundo) e proporções usadas também nas hitboxes (config.js)
  const SIZE = { calf: 78, cow: 118, elite: 134, wire: 100 };

  /* ---------------- pastagem ---------------- */
  // Paleta tirada do bloco de capim da folha de arte
  const GREENS = ['#899d37', '#7c9435', '#8da43a', '#a5b241', '#708232', '#6a8a2e', '#93ab3e', '#5f7d2a'];
  const DRY = ['#b9a548', '#c2ad55', '#a9a241'];

  function background(ctx, x0, x1, y0, y1) {
    const r = CR.Level.rng(42);
    const w = x1 - x0, h = y1 - y0, area = w * h;
    const pick = a => a[Math.floor(r() * a.length)];
    ctx.fillStyle = '#84a03a'; ctx.fillRect(x0, y0, w, h);
    // manchas grandes e suaves: variação natural de tom
    for (let i = 0; i < area / 2600; i++) {
      const x = x0 + r() * w, y = y0 + r() * h, rad = 40 + r() * 150;
      const dry = r() < 0.18;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const c = dry ? pick(DRY) : pick(GREENS);
      g.addColorStop(0, c + (dry ? '55' : '40')); g.addColorStop(1, c + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rad, rad * (0.55 + r() * 0.4), r() * 3, 0, TAU); ctx.fill();
    }
    // terra exposta aqui e ali
    for (let i = 0; i < area / 60000; i++) {
      const x = x0 + r() * w, y = y0 + r() * h, rad = 10 + r() * 22;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, 'rgba(138,104,60,.55)'); g.addColorStop(1, 'rgba(138,104,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rad * 1.4, rad * 0.8, r(), 0, TAU); ctx.fill();
    }
    // folhas de capim soltas (com perspectiva: menores no fundo)
    ctx.lineCap = 'round';
    for (let i = 0; i < area / 55; i++) {
      const x = x0 + r() * w, y = y0 + r() * h;
      const k = 0.75 + 0.45 * Math.max(0, Math.min(1, (y - y0) / h));
      const len = (4 + r() * 9) * k, lean = (r() - 0.5) * 0.9;
      const t = r();
      ctx.strokeStyle = t < 0.33 ? 'rgba(70,95,28,.55)' : t < 0.8 ? 'rgba(150,175,70,.5)' : 'rgba(200,190,100,.5)';
      ctx.lineWidth = 1 + r() * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * len * 0.3, y - len * 0.6, x + lean * len, y - len); ctx.stroke();
    }
    // touceiras: base escura e folhas em leque
    for (let i = 0; i < area / 5200; i++) tuft(ctx, x0 + r() * w, y0 + r() * h, 0.7 + r() * 0.8, r, 0);
    // florzinhas do campo
    for (let i = 0; i < area / 7000; i++) {
      const x = x0 + r() * w, y = y0 + r() * h;
      ctx.fillStyle = r() < 0.6 ? '#f4f0d8' : '#f2cf45';
      for (let p = 0; p < 4; p++) { ctx.beginPath(); ctx.ellipse(x + Math.cos(p * 1.57) * 1.6, y + Math.sin(p * 1.57) * 1.6, 1.4, 1.4, 0, 0, TAU); ctx.fill(); }
    }
    // terra batida onde o cowboy pisa
    const dg = ctx.createRadialGradient(PIVOT.x, 270, 4, PIVOT.x, 270, 70);
    dg.addColorStop(0, 'rgba(150,112,62,.75)'); dg.addColorStop(0.7, 'rgba(150,112,62,.35)'); dg.addColorStop(1, 'rgba(150,112,62,0)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(PIVOT.x, 272, 72, 26, 0, 0, TAU); ctx.fill();
    // luz do sol vindo do alto à esquerda, sombra no canto oposto
    const lg = ctx.createLinearGradient(x0, y0, x1, y1);
    lg.addColorStop(0, 'rgba(255,240,170,.20)'); lg.addColorStop(0.5, 'rgba(255,240,170,0)'); lg.addColorStop(1, 'rgba(20,45,10,.22)');
    ctx.fillStyle = lg; ctx.fillRect(x0, y0, w, h);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const vg = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.45, cx, cy, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(15,30,5,.32)');
    ctx.fillStyle = vg; ctx.fillRect(x0, y0, w, h);
  }

  function tuft(ctx, x, y, s, r, sway) {
    ctx.fillStyle = 'rgba(40,60,15,.28)';
    ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 9 * s, 3 * s, 0, 0, TAU); ctx.fill();
    const n = 7 + Math.floor(r() * 6);
    for (let j = 0; j < n; j++) {
      const a = -Math.PI / 2 + (j / (n - 1) - 0.5) * 1.6 + (r() - 0.5) * 0.2;
      const len = (10 + r() * 12) * s;
      const ex = x + Math.cos(a) * len + sway * len * 0.25, ey = y + Math.sin(a) * len;
      ctx.strokeStyle = j % 3 === 0 ? '#5d7f2a' : j % 3 === 1 ? '#8fb043' : '#a8bf55';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.3, y + Math.sin(a) * len * 0.7, ex, ey); ctx.stroke();
    }
  }

  // touceiras animadas pelo vento, desenhadas a cada quadro
  let wind = null;
  function grassWind(ctx, t, x0, x1, y0, y1) {
    if (!wind || wind.key !== [x0, x1, y0, y1].join()) {
      const r = CR.Level.rng(7), list = [];
      const n = Math.round((x1 - x0) * (y1 - y0) / 16000);
      for (let i = 0; i < n; i++) list.push({ x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0), s: 0.8 + r() * 0.7, seed: Math.floor(r() * 1e6), ph: r() * 6 });
      wind = { key: [x0, x1, y0, y1].join(), list };
    }
    for (const g of wind.list) {
      const sway = Math.sin(t * 1.6 + g.ph + g.x * 0.01) * 0.6 + Math.sin(t * 0.7 + g.y * 0.02) * 0.4;
      tuft(ctx, g.x, g.y, g.s, CR.Level.rng(g.seed), sway);
    }
  }

  /* ---------------- cowboy ---------------- */
  // Cowboy da folha de arte. A mão com o laço fica no ponto de giro.
  function cowboy(ctx, t, o) {
    const who = o.char === 'cowgirl' && ok('cowgirl') ? 'cowgirl' : 'cowboy';
    if (!ok(who)) return cowboyVec(ctx, t, o);
    const im = IMG[who], dh = 176, dw = dh * im.naturalWidth / im.naturalHeight;
    // posição da mão que segura o laço em cada desenho
    const hx = who === 'cowgirl' ? 0.17 : 0.2, hy = who === 'cowgirl' ? 0.6 : 0.62;
    const left = PIVOT.x - dw * hx, top = PIVOT.y - dh * hy, feet = top + dh;
    const pull = o.state === 'pull' || o.state === 'snag';
    let rot = 0, dy = 0;
    if (pull) { rot = -0.05 - o.strain * 0.05; dy = Math.sin(t * (10 + o.strain * 8)) * 1.5; }
    if (o.state === 'throw') rot = 0.06;
    if (o.cheer > 0) dy = -Math.abs(Math.sin(o.cheer * 14)) * 9;
    ctx.save();
    ctx.fillStyle = 'rgba(30,40,10,.35)'; ell(ctx, PIVOT.x + 22, feet - 2, 34, 7); ctx.fill();
    ctx.translate(PIVOT.x + dw * 0.3, feet); ctx.rotate(rot); ctx.translate(-(PIVOT.x + dw * 0.3), -feet + dy);
    ctx.drawImage(im, left, top, dw, dh);
    if (o.milk) { // bigode de leite
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath(); ctx.ellipse(left + dw * 0.52, top + dh * 0.135, 5, 1.8, 0, 0, TAU); ctx.fill();
    }
    if (pull && o.strain > 0.55) {
      const k = (t * 2) % 1; ctx.fillStyle = '#9fd6ff'; ell(ctx, left + dw * 0.75 + k * 5, top + dh * 0.1 + k * 12, 2.2, 3.2); ctx.fill();
    }
    ctx.restore();
  }

  function cowboyVec(ctx, t, o) {
    // o: { state, angle, strain, milk, cheer }
    ctx.save(); ctx.translate(PIVOT.x, 262);
    const pull = o.state === 'pull' || o.state === 'snag';
    const lean = pull ? Math.min(0.12, 0.04 + o.strain * 0.08) : 0;
    const bob = o.cheer > 0 ? -Math.abs(Math.sin(o.cheer * 14)) * 8 : 0;
    ctx.translate(0, bob);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ell(ctx, 0, 2, 32, 6); ctx.fill();
    // botas
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#5a3418';
      ctx.beginPath(); ctx.moveTo(s * 5, -22); ctx.lineTo(s * 18, -22); ctx.lineTo(s * 19, -4); ctx.lineTo(s * 26, -2); ctx.lineTo(s * 26, 2); ctx.lineTo(s * 4, 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0b040'; ell(ctx, s * 5, -4, 3, 3); ctx.fill();
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s * 7, -16); ctx.lineTo(s * 17, -14); ctx.stroke();
    }
    ctx.rotate(-lean * (o.angle >= 0 ? 1 : -1) * 0.4);
    ctx.translate(0, pull ? 3 : 0);
    // calça jeans
    ctx.fillStyle = '#2f5d8a';
    ctx.beginPath(); ctx.moveTo(-19, -66); ctx.lineTo(19, -66); ctx.lineTo(18, -20); ctx.lineTo(4, -20); ctx.lineTo(0, -50); ctx.lineTo(-4, -20); ctx.lineTo(-18, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#21476d'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-11, -60); ctx.lineTo(-11, -22); ctx.moveTo(11, -60); ctx.lineTo(11, -22); ctx.stroke();
    // cinto e fivela
    ctx.fillStyle = '#4a2a12'; ctx.fillRect(-20, -70, 40, 7);
    ctx.fillStyle = '#f1c24a'; rr(ctx, -6, -71, 12, 9, 2); ctx.fill(); ctx.strokeStyle = '#a77d1d'; ctx.lineWidth = 1; ctx.stroke();
    // camisa xadrez
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-24, -114); ctx.lineTo(24, -114); ctx.lineTo(21, -70); ctx.lineTo(-21, -70); ctx.closePath();
    ctx.fillStyle = '#c0392b'; ctx.fill(); ctx.clip();
    ctx.fillStyle = 'rgba(90,10,10,.35)';
    for (let x = -24; x < 24; x += 9) ctx.fillRect(x, -114, 3.5, 44);
    for (let y = -114; y < -70; y += 9) ctx.fillRect(-24, y, 48, 3.5);
    ctx.restore();
    // colete de couro
    ctx.fillStyle = '#7b4a24';
    ctx.beginPath(); ctx.moveTo(-24, -114); ctx.lineTo(-7, -110); ctx.lineTo(-9, -72); ctx.lineTo(-21, -72); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(24, -114); ctx.lineTo(7, -110); ctx.lineTo(9, -72); ctx.lineTo(21, -72); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e0b040'; ell(ctx, -15, -96, 2, 2); ctx.fill(); ell(ctx, 15, -96, 2, 2); ctx.fill();
    // braços: mãos seguram o laço junto ao ponto de giro
    const hx = Math.sin(o.angle) * 5;
    let hy = PIVOT.y - 262 - 4;
    let lhy = hy, rhy = hy;
    if (pull) { const k = Math.sin(t * (10 + o.strain * 6)) * 7; lhy = hy - 8 + k; rhy = hy - 8 - k; }
    if (o.state === 'throw') { lhy = hy + 4; rhy = hy + 4; }
    if (o.cheer > 0) { lhy = -150; }
    arm(ctx, -22, -108, hx - 6, lhy);
    arm(ctx, 22, -108, hx + 6, rhy);
    // lenço
    ctx.fillStyle = '#1f4e8c'; ctx.beginPath(); ctx.moveTo(-11, -116); ctx.lineTo(11, -116); ctx.lineTo(0, -102); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; [[-4, -112], [3, -111], [0, -107]].forEach(([x, y]) => { ell(ctx, x, y, 1, 1); ctx.fill(); });
    // cabeça
    ctx.fillStyle = '#e3a979'; ell(ctx, 0, -130, 14, 15); ctx.fill();
    ctx.fillStyle = '#d08f5f'; ell(ctx, -14, -129, 3, 5); ctx.fill(); ell(ctx, 14, -129, 3, 5); ctx.fill();
    ctx.fillStyle = '#2a1a10';
    if (pull && o.strain > 0.4) { ctx.fillRect(-8, -134, 6, 2); ctx.fillRect(2, -134, 6, 2); }
    else { ell(ctx, -5, -133, 1.8, 2.2); ctx.fill(); ell(ctx, 5, -133, 1.8, 2.2); ctx.fill(); }
    ctx.fillStyle = '#c98458'; ell(ctx, 0, -128, 3, 3.5); ctx.fill();
    // bigode
    ctx.fillStyle = o.milk ? '#ffffff' : '#5a3418';
    ctx.beginPath(); ctx.moveTo(-9, -121); ctx.quadraticCurveTo(0, -127, 9, -121); ctx.quadraticCurveTo(0, -122, -9, -121); ctx.fill();
    if (o.milk) { ctx.strokeStyle = '#d9e6f2'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.strokeStyle = '#7a3b22'; ctx.lineWidth = 1.5; ctx.beginPath();
    if (o.cheer > 0) ctx.arc(0, -120, 4, 0.1, Math.PI - 0.1); else ctx.arc(0, -121, 4, 0.3, Math.PI - 0.3);
    ctx.stroke();
    // chapéu
    ctx.fillStyle = '#6b4223';
    ell(ctx, 0, -142, 34, 8); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-18, -143); ctx.quadraticCurveTo(-20, -168, -10, -168); ctx.quadraticCurveTo(0, -160, 10, -168); ctx.quadraticCurveTo(20, -168, 18, -143); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3b2412'; ctx.fillRect(-18, -150, 36, 5);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ell(ctx, -12, -158, 4, 8); ctx.fill();
    // suor no esforço
    if (pull && o.strain > 0.55) {
      ctx.fillStyle = '#9fd6ff';
      const k = (t * 2) % 1;
      ell(ctx, 18 + k * 6, -140 + k * 14, 2.5, 3.5); ctx.fill();
    }
    ctx.restore();
  }
  function arm(ctx, sx, sy, hx, hy) {
    const ex = (sx + hx) / 2 + (sx < 0 ? -10 : 10), ey = (sy + hy) / 2 + 6;
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = '#e3a979'; ell(ctx, hx, hy, 5, 5); ctx.fill();
  }

  /* ---------------- laço ---------------- */
  function rope(ctx, t, l, tip, caught) {
    const px = PIVOT.x, py = PIVOT.y;
    const dx = tip.x - px, dy = tip.y - py, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const sag = l.state === 'throw' ? 4 : l.state === 'swing' ? 8 : 2;
    const wob = l.state === 'snag' ? Math.sin(t * 60) * 6 : 0;
    const cx = (px + tip.x) / 2 + nx * (sag + wob) * Math.sign(Math.sin(l.angle) || 1);
    const cy = (py + tip.y) / 2 + ny * (sag + wob);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#7a5a2e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(cx, cy, tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = '#d2a964'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(cx, cy, tip.x, tip.y); ctx.stroke();
    ctx.setLineDash([2, 4]); ctx.strokeStyle = '#9c7438'; ctx.lineWidth = 4;
    ctx.lineDashOffset = l.state === 'pull' ? t * 120 : l.state === 'throw' ? -t * 160 : 0;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(cx, cy, tip.x, tip.y); ctx.stroke();
    ctx.setLineDash([]);
    // argola
    const ang = Math.atan2(dy, dx);
    const open = caught ? 0.55 : l.state === 'throw' ? 1.1 : 1;
    const rx = 17 * open, ry = 11 * open;
    const lx = tip.x + Math.cos(ang) * rx * 0.9, ly = tip.y + Math.sin(ang) * rx * 0.9;
    ctx.strokeStyle = '#7a5a2e'; ctx.lineWidth = 6; ell(ctx, lx, ly, rx, ry, ang); ctx.stroke();
    ctx.strokeStyle = '#d9b06a'; ctx.lineWidth = 3.4; ell(ctx, lx, ly, rx, ry, ang); ctx.stroke();
    ctx.setLineDash([2, 4]); ctx.strokeStyle = '#9c7438'; ctx.lineWidth = 3.4; ell(ctx, lx, ly, rx, ry, ang); ctx.stroke(); ctx.setLineDash([]);
  }

  /* ---------------- animais ---------------- */
  const LOOKS = {
    calf:  { s: 0.64, body: '#f7ecd9', shade: '#e3cfae', hump: '#ead7b8', head: 1.25, horns: false },
    cow:   { s: 1,    body: '#eeebe4', shade: '#c9c3b8', hump: '#b9b2a6', head: 1, horns: true },
    elite: { s: 1.06, body: '#ffffff', shade: '#cbd5e1', hump: '#98a3b3', head: 1, horns: true }
  };
  function nelore(ctx, kind, t, it, dragged) {
    const L = LOOKS[kind];
    const walk = kind === 'elite' && !dragged;
    const kick = dragged ? 1 : 0;
    ctx.save(); ctx.translate(it.x, it.y + 4);
    if (dragged) ctx.rotate(Math.sin(t * 14) * 0.07);
    ctx.scale(L.s * (it.face > 0 ? -1 : 1), L.s);
    // sombra
    if (!dragged) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(ctx, 6, 40, 50, 8); ctx.fill(); }
    // pernas
    const legs = [[-26, 1], [30, 1], [-16, 0], [40, 0]];
    legs.forEach(([lx, near], i) => {
      const sw = Math.sin(t * (kick ? 18 : 7) + i * 1.7 + it.phase) * (walk ? 4 : kick ? 6 : 0);
      ctx.fillStyle = near ? L.body : L.shade;
      rr(ctx, lx - 4.5 + sw * 0.3, 8, 9, 30, 3); ctx.fill();
      ctx.fillStyle = '#3a3330'; rr(ctx, lx - 4.5 + sw, 34, 9, 6, 2); ctx.fill();
    });
    // rabo
    const tw = Math.sin(t * 3 + it.phase) * 5;
    ctx.strokeStyle = L.shade; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(52, -10); ctx.quadraticCurveTo(62 + tw, 6, 58 + tw, 24); ctx.stroke();
    ctx.fillStyle = '#2e2a28'; ell(ctx, 58 + tw, 27, 3.5, 6); ctx.fill();
    // corpo
    const g = ctx.createLinearGradient(0, -24, 0, 26);
    g.addColorStop(0, L.body); g.addColorStop(1, L.shade);
    ctx.fillStyle = g; ell(ctx, 10, 0, 46, 24); ctx.fill();
    // barbela e pescoço
    ctx.fillStyle = L.body;
    ctx.beginPath(); ctx.moveTo(-24, -18); ctx.lineTo(-48, -16); ctx.lineTo(-50, 6); ctx.quadraticCurveTo(-42, 30, -28, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = L.shade; ctx.beginPath(); ctx.moveTo(-30, 14); ctx.quadraticCurveTo(-42, 32, -48, 8); ctx.quadraticCurveTo(-40, 20, -30, 14); ctx.fill();
    // cupim (giba do Nelore)
    const hg = ctx.createLinearGradient(-20, -36, -20, -10);
    hg.addColorStop(0, L.hump); hg.addColorStop(1, L.body);
    ctx.fillStyle = hg; ell(ctx, -20, -20, 17 * (kind === 'calf' ? 0.6 : 1), 13 * (kind === 'calf' ? 0.55 : 1)); ctx.fill();
    // cabeça
    ctx.save(); ctx.translate(-56, -4); ctx.scale(L.head, L.head);
    const nod = dragged ? -0.3 : Math.sin(t * 1.5 + it.phase) * 0.06;
    ctx.rotate(nod);
    if (L.horns) { ctx.strokeStyle = '#d9cfb8'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(6, -24); ctx.stroke(); }
    ctx.fillStyle = L.body; ell(ctx, -2, 0, 11, 18, -0.45); ctx.fill();
    ctx.fillStyle = L.shade; ell(ctx, 2, -4, 6, 12, -0.45); ctx.fill();
    ctx.fillStyle = '#4a4542'; ell(ctx, -10, 14, 7.5, 6.5, -0.3); ctx.fill();
    ctx.fillStyle = '#222'; ell(ctx, -13, 14, 1.4, 1.8); ctx.fill();
    // orelhas caídas
    const ef = Math.sin(t * 2.2 + it.phase) * 0.12;
    ctx.fillStyle = L.body; ell(ctx, 10, -6, 5, 12, 1.0 + ef); ctx.fill();
    ctx.fillStyle = '#e8c5b8'; ell(ctx, 10, -6, 2.5, 8, 1.0 + ef); ctx.fill();
    // olho
    ctx.fillStyle = '#1d1a18'; ell(ctx, -4, -5, 2.6, kind === 'calf' ? 3.2 : 2.6); ctx.fill();
    ctx.fillStyle = '#fff'; ell(ctx, -4.8, -6, 0.9, 0.9); ctx.fill();
    if (dragged) { ctx.strokeStyle = '#1d1a18'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-1, -8); ctx.stroke(); }
    ctx.restore();
    // roseta de campeão no boi de elite
    if (kind === 'elite') {
      ctx.fillStyle = '#1e5bb8'; ctx.beginPath(); ctx.moveTo(-34, 6); ctx.lineTo(-40, 24); ctx.lineTo(-35, 20); ctx.lineTo(-31, 25); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-30, 6); ctx.lineTo(-26, 24); ctx.lineTo(-22, 19); ctx.lineTo(-20, 23); ctx.closePath(); ctx.fill();
      ell(ctx, -32, 4, 8, 8); ctx.fillStyle = '#2f74d8'; ctx.fill();
      ell(ctx, -32, 4, 4.5, 4.5); ctx.fillStyle = '#ffd23a'; ctx.fill();
    }
    ctx.restore();
  }

  function eliteGlow(ctx, t, it) {
    const p = 0.75 + Math.sin(t * 4 + it.phase) * 0.25;
    const g = ctx.createRadialGradient(it.x, it.y, 10, it.x, it.y, 80);
    g.addColorStop(0, `rgba(255,214,70,${0.6 * p})`); g.addColorStop(1, 'rgba(255,214,70,0)');
    ctx.fillStyle = g; ell(ctx, it.x, it.y, 84, 64); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = t * 1.3 + i * 2.1 + it.phase, rad = 58 + Math.sin(t * 2 + i) * 6;
      star(ctx, it.x + Math.cos(a) * rad, it.y + Math.sin(a) * rad * 0.6, 4 + 2 * Math.sin(t * 6 + i), '#fff4b0');
    }
  }
  function star(ctx, x, y, r, c) {
    ctx.fillStyle = c; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const rad = i % 2 ? r * 0.35 : r, a = i * Math.PI / 4; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    ctx.closePath(); ctx.fill();
  }

  /* ---------------- obstáculos e saco ---------------- */
  function mound(ctx, it) {
    const rx = it.rx, ry = it.ry;
    ctx.save(); ctx.translate(it.x, it.y);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ell(ctx, 0, ry * 0.72, rx * 1.05, ry * 0.2); ctx.fill();
    const g = ctx.createLinearGradient(-rx, 0, rx, 0);
    g.addColorStop(0, '#e2a46c'); g.addColorStop(0.45, '#b96c3c'); g.addColorStop(1, '#84441f');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-rx, ry * 0.75);
    ctx.quadraticCurveTo(-rx * 0.85, -ry * 0.1, -rx * 0.42, -ry * 0.55);
    ctx.quadraticCurveTo(-rx * 0.25, -ry * 1.15, -rx * 0.05, -ry * 0.9);
    ctx.quadraticCurveTo(rx * 0.1, -ry * 0.55, rx * 0.3, -ry * 0.62);
    ctx.quadraticCurveTo(rx * 0.55, -ry * 0.72, rx * 0.62, -ry * 0.25);
    ctx.quadraticCurveTo(rx * 0.95, ry * 0.1, rx, ry * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,15,.45)'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) {
      const y = -ry * 0.4 + k * ry * 0.3;
      ctx.beginPath(); ctx.moveTo(-rx * (0.5 + k * 0.12), y); ctx.quadraticCurveTo(0, y + 5, rx * (0.45 + k * 0.12), y - 2); ctx.stroke();
    }
    ctx.fillStyle = '#4d230d';
    [[-0.3, -0.2], [0.2, 0.1], [-0.05, 0.35], [0.4, 0.45], [-0.5, 0.4]].forEach(([a, b]) => { ell(ctx, rx * a, ry * b, 3, 2.2); ctx.fill(); });
    ctx.strokeStyle = '#3f7a2a'; ctx.lineWidth = 2;
    for (let k = -3; k <= 3; k++) { const x = k * rx * 0.3; ctx.beginPath(); ctx.moveTo(x - 4, ry * 0.62); ctx.lineTo(x, ry * 0.82); ctx.lineTo(x + 4, ry * 0.6); ctx.stroke(); }
    ctx.restore();
  }
  function wire(ctx, t, it, snag) {
    ctx.save(); ctx.translate(it.x + (snag ? Math.sin(t * 50) * 2 : 0), it.y);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ell(ctx, 0, it.ry * 0.95, it.rx * 1.05, 6); ctx.fill();
    const n = 7, rx = it.rx, ry = it.ry;
    for (let i = 0; i < n; i++) {
      const cx = -rx * 0.62 + i * (rx * 1.24 / (n - 1));
      ctx.strokeStyle = i % 2 ? '#7a3b1a' : '#a9592a'; ctx.lineWidth = 3;
      ell(ctx, cx, 0, rx * 0.36, ry * 0.95, 0.08); ctx.stroke();
      ctx.strokeStyle = 'rgba(230,150,80,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, 0, rx * 0.36, ry * 0.95, 0.08, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
      ctx.strokeStyle = '#5b2a10'; ctx.lineWidth = 1.6;
      for (const a of [0.6, 2.2, 3.8, 5.2]) {
        const bx = cx + Math.cos(a + i) * rx * 0.36, by = Math.sin(a + i) * ry * 0.95;
        ctx.beginPath(); ctx.moveTo(bx - 3, by - 3); ctx.lineTo(bx + 3, by + 3); ctx.moveTo(bx + 3, by - 3); ctx.lineTo(bx - 3, by + 3); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function bag(ctx, t, it) {
    ctx.save(); ctx.translate(it.x, it.y + Math.sin(t * 2 + it.phase) * 1.5);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ell(ctx, 0, 26, 22, 5); ctx.fill();
    ctx.fillStyle = '#c9a46a';
    ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(-28, 0, -20, 20); ctx.quadraticCurveTo(0, 30, 20, 20); ctx.quadraticCurveTo(28, 0, 8, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8f6c38'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#b28c52'; ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-12, -26); ctx.lineTo(0, -22); ctx.lineTo(12, -27); ctx.lineTo(8, -16); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7b4a24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(10, -16); ctx.stroke();
    ctx.fillStyle = '#2f6b2f'; ctx.font = 'bold 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 6);
    ctx.restore();
  }

  // Sprite com sombra, respiração e arrasto
  function sprite(ctx, t, it, name, dw, anchor, dragged, snag) {
    const im = IMG[name], dh = dw * im.naturalHeight / im.naturalWidth;
    const top = it.y - dh * anchor, feet = top + dh * 0.96;
    if (!dragged) {
      ctx.fillStyle = 'rgba(25,40,8,.32)';
      ell(ctx, it.x + dw * 0.06, feet, dw * 0.4, Math.max(5, dh * 0.07)); ctx.fill();
    }
    ctx.save();
    let rot = 0, sy = 1, dy = 0, dx = 0;
    if (it.kind === 'animal') {
      sy = 1 + Math.sin(t * 2.2 + it.phase) * 0.012;
      if (it.type === 'elite' && !dragged) { dy = -Math.abs(Math.sin(t * 5 + it.phase)) * 2; rot = Math.sin(t * 5 + it.phase) * 0.025; }
      if (dragged) { rot = Math.sin(t * 16) * 0.08; dy = -Math.abs(Math.sin(t * 16)) * 3; }
    }
    if (snag) dx = Math.sin(t * 50) * 2.5;
    ctx.translate(it.x + dx, feet + dy);
    ctx.rotate(rot);
    ctx.scale((it.face > 0 && it.kind === 'animal') || (it.flip && it.kind !== 'animal') ? -1 : 1, sy);
    ctx.drawImage(im, -dw / 2, -dh * 0.96, dw, dh);
    ctx.restore();
  }

  function item(ctx, t, it, dragged, snag) {
    if (it.type === 'elite') eliteGlow(ctx, t, it);
    if (SIZE[it.type] && ok(it.type)) return sprite(ctx, t, it, it.type, SIZE[it.type], it.kind === 'animal' ? 0.46 : 0.55, dragged, snag);
    if (it.type === 'mound' && ok('mound')) return sprite(ctx, t, it, 'mound', it.rx * 2.6, 0.58, dragged, snag);
    if (it.type === 'elite') nelore(ctx, 'elite', t, it, dragged);
    else if (it.type === 'cow' || it.type === 'calf') nelore(ctx, it.type, t, it, dragged);
    else if (it.type === 'mound') mound(ctx, it);
    else if (it.type === 'wire') wire(ctx, t, it, snag);
    else if (it.type === 'bag') bag(ctx, t, it);
  }

  // marca de mira do alicate
  function target(ctx, t, it) {
    const p = 1 + Math.sin(t * 8) * 0.06;
    ctx.save(); ctx.strokeStyle = '#ffde59'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 30;
    ell(ctx, it.x, it.y, (it.rx + 12) * p, (it.ry + 12) * p); ctx.stroke(); ctx.restore();
  }

  /* ---------------- partículas ---------------- */
  const fx = [];
  function spawn(type, x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = (o.dir != null ? o.dir : Math.random() * TAU) + (Math.random() - 0.5) * (o.spread || TAU);
      const sp = (o.speed || 120) * (0.5 + Math.random());
      fx.push({ type, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), life: 0, max: (o.life || 0.8) * (0.7 + Math.random() * 0.6), size: (o.size || 6) * (0.6 + Math.random() * 0.8), color: o.color, rot: Math.random() * TAU });
    }
  }
  function text(x, y, str, color, size) { fx.push({ type: 'text', x, y, vx: 0, vy: -60, life: 0, max: 1.3, str, color, size: size || 34 }); }
  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i]; p.life += dt;
      if (p.life >= p.max) { fx.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.type === 'chunk' || p.type === 'coin') p.vy += 520 * dt;
      if (p.type === 'dust') { p.vx *= 0.94; p.vy *= 0.94; }
      p.rot += dt * 6;
    }
  }
  function drawFx(ctx) {
    for (const p of fx) {
      const k = p.life / p.max, a = 1 - k;
      ctx.globalAlpha = Math.max(0, a);
      if (p.type === 'dust') { ctx.fillStyle = p.color || '#d9c79a'; ell(ctx, p.x, p.y, p.size * (1 + k * 2), p.size * (0.7 + k * 1.4)); ctx.fill(); }
      else if (p.type === 'star') star(ctx, p.x, p.y, p.size * (1 - k * 0.5), p.color || '#ffe066');
      else if (p.type === 'coin') { ctx.fillStyle = '#f4c430'; ell(ctx, p.x, p.y, p.size * Math.abs(Math.cos(p.rot)), p.size); ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1.5; ctx.stroke(); }
      else if (p.type === 'chunk') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color || '#a65a2c'; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7); ctx.restore(); }
      else if (p.type === 'text') {
        ctx.globalAlpha = k < 0.75 ? 1 : (1 - k) * 4;
        const s = p.size * (k < 0.12 ? 0.6 + k * 3.4 : 1);
        ctx.font = `${s}px Rye, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(40,20,5,.85)'; ctx.strokeText(p.str, p.x, p.y);
        ctx.fillStyle = p.color || '#fff'; ctx.fillText(p.str, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ícones da loja e do HUD (SVG, reaproveitados no DOM)
  const ICONS = {
    leite: '<svg viewBox="0 0 64 64"><path d="M18 10h28l-3 46a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4z" fill="#e9f3fb" stroke="#5d7fa3" stroke-width="3"/><path d="M20 22h24l-2 34a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3z" fill="#fff"/><path d="M20 22q6 4 12 0t12 0" fill="none" stroke="#cfe0ef" stroke-width="3"/><rect x="16" y="6" width="32" height="6" rx="3" fill="#5d7fa3"/></svg>',
    capimSvg: '<svg viewBox="0 0 64 64"><path d="M10 58h44" stroke="#6b4523" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke-linecap="round" stroke-width="4"><path d="M32 56Q30 30 22 8" stroke="#5fa83a"/><path d="M32 56Q36 28 46 10" stroke="#78c24a"/><path d="M24 56Q18 38 8 26" stroke="#4d9231"/><path d="M40 56Q48 40 58 30" stroke="#5fa83a"/><path d="M28 56Q28 36 32 18" stroke="#9bd86a"/><path d="M36 56Q40 40 38 22" stroke="#4d9231"/></g><g fill="#e9c75a"><ellipse cx="22" cy="10" rx="3" ry="6" transform="rotate(-20 22 10)"/><ellipse cx="46" cy="11" rx="3" ry="6" transform="rotate(30 46 11)"/></g></svg>',
    alicate: '<svg viewBox="0 0 64 64"><g stroke-linecap="round"><path d="M24 30L12 58" stroke="#c0392b" stroke-width="9"/><path d="M40 30L52 58" stroke="#c0392b" stroke-width="9"/><path d="M24 30L36 6" stroke="#8a98a8" stroke-width="7"/><path d="M40 30L28 6" stroke="#aab7c4" stroke-width="7"/></g><circle cx="32" cy="28" r="5" fill="#5b6b7b"/><circle cx="32" cy="28" r="2" fill="#dfe7ee"/></svg>'
  };

  ICONS.capim = '<img src="img/grass.png" alt="">';
  ICONS.laco = '<img src="img/laco.png" alt="">';
  CR.Art = { load, IMG, grassWind, background, cowboy, rope, item, target, spawn, text, updateFx, drawFx, fx, ICONS, star };
})();
