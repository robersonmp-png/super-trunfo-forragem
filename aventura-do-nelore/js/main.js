// main.js: telas, fluxo entre fases, HUD, tutorial e o laço principal do jogo.
import { PHASES, ITEMS, CAPS, STEP, ENEMIES } from './config.js';
import { Game } from './core.js';
import { Renderer } from './render.js';
import { loadSprites, itemIconURL } from './art.js';
import { Input } from './input.js';
import * as audio from './audio.js';
import * as store from './storage.js';

const $ = s => document.querySelector(s);
const save = store.load();
const input = new Input();
const renderer = new Renderer($('#cv'));
let game = null;
let mode = 'menu';            // menu | intro | play | pause | result | over | end
let carryLives = 3;
let tut = null;               // passo do tutorial
let lastToast = 0;

// ---------- telas ----------
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  document.body.classList.toggle('menu', ['sTitle', 'sSelect', 'sHelp', 'sSettings', 'sEnd'].includes(id) && !game);
}
let backTo = 'sTitle';
function openSub(id, from) { backTo = from; show(id); audio.play('click'); }
document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => { audio.play('click'); show(backTo); if (backTo === 'sPause') mode = 'pause'; }));

function toast(text, ms = 2200) {
  const t = $('#toast'); t.textContent = text; t.classList.add('on');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms);
}
function vibrate(p) { if (save.settings.vib && navigator.vibrate) try { navigator.vibrate(p); } catch { /* ignora */ } }

function refreshTitle() {
  const best = Object.values(save.best).reduce((a, b) => a + b.score, 0);
  const stars = Object.values(save.best).reduce((a, b) => a + b.stars, 0);
  $('#titleRec').textContent = best ? `Recorde somado: ${best.toLocaleString('pt-BR')} pts · ${stars} de 18 estrelas` : 'Seis fases te esperam na fazenda!';
  $('#bPlay').textContent = save.unlocked > 1 || save.best[1] ? `Jogar (Fase ${nextPhaseToPlay() + 1})` : 'Jogar';
}
function nextPhaseToPlay() {
  for (let i = 0; i < PHASES.length; i++) if (!save.best[PHASES[i].id] && i < save.unlocked) return i;
  return Math.min(save.unlocked, PHASES.length) - 1;
}

const ENEMY_IMG = { cigarra: 'img/cigarra.png', fogo: 'img/fogo.png', carroca: 'img/carroca.png', rato: 'img/rato.png', onca: 'img/onca.png', minotauro: 'img/minotauro.png' };
function buildSelect() {
  const box = $('#phaseList'); box.innerHTML = '';
  PHASES.forEach((ph, i) => {
    const b = document.createElement('button');
    const locked = i + 1 > save.unlocked;
    const best = save.best[ph.id];
    b.className = 'ph' + (locked ? ' locked' : '');
    b.style.background = `linear-gradient(160deg, ${ph.bg}, ${shadeHex(ph.bg, -0.35)})`;
    const st = best ? best.stars : 0;
    b.innerHTML = `<small>Fase ${ph.id}</small><b>${ph.name}</b><img src="${ENEMY_IMG[ph.enemy]}" alt=""><span class="st">${'★'.repeat(st)}<span class="off">${'★'.repeat(3 - st)}</span></span><span class="sc">${best ? 'Recorde ' + best.score.toLocaleString('pt-BR') : locked ? 'Bloqueada' : 'Nova!'}</span>`;
    b.disabled = locked;
    b.addEventListener('click', () => { audio.play('click'); carryLives = 3; startPhase(i); });
    box.appendChild(b);
  });
}
function shadeHex(hex, f) { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * (1 + f))); return `rgb(${c.join(',')})`; }

function buildHelp() {
  const box = $('#itemList'); box.innerHTML = '';
  for (const [k, it] of Object.entries(ITEMS)) {
    const d = document.createElement('div');
    d.innerHTML = `<img src="${itemIconURL(k, 64)}" alt=""><span><b>${it.name}</b>${it.short}</span>`;
    box.appendChild(d);
  }
}

function refreshSettings() {
  const s = save.settings;
  const set = (id, on, txt) => { const b = $(id); b.textContent = txt + (on ? ': ligado' : ': desligado'); b.classList.toggle('off', !on); };
  set('#tSfx', s.sfx, '🔊 Efeitos sonoros');
  set('#tMusic', s.music, '🎵 Música');
  set('#tVib', s.vib, '📳 Vibração');
  $('#tCtrl').textContent = '🕹️ Controle: ' + (s.controls === 'joystick' ? 'joystick (arrastar)' : 'setas (tocar)');
  $('#tTut').textContent = s.tutorialDone ? '🎓 Rever o tutorial na Fase 1' : '🎓 Tutorial na Fase 1: ativo';
  const on = s.sfx || s.music;
  $('#bSound').innerHTML = on ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8c1.5 1.2 1.5 6.8 0 8M18.5 5.5c3 2.5 3 10.5 0 13" stroke="#fff6e0" stroke-width="2" fill="none" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff6e0" stroke-width="2" stroke-linecap="round"/></svg>';
  $('#bPSound').textContent = on ? '🔊 Som: ligado' : '🔇 Som: desligado';
  audio.setSfx(s.sfx); audio.setMusic(s.music);
  input.setMode(s.controls);
}

// ---------- botões das telas ----------
$('#bPlay').addEventListener('click', () => { audio.unlock(); audio.play('click'); carryLives = 3; startPhase(nextPhaseToPlay()); });
$('#bSelect').addEventListener('click', () => { buildSelect(); openSub('sSelect', 'sTitle'); });
$('#bHelp').addEventListener('click', () => openSub('sHelp', 'sTitle'));
$('#bSettings').addEventListener('click', () => { refreshSettings(); openSub('sSettings', 'sTitle'); });
$('#tSfx').addEventListener('click', () => { save.settings.sfx = !save.settings.sfx; store.save(save); refreshSettings(); audio.play('click'); });
$('#tMusic').addEventListener('click', () => { save.settings.music = !save.settings.music; store.save(save); refreshSettings(); if (save.settings.music) audio.startMusic('menu'); });
$('#tVib').addEventListener('click', () => { save.settings.vib = !save.settings.vib; store.save(save); refreshSettings(); vibrate(40); });
$('#tCtrl').addEventListener('click', () => { save.settings.controls = save.settings.controls === 'joystick' ? 'dpad' : 'joystick'; store.save(save); refreshSettings(); });
$('#tTut').addEventListener('click', () => { save.settings.tutorialDone = false; store.save(save); refreshSettings(); toast('O tutorial vai aparecer na Fase 1'); });
$('#bReset').addEventListener('click', e => { // confirma com um segundo toque (sem janela do navegador)
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Toque de novo para apagar tudo'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Apagar progresso e recordes'; }, 3500); return; }
  delete b.dataset.armed; b.textContent = 'Apagar progresso e recordes';
  const s = store.reset(); Object.assign(save, s); refreshSettings(); refreshTitle(); toast('Progresso apagado');
});
const toggleSound = () => { const on = !(save.settings.sfx || save.settings.music); save.settings.sfx = on; save.settings.music = on; store.save(save); refreshSettings(); };
$('#bSound').addEventListener('click', toggleSound);
$('#bPSound').addEventListener('click', toggleSound);
$('#bPause').addEventListener('click', () => pause());
$('#bResume').addEventListener('click', () => resume());
$('#bRestart').addEventListener('click', () => { audio.play('click'); game.restart(); afterRestart(); resume(); });
$('#bPHelp').addEventListener('click', () => openSub('sHelp', 'sPause'));
$('#bQuit').addEventListener('click', () => toMenu());
$('#bNext').addEventListener('click', () => { audio.play('click'); const n = game.phaseIndex + 1; if (n >= PHASES.length) showEnd(); else startPhase(n); });
$('#bAgain').addEventListener('click', () => { audio.play('click'); carryLives = Math.max(3, carryLives); startPhase(game.phaseIndex); });
$('#bMenu').addEventListener('click', () => toMenu());
$('#bRetry').addEventListener('click', () => { carryLives = 3; startPhase(game.phaseIndex); });
$('#bOverMenu').addEventListener('click', () => toMenu());
$('#bEndMenu').addEventListener('click', () => toMenu());
$('#sIntro').addEventListener('click', () => beginPlay());

function toMenu() {
  audio.play('click');
  game = null; mode = 'menu'; tut = null; $('#tutorial').hidden = true;
  refreshTitle(); show('sTitle'); audio.startMusic('menu');
}

function pause() {
  if (mode !== 'play') return;
  mode = 'pause'; input.clear(); refreshSettings(); show('sPause'); audio.play('click');
}
function resume() { if (!game) return; mode = 'play'; show(null); audio.resumeAudio(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pauseAudio(); } else audio.resumeAudio(); });
window.addEventListener('keydown', e => { if (e.code === 'KeyP' || e.code === 'Escape') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); } });

// ---------- fases ----------
function startPhase(i) {
  audio.unlock();
  const seed = (Math.random() * 1e9) | 0;
  game = new Game(i, seed, { lives: carryLives });
  window.__nelore.game = game;
  const ph = PHASES[i];
  if (i === 0 && !save.settings.tutorialDone) { tut = { step: 0, t: 0, moved: 0 }; for (const e of game.enemies) e.wait += 8; }
  else tut = null;
  $('#iNum').textContent = ph.boss ? 'Fase final' : 'Fase ' + ph.id;
  $('#iName').textContent = ph.name;
  $('#iEnemy').src = ENEMY_IMG[ph.enemy];
  $('#iGoal').textContent = ph.goal;
  $('#bossBar').hidden = !ph.boss;
  mode = 'intro'; input.clear();
  document.body.classList.remove('menu');
  show('sIntro');
  layout();
  renderer.prepare(game); renderer.snapCamera(game);
  updateHud(true);
  audio.startMusic(ph.key);
  clearTimeout(startPhase._h);
  startPhase._h = setTimeout(() => { if (mode === 'intro') beginPlay(); }, 2600);
}
function beginPlay() { if (mode !== 'intro') return; mode = 'play'; show(null); input.clear(); if (tut) tutorialShow(); }
function afterRestart() { renderer.prepare(game); renderer.snapCamera(game); if (tut) for (const e of game.enemies) e.wait += 2; updateHud(true); }

// ---------- tutorial rápido (Fase 1) ----------
const TUT = [
  { icon: '👆', text: 'Arraste o dedo no lado esquerdo para andar' },
  { icon: '💩', text: 'Toque no botão PLACA para soltar uma placa explosiva' },
  { icon: '🏃', text: 'Saia de perto! Ela explode em cruz' },
  { icon: '🌿', text: 'Blocos quebram e podem esconder artefatos e a porteira' },
  { icon: '🦗', text: 'Elimine todas as cigarrinhas e entre na porteira' },
];
function tutorialShow() {
  if (!tut) return;
  const s = TUT[tut.step];
  if (!s) { $('#tutorial').hidden = true; return; }
  $('#tIcon').textContent = s.icon; $('#tText').textContent = s.text;
  $('#tutorial').hidden = false;
  if (matchMedia('(hover: hover)').matches && tut.step === 0) $('#tText').textContent = 'Use as setas (ou arraste no lado esquerdo) para andar';
  if (matchMedia('(hover: hover)').matches && tut.step === 1) $('#tText').textContent = 'Aperte Espaço (ou o botão PLACA) para soltar uma placa';
}
function tutorialNext() { tut.step++; tut.t = 0; if (tut.step >= TUT.length) { save.settings.tutorialDone = true; store.save(save); $('#tutorial').hidden = true; tut = null; return; } tutorialShow(); }
function tutorialUpdate(dt, events) {
  if (!tut) return;
  tut.t += dt;
  const ev = n => events.some(e => e.type === n);
  switch (tut.step) {
    case 0: if (game.player.moving) tut.moved += dt; if (tut.moved > 0.6) tutorialNext(); break;
    case 1: if (ev('place')) tutorialNext(); break;
    case 2: if (ev('explode')) tutorialNext(); break;
    case 3: if (tut.t > 4 || ev('pickup')) tutorialNext(); break;
    case 4: if (tut.t > 4.5) tutorialNext(); break;
  }
}

// ---------- HUD ----------
let hudCache = {};
function updateHud(force) {
  const g = game, p = g.player, ph = g.phase;
  const set = (id, v) => { if (force || hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } };
  set('#hPhaseN', ph.boss ? 'Fase 6 · Final' : 'Fase ' + ph.id);
  set('#hPhase', ph.name.replace('Batalha Final: ', ''));
  set('#hLives', String(g.lives));
  set('#hScore', g.score.toLocaleString('pt-BR'));
  const boss = g.boss;
  if (boss) {
    set('#pText', `Minotauro: ${Math.max(0, boss.hp)}/${boss.maxHp} · Etapa ${boss.stage + 1}/3`);
    $('#bossFill').style.width = (100 * Math.max(0, boss.hp) / boss.maxHp) + '%';
  } else {
    const dead = g.enemies.filter(e => !e.alive).length;
    set('#pText', g.exitOpen ? 'Porteira aberta!' : dead === g.totalEnemies ? 'Ache a porteira!' : `${ENEMIES[ph.enemy].plural}: ${dead}/${g.totalEnemies}`);
  }
  $('#pFill').style.width = (g.progress * 100) + '%';
  const pw = [
    ['bomb', p.bombs, CAPS.bombs], ['fire', p.range, CAPS.range], ['speed', p.speed, CAPS.speed],
    ['kick', p.kick, 1], ['shield', p.shield, 1], ['detonator', p.detonator, 1], ['giant', p.giant, CAPS.giant],
  ];
  const sig = pw.map(x => x[1]).join(',');
  if (force || hudCache.pw !== sig) {
    const old = (hudCache.pw || '').split(',');
    hudCache.pw = sig;
    $('#powers').innerHTML = pw.filter(([k, v]) => v > 0 || k === 'bomb' || k === 'fire').map(([k, v, m], i) =>
      `<span class="pw ${v >= m ? 'max' : ''} ${old[i] !== undefined && +old[i] < v ? 'pop' : ''}" title="${ITEMS[k].name}"><img src="${itemIconURL(k, 40)}" alt="">${['kick', 'shield', 'detonator'].includes(k) ? '' : v}</span>`).join('');
    $('#bKick').hidden = !p.kick;
    $('#bDet').hidden = !p.detonator;
    $('#bGiant').hidden = !p.giant;
    $('#giantN').textContent = p.giant;
  }
  const active = g.bombs.length;
  $('#bBomb').classList.toggle('empty', active >= p.bombs);
}

// ---------- eventos do jogo -> som, tela e vibração ----------
function handleEvents(events) {
  for (const e of events) {
    switch (e.type) {
      case 'place': audio.play('place'); break;
      case 'explode': audio.play('explode', { giant: e.giant }); vibrate(e.giant ? 60 : 25); break;
      case 'block': audio.play('block'); break;
      case 'kick': audio.play('kick'); break;
      case 'bombstop': audio.play('bombstop'); break;
      case 'pickup': audio.play('pickup'); toast(`${ITEMS[e.item].name}${e.gained ? '' : ' (já no máximo)'}`, 1500); break;
      case 'kill': audio.play('kill'); break;
      case 'death': audio.play('death'); vibrate([80, 60, 120]); break;
      case 'shield': audio.play('shield'); toast('O escudo protegeu o Nelore!', 1500); vibrate(50); break;
      case 'nobomb': audio.play('nobomb'); if (performance.now() - lastToast > 2500) { lastToast = performance.now(); toast('Todas as placas já estão no chão', 1300); } break;
      case 'exitfound': audio.play('exitfound'); if (game.enemies.some(x => x.alive)) toast('Achou a porteira! Elimine todos os inimigos para abri-la', 2400); break;
      case 'exitopen': audio.play('exitopen'); toast('Porteira aberta! Vá até ela', 2200); break;
      case 'findexit': audio.play('findexit'); toast('Todos eliminados! A porteira está escondida num bloco', 2600); break;
      case 'allclear': audio.play('allclear'); break;
      case 'pounce': audio.play('pounce'); break;
      case 'bosswarn': audio.play('bosswarn'); break;
      case 'bosscharge': audio.play('bosscharge'); vibrate(30); break;
      case 'bossstun': audio.play('bossstun'); vibrate(40); break;
      case 'bosshit': audio.play('bosshit'); break;
      case 'bossstage': audio.play('bossstage'); toast(e.stage === 1 ? 'O Minotauro ficou furioso! Agora ele quebra os fardos' : 'Última etapa! Ele chama bonecos de fogo', 2600); vibrate(120); break;
      case 'bossdown': audio.play('bossdown'); vibrate([100, 80, 200]); break;
      case 'summon': audio.play('summon'); break;
      case 'detonate': audio.play('detonate'); break;
      case 'cleared': audio.play('win'); break;
    }
  }
}

function onDead() {
  carryLives = game.lives;
  if (game.lives > 0) {
    toast(`Ops! Restam ${game.lives} ${game.lives === 1 ? 'vida' : 'vidas'}`, 1600);
    game.restart(); afterRestart();
  } else {
    mode = 'over'; show('sOver'); audio.stopMusic();
  }
}

function onComplete() {
  const r = game.result;
  carryLives = game.lives;
  const isRec = store.record(save, game.phase.id, r);
  mode = 'result';
  $('#rTitle').textContent = game.phase.boss ? 'Minotauro derrotado!' : 'Fase concluída!';
  const rows = [['Pontos da fase', r.base], ['Bônus de tempo', r.timeBonus], ['Bônus de artefatos', r.itemBonus], ['Fase concluída', r.clear]];
  $('#rTable').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${b.toLocaleString('pt-BR')}</td></tr>`).join('') + `<tr class="tot"><td>Total</td><td>${r.total.toLocaleString('pt-BR')}</td></tr>`;
  const st = [...document.querySelectorAll('#rStars i')];
  st.forEach(s => s.classList.remove('on'));
  st.forEach((s, i) => { if (i < r.stars) setTimeout(() => { s.classList.add('on'); audio.play('star', { i }); }, 350 + i * 380); });
  $('#rRec').hidden = !isRec;
  const mm = Math.floor(r.time / 60), ss = String(Math.floor(r.time % 60)).padStart(2, '0');
  $('#rHint').textContent = `Tempo ${mm}:${ss} (meta ${Math.floor(game.phase.par / 60)}:${String(game.phase.par % 60).padStart(2, '0')}). ` + (r.stars < 3 ? '3 estrelas: termine dentro da meta sem perder vida.' : 'Perfeito!');
  $('#bNext').textContent = game.phase.boss ? 'Ver o final' : 'Próxima fase';
  show('sResult');
}

function showEnd() {
  mode = 'end'; show('sEnd');
  const total = Object.values(save.best).reduce((a, b) => a + b.score, 0);
  $('#eTotal').textContent = `Pontuação somada das fases: ${total.toLocaleString('pt-BR')}`;
  audio.play('win'); confetti();
}

function confetti() {
  const c = $('#confetti'), g = c.getContext('2d');
  c.width = c.offsetWidth; c.height = c.offsetHeight;
  const bits = Array.from({ length: 90 }, () => ({ x: Math.random() * c.width, y: -Math.random() * c.height, v: 60 + Math.random() * 120, r: Math.random() * 6, c: ['#ffd23a', '#e0502a', '#4fae3a', '#2f80c9', '#e83f7a'][Math.floor(Math.random() * 5)], a: Math.random() * 6 }));
  let last = performance.now();
  const tick = now => {
    if (mode !== 'end') return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.clearRect(0, 0, c.width, c.height);
    for (const b of bits) { b.y += b.v * dt; b.a += dt * 5; if (b.y > c.height) b.y = -10; g.save(); g.translate(b.x + Math.sin(b.a) * 10, b.y); g.rotate(b.a); g.fillStyle = b.c; g.fillRect(-4, -2.5, 8 + b.r, 5); g.restore(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- laço principal (passo fixo de 1/60 s) ----------
let acc = 0, lastT = performance.now();
const fps = { frames: 0, t: 0, value: 60, worst: 0 };
window.__nelore = { game: null, fps, auto: null, startPhase: (i, lives = 3) => { carryLives = lives; startPhase(i); beginPlay(); }, input, save };

function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  fps.frames++; fps.t += dt; fps.worst = Math.max(fps.worst, dt);
  if (fps.t >= 1) { fps.value = fps.frames / fps.t; fps.frames = 0; fps.t = 0; }
  if (game && (mode === 'play' || mode === 'intro')) {
    if (mode === 'play') {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6) {
        const inp = window.__nelore.auto ? window.__nelore.auto(game) : input.read();
        game.step(STEP, inp);
        const evs = game.events; game.events = [];
        renderer.onEvents(evs, game);
        handleEvents(evs);
        tutorialUpdate(STEP, evs);
        acc -= STEP; n++;
        if (game.status === 'dead') { onDead(); break; }
        if (game.status === 'complete') { onComplete(); break; }
      }
      if (n === 6) acc = 0;
      updateHud(false);
    }
    renderer.draw(game, dt);
  }
  requestAnimationFrame(frame);
}

// ---------- layout ----------
function layout() {
  const st = $('#stage');
  renderer.resize(st.clientWidth, st.clientHeight);
}
window.addEventListener('resize', () => { if (game) { layout(); renderer.prepare(game); } });
window.addEventListener('orientationchange', () => setTimeout(() => { if (game) { layout(); renderer.prepare(game); } }, 200));

// ---------- controles ----------
input.bindStick($('#padZone'), $('#stickBase'), $('#stickKnob'));
input.bindDpad([...document.querySelectorAll('.dp')]);
input.bindButton($('#bBomb'), 'bomb');
input.bindButton($('#bKick'), 'kick');
input.bindButton($('#bGiant'), 'giant');
input.bindButton($('#bDet'), 'detonate');
input.onAction = () => audio.unlock();
$('#bKick img').src = itemIconURL('kick', 52);
$('#bGiant img').src = itemIconURL('giant', 52);
$('#bDet img').src = itemIconURL('detonator', 52);
document.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });
document.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// ---------- instalar como app ----------
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('#bInstall').hidden = false; });
$('#bInstall').addEventListener('click', async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $('#bInstall').hidden = true; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- início ----------
loadSprites().then(() => {
  document.body.classList.add('ready');
  buildHelp(); refreshSettings(); refreshTitle();
  show('sTitle');
  requestAnimationFrame(frame);
  document.addEventListener('pointerdown', () => { if (mode === 'menu') audio.startMusic('menu'); }, { once: true });
});
