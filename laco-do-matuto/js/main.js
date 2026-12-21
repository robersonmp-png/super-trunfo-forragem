/* main.js: liga tudo: laço de jogo, entrada, fluxo entre telas e salvamento. */
(function () {
  const { W, H, PIVOT, UI, Art, Audio, Store, LEVELS, SHOP } = CR;
  const $ = UI.$;
  const cv = $('cv'), ctx = cv.getContext('2d');
  const stage = $('stage');

  let S = Store.load();
  let eng = null;          // partida atual
  let idx = 0;             // índice do nível em jogo
  let snap = null;         // saldo/itens no início da fase (para repetir sem perder nada)
  let mode = 'title';      // title | play | pause | over
  let attract = null;      // cena animada de fundo dos menus
  let cheer = 0, flash = 0;
  const view = { s: 1, ox: 0, oy: 0, dpr: 1, cw: 0, ch: 0, bg: null };

  /* ---------- tamanho da tela ---------- */
  // Um único canvas de fundo, reaproveitado. Criar um novo a cada mudança de
  // tamanho esgotava a memória de canvas do celular (iPhone em especial) e a
  // tela do jogo ficava toda verde.
  const bgCv = document.createElement('canvas');
  function resize(force) {
    const r = stage.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (!force && w === cv.width && h === cv.height && view.bg) return;
    view.cw = r.width; view.ch = r.height; view.dpr = dpr;
    cv.width = w; cv.height = h;
    view.s = Math.min(r.width / W, r.height / H);
    view.ox = (r.width - W * view.s) / 2;
    view.oy = (r.height - H * view.s) * 0.3;
    const bg = bgCv; bg.width = w; bg.height = h;
    const g = bg.getContext('2d');
    g.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.ox, dpr * view.oy);
    Art.background(g, -view.ox / view.s, (r.width - view.ox) / view.s, -view.oy / view.s, (r.height - view.oy) / view.s);
    view.bg = bg;
    view.wx0 = -view.ox / view.s; view.wx1 = (r.width - view.ox) / view.s; view.wy0 = -view.oy / view.s; view.wy1 = (r.height - view.oy) / view.s;
    if (eng) eng.bounds = bounds();
  }
  new ResizeObserver(() => resize()).observe(stage);
  // o sistema pode descartar o desenho do canvas com o app em segundo plano
  cv.addEventListener('contextrestored', () => resize(true));
  bgCv.addEventListener('contextrestored', () => resize(true));
  addEventListener('pageshow', () => resize(true));

  // o laço vai até a borda visível da tela (o pasto ocupa tudo)
  function bounds() { return { x0: Math.max(view.wx0, -200), x1: Math.min(view.wx1, W + 200), y1: Math.min(view.wy1, H + 200) }; }

  function toWorld(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.ox) / view.s, y: (e.clientY - r.top - view.oy) / view.s };
  }

  /* ---------- desenho ---------- */
  function render(e, t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (view.bg) ctx.drawImage(view.bg, 0, 0);
    ctx.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
    Art.grassWind(ctx, t, view.wx0, view.wx1, Math.max(view.wy0, CR.FIELD_TOP - 260), view.wy1);
    if (!e) return;
    const l = e.lasso;
    const list = e.items.filter(i => !i.gone && i !== l.caught).sort((a, b) => a.y - b.y);
    for (const it of list) Art.item(ctx, t, it, false, false);
    if (e.targeting) {
      ctx.fillStyle = 'rgba(20,10,0,.28)'; ctx.fillRect(-2000, CR.FIELD_TOP - 40, W + 4000, H + 2000);
      for (const it of list) if (it.kind === 'obstacle') { Art.item(ctx, t, it, false, false); Art.target(ctx, t, it); }
    }
    if (l.state === 'swing' && mode === 'play') {
      const tp = e.tip(), sx = Math.sin(l.angle), sy = Math.cos(l.angle);
      ctx.save(); ctx.setLineDash([6, 10]); ctx.lineDashOffset = -t * 40; ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tp.x + sx * 30, tp.y + sy * 30); ctx.lineTo(tp.x + sx * 230, tp.y + sy * 230); ctx.stroke(); ctx.restore();
    }
    Art.cowboy(ctx, t, { state: l.state, angle: l.angle, strain: l.caught ? Math.min(1, 200 / l.caught.pull - 0.6) : 0, milk: e.strength > 1, cheer, char: S.player ? S.player.char : 'cowboy' });
    if (l.caught) Art.item(ctx, t, l.caught, true, l.state === 'snag');
    Art.rope(ctx, t, l, e.tip(), l.caught);
    Art.drawFx(ctx);
    if (flash > 0) { ctx.fillStyle = `rgba(255,236,150,${flash * 0.5})`; ctx.fillRect(-2000, -2000, W + 4000, H + 4000); }
  }

  /* ---------- eventos da partida: som, efeitos, vibração ---------- */
  function vib(p) { if (S.vibrate && navigator.vibrate) { try { navigator.vibrate(p); } catch (_) {} } }
  function handle(ev) {
    const A = Audio.S;
    const it = ev.item;
    switch (ev.type) {
      case 'throw': A.throw(); break;
      case 'catch':
        Art.spawn('dust', it.x, it.y + it.ry * 0.6, 10, { speed: 70, life: 0.7, size: 7 });
        if (it.kind === 'animal') { A.moo(it.type !== 'calf'); Art.text(it.x, it.y - it.ry - 16, it.type === 'calf' ? 'Méé... Muu!' : 'Muuu!', '#fff', 24); vib(25); }
        else if (it.type === 'mound') { A.thud(); Art.text(it.x, it.y - it.ry - 12, 'Cupinzeiro!', '#ffb08a', 24); vib(40); }
        else A.thud();
        if (it.type === 'elite') { Art.spawn('star', it.x, it.y, 14, { speed: 160, life: 0.9, size: 8, color: '#ffe066' }); vib([30, 40, 30]); }
        break;
      case 'snag':
        A.snag(); vib([50, 40, 50]);
        Art.text(it.x, it.y - 46, 'Enroscou!', '#ff8a7a', 28);
        Art.spawn('chunk', it.x, it.y, 6, { speed: 90, life: 0.5, size: 4, color: '#8a4a22', up: 120 });
        break;
      case 'deliver': {
        const v = ev.value;
        A.coin(v);
        Art.spawn('coin', PIVOT.x, PIVOT.y + 10, Math.min(16, 4 + v / 40), { speed: 220, life: 0.9, size: 7, dir: -Math.PI / 2, spread: 2.2, up: 160 });
        Art.text(PIVOT.x + 120, PIVOT.y + 70, '+' + UI.money(v), '#ffe07a', it.type === 'elite' ? 40 : 34);
        cheer = 0.6;
        if (it.type === 'elite') {
          A.elite(); flash = 1; vib([60, 50, 90]);
          Art.text(PIVOT.x, PIVOT.y + 80, 'Boi de elite!', '#fff4b0', 36);
          Art.spawn('star', PIVOT.x, PIVOT.y + 20, 26, { speed: 260, life: 1.1, size: 9, color: '#ffe066' });
        }
        break;
      }
      case 'dump': A.dump(); Art.text(PIVOT.x + 80, PIVOT.y + 10, '$ 0', '#d9cbb0', 28); Art.spawn('dust', PIVOT.x, PIVOT.y + 40, 10, { speed: 80, size: 8 }); break;
      case 'cut': {
        A.cut(); vib(35);
        const wire = it.type === 'wire';
        Art.spawn('chunk', it.x, it.y, wire ? 18 : 24, { speed: 220, life: 0.9, size: wire ? 5 : 8, color: wire ? '#9a4f24' : '#b96c3c', up: 200 });
        Art.spawn('dust', it.x, it.y + 10, 12, { speed: 90, size: 10, color: wire ? '#c9b7a0' : '#d8a77a' });
        Art.text(it.x, it.y - 30, wire ? 'Arame cortado!' : 'Cupinzeiro no chão!', '#fff', 26);
        break;
      }
      case 'miss': UI.toast('Nenhum obstáculo aí. Alicate guardado.'); break;
      case 'tick': A.tick(); break;
      case 'lastpull': UI.toast('Tempo! Terminando o último laço...'); break;
      case 'empty': A.empty(); break;
      case 'end': setTimeout(() => finish(ev.result), 700); mode = 'over'; break;
    }
  }

  /* ---------- laço principal ---------- */
  let lastT = performance.now(), clock = 0, attractCool = 1.5;
  let errCount = 0;
  function frame(now) {
    requestAnimationFrame(frame); // agenda antes: um erro num quadro não congela o jogo
    try { step(now); } catch (err) { if (errCount++ < 5) console.error('Erro no quadro', err); }
  }
  function step(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    clock += dt;
    if (mode === 'play' && eng) {
      eng.update(dt);
      while (eng.events.length) handle(eng.events.shift());
    } else if (mode === 'over' && eng) {
      eng.events.length = 0;
    } else if (mode === 'title' && attract) {
      attract.update(dt); attract.events.length = 0;
      attract.timeLeft = 60;
      if (attract.lasso.state === 'swing' && (attractCool -= dt) <= 0) {
        const h = CR.Level.raycast(attract.items, attract.lasso.angle, 10);
        if (h && h.item.kind === 'animal') { attract.throw(); attractCool = 1.2 + Math.random() * 1.5; }
      }
      if (attract.items.filter(i => !i.gone).length < 6) attract = new CR.Engine(Math.floor(Math.random() * 4), {});
    }
    cheer = Math.max(0, cheer - dt); flash = Math.max(0, flash - dt * 2);
    Art.updateFx(dt);
    const e = mode === 'title' ? attract : eng;
    render(e, clock);
    if (eng && (mode === 'play' || mode === 'pause' || mode === 'over')) hudUpdate();
  }

  function hudUpdate() {
    const l = eng.lasso;
    UI.hud({
      level: idx + 1, balance: S.balance + eng.earned, goal: eng.goal, earned: eng.earned, time: eng.timeLeft,
      alicates: eng.alicates, targeting: eng.targeting,
      cutOk: mode === 'play' && !eng.ended && (l.state === 'swing' || ((l.state === 'pull' || l.state === 'snag') && l.caught && l.caught.kind === 'obstacle')),
      canThrow: mode === 'play' && !eng.ended && l.state === 'swing' && eng.timeLeft > 0,
      leite: eng.strength > 1, capim: !!eng.capim,
      finish: mode === 'play' && !eng.ended && eng.earned >= eng.goal && l.state === 'swing' && eng.timeLeft >= 1
    });
  }

  /* ---------- entrada ---------- */
  function act(kind, e) {
    Audio.init();
    if (mode !== 'play' || !eng) return;
    if (kind === 'throw') eng.throw();
    else if (kind === 'cut') {
      const r = eng.useAlicate();
      if (r === 'target' && eng.targeting) Audio.S.click();
      if (!r) Audio.S.deny();
    } else if (kind === 'tap') {
      if (eng.targeting) eng.targetAt(e.x, e.y);
      else eng.throw();
    }
  }
  cv.addEventListener('pointerdown', ev => { ev.preventDefault(); act('tap', toWorld(ev)); });
  $('bThrow').addEventListener('pointerdown', ev => { ev.preventDefault(); act('throw'); });
  $('bThrow').addEventListener('click', ev => { if (ev.detail === 0) act('throw'); });
  $('bCut').addEventListener('click', () => act('cut'));
  $('bFinish').addEventListener('click', () => { if (eng && eng.finishEarly()) { Audio.S.click(); } });
  addEventListener('keydown', ev => {
    if (ev.repeat) return;
    const k = ev.key.toLowerCase();
    if (mode === 'play') {
      if (k === ' ' || k === 'arrowdown' || k === 'enter') { ev.preventDefault(); act('throw'); }
      else if (k === 'a' || k === 'arrowup') act('cut');
      else if (k === 'p' || k === 'escape') pause();
    } else if (mode === 'pause' && (k === 'p' || k === 'escape')) resume();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); if (!document.hidden) resize(true); });

  /* ---------- fluxo ---------- */
  function persist() { Store.save(S); }
  function titleScreen() {
    if (!S.player) return profileScreen(true);
    $('heroChar').src = 'img/' + S.player.char + '.png';
    $('hello').textContent = `Olá, ${S.player.name}!`;
    mode = 'title'; eng = null; document.body.classList.add('menu');
    if (!attract) attract = new CR.Engine(0, {});
    const n = Math.min(S.unlocked, 10);
    $('bPlay').textContent = S.plays > 0 || S.unlocked > 1 ? `Continuar: nível ${n}` : 'Jogar';
    $('titleRec').textContent = S.record > 0 ? `Saldo ${UI.money(S.balance)} · Recorde ${UI.money(S.record)}${S.recordName ? ' (' + S.recordName + ')' : ''}` : '';
    $('bReset').hidden = !(S.plays > 0 || S.balance > 0);
    syncToggles();
    UI.show('sTitle');
    Audio.music(true);
  }
  function syncToggles() {
    for (const id of ['tSound', 'tSound2']) UI.setToggle($(id), S.sound, 'Som');
    for (const id of ['tVib', 'tVib2']) UI.setToggle($(id), S.vibrate, 'Vibração');
    $('bSound').innerHTML = S.sound ? UI.SOUND_ON : UI.SOUND_OFF;
    $('bSound').setAttribute('aria-label', S.sound ? 'Desligar som' : 'Ligar som');
    Audio.setOn(S.sound);
  }
  function toggleSound() { Audio.init(); S.sound = !S.sound; persist(); syncToggles(); if (S.sound) Audio.S.click(); }
  function toggleVib() { S.vibrate = !S.vibrate; persist(); syncToggles(); vib(40); }

  function intro(i) {
    idx = i;
    mode = 'title'; eng = null; document.body.classList.add('menu');
    if (!attract) attract = new CR.Engine(0, {});
    const L = LEVELS[i];
    $('inDiff').textContent = `Dificuldade: ${L.name}`;
    $('inTitle').textContent = `Nível ${i + 1}`;
    $('inGoal').textContent = UI.money(L.goal);
    $('inTime').textContent = `em ${L.time} segundos`;
    UI.legend($('inLegend'), true);
    const b = [];
    if (S.boosts.leite) b.push('Copo de leite: força extra');
    if (S.boosts.capim) b.push('Capim: mais animais');
    if (S.alicates) b.push(`${S.alicates} alicate${S.alicates > 1 ? 's' : ''}`);
    $('inBoosts').textContent = b.length ? 'Com você: ' + b.join(' · ') : '';
    UI.show('sIntro');
  }

  function start() {
    Audio.init();
    snap = { balance: S.balance, alicates: S.alicates, boosts: Object.assign({}, S.boosts) };
    eng = new CR.Engine(idx, { leite: S.boosts.leite, capim: S.boosts.capim, alicates: S.alicates });
    eng.capim = S.boosts.capim;
    eng.bounds = bounds();
    Art.fx.length = 0;
    S.plays++; persist();
    mode = 'play';
    document.body.classList.remove('menu');
    UI.hideAll();
    Audio.music(false);
    UI.toast(`Meta: ${UI.money(eng.goal)} em ${eng.level.time} s`, 1800);
  }
  function pause() { if (mode !== 'play') return; mode = 'pause'; syncToggles(); UI.show('sPause'); }
  function resume() { if (mode !== 'pause') return; mode = 'play'; lastT = performance.now(); UI.hideAll(); }
  function abandon() { // volta tudo ao início da fase
    if (snap) { S.balance = snap.balance; S.alicates = snap.alicates; S.boosts = Object.assign({}, snap.boosts); persist(); }
  }

  function finish(r) {
    const n = idx + 1;
    S.history.unshift({ d: Date.now(), n, e: r.earned, g: r.goal, ok: r.ok, p: S.player ? S.player.name : '', c: S.player ? S.player.char : 'cowboy' });
    S.history = S.history.slice(0, 40);
    const rows = [];
    let kicker, title, note = '', btns;
    if (r.ok) {
      const before = S.record;
      S.balance = snap.balance + r.total;
      S.alicates = r.alicates;
      S.boosts = { leite: false, capim: false };
      S.best[n] = Math.max(S.best[n] || 0, r.earned);
      if (n === S.unlocked && n < 10) S.unlocked = n + 1;
      if (n === 10) S.finished = true;
      if (S.balance > S.record) { S.record = S.balance; S.recordName = S.player ? S.player.name : ''; }
      persist();
      Audio.S.win();
      kicker = `Nível ${n} concluído`;
      title = r.reason === 'clear' ? 'Pasto limpo!' : 'Meta batida!';
      rows.push(['Capturas (' + r.catches + ')', UI.money(r.earned)]);
      if (r.eliteBonus) rows.push([`Bônus de elite (${r.elites} × ${UI.money(CR.TUNE.eliteBonus)})`, '+' + UI.money(r.eliteBonus), 'pos']);
      if (r.timeBonus) rows.push([`Bônus de tempo (${Math.round(r.timeBonus / CR.TUNE.timeBonusPerSec)} s)`, '+' + UI.money(r.timeBonus), 'pos']);
      rows.push(['Ganho na fase', UI.money(r.total), 'pos']);
      rows.push(['Saldo', UI.money(S.balance), 'tot']);
      if (S.record > before && before > 0) note = 'Novo recorde de saldo!';
      btns = n === 10
        ? [['Grande final!', 'big', () => finalScreen()]]
        : [['Casa Agropecuária', 'big', () => shopScreen()], ['Menu', '', () => titleScreen()]];
      for (let k = 0; k < 16; k++) Art.spawn('star', PIVOT.x + (Math.random() - 0.5) * 500, PIVOT.y + 200 + Math.random() * 400, 1, { speed: 60, life: 1.4, size: 10, color: k % 2 ? '#ffe066' : '#fff' });
    } else {
      abandon();
      Audio.S.lose();
      kicker = `Nível ${n}`;
      title = 'Faltou pouco!';
      rows.push(['Você laçou', UI.money(r.earned)]);
      rows.push(['Meta', UI.money(r.goal)]);
      rows.push(['Faltaram', UI.money(r.goal - r.earned), 'tot']);
      note = 'Seu saldo, alicates e compras voltaram ao início da fase. Tente de novo!';
      btns = [['Tentar de novo', 'big', () => { intro(idx); }], ['Menu', '', () => titleScreen()]];
    }
    $('rsKicker').textContent = kicker;
    $('rsTitle').textContent = title;
    $('rsTable').innerHTML = rows.map(([a, b, c]) => `<tr class="${c || ''}"><td>${a}</td><td>${b}</td></tr>`).join('');
    $('rsNote').textContent = note;
    const box = $('rsBtns'); box.innerHTML = '';
    btns.forEach(([label, cls, fn]) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = () => { Audio.S.click(); fn(); }; box.appendChild(b); });
    vib(r.ok ? [80, 60, 120] : 200);
    UI.show('sResult');
  }

  function shopScreen() {
    const next = idx + 2;
    $('bNext').textContent = `Seguir para o nível ${next}`;
    const draw = () => UI.shop(S, next, buy);
    function buy(id) {
      const p = SHOP.find(x => x.id === id), price = p.price(next);
      const have = id === 'alicate' ? S.alicates : S.boosts[id] ? 1 : 0;
      if (S.balance < price || have >= p.max) { Audio.S.deny(); return; }
      S.balance -= price;
      if (id === 'alicate') S.alicates++; else S.boosts[id] = true;
      persist(); Audio.S.buy(); vib(20);
      UI.toast(`${p.name} comprado!`);
      draw();
    }
    draw();
    UI.show('sShop');
    Audio.music(true);
  }

  function finalScreen() {
    $('fnBal').textContent = UI.money(S.balance);
    $('fnRec').textContent = 'Recorde: ' + UI.money(S.record) + (S.recordName ? ' (' + S.recordName + ')' : '');
    $('fnTitle').textContent = S.player ? `${S.player.char === 'cowgirl' ? 'Campeã' : 'Campeão'} do Rancho, ${S.player.name}!` : 'Campeão do Rancho!';
    Audio.S.fanfare();
    mode = 'title'; eng = null;
    document.body.classList.add('menu');
    UI.show('sFinal');
    let k = 0;
    const party = setInterval(() => {
      if (!$('sFinal').classList.contains('on') || k++ > 60) return clearInterval(party);
      Art.spawn(k % 3 ? 'star' : 'coin', Math.random() * W, -20 + Math.random() * 300, 3, { speed: 120, life: 1.6, size: 9, color: ['#ffe066', '#ff8a7a', '#9be36a', '#fff'][k % 4], up: -40 });
    }, 120);
  }

  function confirmBox(title, text, yes) {
    $('cfTitle').textContent = title; $('cfText').textContent = text;
    const back = document.querySelector('.screen.on');
    $('cfYes').onclick = () => { yes(); };
    $('cfNo').onclick = () => { UI.show(back ? back.id : 'sTitle'); };
    UI.show('sConfirm');
  }

  /* ---------- personagem e nome ---------- */
  let pick = 'cowboy';
  function profileScreen(first) {
    mode = 'title'; eng = null; document.body.classList.add('menu');
    if (!attract) attract = new CR.Engine(0, {});
    pick = S.player ? S.player.char : 'cowboy';
    $('pName').value = S.player ? S.player.name : '';
    $('pErr').textContent = '';
    markChar();
    UI.show('sProfile');
  }
  function markChar() { document.querySelectorAll('.char').forEach(b => { const on = b.dataset.c === pick; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); }); }
  document.querySelectorAll('.char').forEach(b => b.addEventListener('click', () => { Audio.init(); Audio.S.click(); pick = b.dataset.c; markChar(); }));
  function saveProfile() {
    const name = $('pName').value.replace(/\s+/g, ' ').trim().slice(0, 18);
    if (!name) { $('pErr').textContent = 'Digite seu nome para começar.'; $('pName').focus(); Audio.S.deny(); return; }
    S.player = { char: pick, name }; persist(); Audio.S.click();
    $('pName').blur();
    titleScreen();
  }
  $('pOk').onclick = saveProfile;
  $('pName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveProfile(); } });
  $('bProfile').onclick = () => { Audio.init(); Audio.S.click(); profileScreen(false); };

  /* ---------- resultados e recordes ---------- */
  function resultsScreen() {
    $('rcBest').textContent = UI.money(S.record);
    $('rcWho').textContent = S.record > 0 && S.recordName ? 'por ' + S.recordName : S.record > 0 ? '' : 'Ainda sem recorde';
    $('rcLevels').innerHTML = LEVELS.map((L, i) => `<div><b>${i + 1}</b><span>${S.best[i + 1] ? UI.money(S.best[i + 1]) : '–'}</span></div>`).join('');
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = d => { const x = new Date(d); return x.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' ' + x.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };
    $('rcHist').innerHTML = S.history.length
      ? '<tr><th>Quando</th><th>Quem</th><th>Nível</th><th>Laçou</th><th></th></tr>' + S.history.map(h => `<tr><td>${fmt(h.d)}</td><td>${esc(h.p || '')}</td><td>${h.n}</td><td>${UI.money(h.e)}</td><td class="${h.ok ? 'ok' : 'no'}">${h.ok ? 'Venceu' : 'Perdeu'}</td></tr>`).join('')
      : '<tr><td>Nenhuma fase jogada ainda.</td></tr>';
    UI.show('sResults');
  }
  $('bResults').onclick = () => { Audio.init(); Audio.S.click(); resultsScreen(); };

  /* ---------- instalar como aplicativo (fora do artefato) ---------- */
  let installEv = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; $('bInstall').hidden = false; });
  $('bInstall').onclick = async () => { if (!installEv) return; installEv.prompt(); try { await installEv.userChoice; } catch (_) {} installEv = null; $('bInstall').hidden = true; };
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !/claude\.(ai|site)|claudeusercontent/.test(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  /* ---------- botões das telas ---------- */
  $('bPlay').onclick = () => { Audio.init(); Audio.S.click(); intro(Math.min(S.unlocked, 10) - 1); };
  $('bHelp').onclick = () => { Audio.init(); Audio.S.click(); UI.show('sHelp'); };
  document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => { Audio.S.click(); titleScreen(); }));
  $('bStart').onclick = () => start();
  $('bPause').onclick = () => pause();
  $('bResume').onclick = () => resume();
  $('bRestart').onclick = () => { abandon(); start(); };
  $('bQuit').onclick = () => { abandon(); titleScreen(); };
  $('bSound').onclick = toggleSound;
  $('tSound').onclick = toggleSound; $('tSound2').onclick = toggleSound;
  $('tVib').onclick = toggleVib; $('tVib2').onclick = toggleVib;
  $('bNext').onclick = () => { Audio.S.click(); intro(idx + 1); };
  $('fnMenu').onclick = () => titleScreen();
  $('fnAgain').onclick = () => confirmBox('Jogar de novo?', 'O saldo, os níveis e as ferramentas voltam ao começo. O recorde fica guardado.', () => { S = Store.reset(); titleScreen(); });
  $('bReset').onclick = () => confirmBox('Recomeçar do zero?', 'Você perde o saldo, os níveis liberados e as ferramentas. Personagem, recordes e resultados ficam guardados.', () => { S = Store.reset(); titleScreen(); });

  // texto de ajuda e ícones
  $('helpShop').innerHTML = SHOP.map(p => `<li><span class="ico">${Art.ICONS[p.id]}</span><span><b>${p.name}:</b> ${p.desc}</span></li>`).join('');
  UI.icons();

  // estado guardado entre versões publicadas do artefato
  function boot(data) {
    if (data && data.save) { Store.restore(data.save); S = Store.load(); }
    window.claude?.hot?.snapshot?.(() => ({ save: S }));
    resize();
    syncToggles();
    titleScreen();
    requestAnimationFrame(frame);
  }
  const go = () => window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
  Art.load(() => { document.body.classList.remove('loading'); UI.legend($('legend')); UI.icons(); go(); });

  // ganchos de teste
  CR.debug = { get eng() { return eng; }, get S() { return S; }, get mode() { return mode; }, intro, start, shopScreen, finish, view };
})();
