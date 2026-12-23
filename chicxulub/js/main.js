// main.js: palco, laço principal, telas e passagem entre as fases.
import { NOMES, VH, CREDITO } from './config.js';
import { FX } from './fx.js';
import * as audio from './audio.js';
import { buildAura } from './boss.js';
import { inp, tela, iniciar, ouvir, soltarTudo } from './input.js';
import { ler, gravar } from './storage.js';
import { FaseCorrida, cenarioDevastado } from './view-run.js';
import { FaseDefesa } from './view-defense.js';
import { FaseLuta, cenarioFinal } from './view-fight.js';
import { CENAS, fala, fundoMenu } from './story.js';

const $ = id => document.getElementById(id), palco = $('palco'), cv = $('cv'), c = cv.getContext('2d');
const save = ler(), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const J = { W: 960, img: {}, fx: new FX(), audio, inp, quem: save.quem || 'daniel', tent: 0, vibra: ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* sem vibração */ } }, musica: n => audio.musica(n), super(v, pronta) { $('supF').style.height = `${Math.round(v * 100)}%`; $('bSup').classList.toggle('ok', v >= 1 || pronta); $('supT').textContent = fase === 1 ? (pronta ? 'Atire!' : 'Superpedra') : 'Supremo'; }, fim: terminou };
let nitidez = 1, lento = 0, quadros = 0; // em aparelhos lentos, a resolução do desenho baixa sozinha
let modo = 'carrega', cena = null, fase = 0, jogo = null, pausado = false, t = 0, escala = 1, sel = null, pontos = [...save.pontos];
const FASES = [
  { cls: FaseCorrida, musica: 'corrida', n: 'Fase 1: Sobrevivência', t: 'A corrida dos guerreiros', o: 'Atravesse a terra devastada e chegue ao portal da UFV.', l: ['<b>Toque na tela</b> para pular', '<b>Toque no ar</b> para o pulo duplo', '<b>Gatos, cachorros e galos baixos:</b> pule por cima', '<b>Galos altos:</b> passe por baixo, sem pular'] },
  { cls: FaseDefesa, musica: 'defesa', n: 'Fase 2: Defesa planetária', t: 'Chicxulub', o: 'Proteja o campus da UFV: destrua os asteroides antes que cheguem ao chão.', l: ['<b>Toque</b> no asteroide para atirar', '<b>Arraste</b> para mirar e <b>solte</b> para disparar', '<b>Asteroides grandes</b> pedem mais de uma pedra', '<b>Superpedra:</b> encha a barra e use o botão'] },
  { cls: FaseLuta, musica: 'luta', n: 'Fase 3: Batalha final', t: 'O confronto contra Chiriforinfola', o: 'Zere a barra de vida do chefão. Ele muda de forma duas vezes.', l: ['<b>Ataque:</b> toque para o combo, segure para o golpe carregado', '<b>Poder:</b> toque para a rajada, segure para o especial', '<b>Defesa:</b> segure para bloquear', '<b>Esquiva:</b> dois toques rápidos no joystick para o lado', '<b>Supremo:</b> use com a energia cheia', '<b>Esfera rosa:</b> acerte um golpe nela para rebater'] },
];

// ---------- palco ----------
function ajustar() {
  const vw = innerWidth, vh = innerHeight, toque = matchMedia('(pointer: coarse)').matches; tela.rot = toque && vh > vw * 1.02; const L = tela.rot ? vh : vw, S = tela.rot ? vw : vh, h = Math.min(S, L / 1.5), w = Math.min(L, h * 2.25), u = h / VH;
  Object.assign(tela, { cx: vw / 2, cy: vh / 2, u, W: w / u }); const mudou = Math.abs(J.W - tela.W) > 4; J.W = tela.W; palco.style.cssText = `width:${w}px;height:${h}px;transform:translate(-50%,-50%)${tela.rot ? ' rotate(90deg)' : ''};--u:${u}px`;
  const dpr = Math.min(devicePixelRatio || 1, 2.5), alt = Math.min(h * dpr, 1080) * nitidez; escala = alt / VH; cv.width = Math.round(J.W * escala); cv.height = Math.round(alt); if (mudou && jogo && fase === 1 && jogo.s) { const s = jogo.s, k = J.W / s.W; s.px *= k; s.W = J.W; s.ast.forEach(a => a.x *= k); }
}
addEventListener('resize', ajustar); addEventListener('orientationchange', () => setTimeout(ajustar, 250));
const TELAS = ['menu', 'escolha', 'cartao', 'pausa', 'perdeu', 'fim', 'info', 'ajustes', 'hist'];
function mostrar(id) { for (const n of TELAS) $(n).hidden = n !== id; }
function controles(on) { $('luta').hidden = !(on && fase === 2); const s = $('bSup'); s.hidden = !(on && fase > 0); s.classList.toggle('f2', fase === 1); $('bPausa').hidden = !on; if (!on) soltarTudo(); }
function guarda() { Object.assign(save, { quem: J.quem, pontos }); gravar(save); }

// ---------- telas ----------
function menu() { modo = 'menu'; jogo = null; cena = null; pausado = false; J.fx.clear(); controles(false); mostrar('menu'); audio.musica('menu'); const k = save.quem && save.fase > 0; $('bCont').hidden = !k; if (k) $('bCont').textContent = `Continuar: fase ${save.fase + 1} com ${NOMES[save.quem]}`; $('rec').textContent = save.recorde ? `Recorde: ${save.recorde.toLocaleString('pt-BR')} pontos` : ''; }
function contar(nome, depois) { modo = 'cena'; jogo = null; J.fx.clear(); controles(false); cena = { d: CENAS[nome], i: -1, f: 0, depois, nome }; mostrar('hist'); audio.musica(cena.d.musica); proxima(); }
function proxima() { const q = cena; if (!q) return; q.i++; q.f = 0; if (q.i >= q.d.falas.length) { cena = null; q.depois(); return; } const f = q.d.falas[q.i]; $('fala').hidden = !f.t; $('quem').textContent = f.t && f.quem ? fala(f, J.quem) : ''; q.txt = f.t; q.n = calmo ? f.t.length : 0; $('txt').textContent = calmo ? f.t : ''; if (f.som) audio.tocar(f.som); if (q.d.evento) q.d.evento(J, q.i); }
function tocarCena() { if (!cena) return; if (cena.n < cena.txt.length) { cena.n = cena.txt.length; $('txt').textContent = cena.txt; return; } audio.tocar('clique'); proxima(); }
function escolher() { modo = 'escolha'; sel = null; J.fx.clear(); controles(false); mostrar('escolha'); audio.musica('menu'); marca(); }
function marca() { document.querySelectorAll('.per').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.q === sel))); const v = $('bVai'); v.disabled = !sel; v.textContent = sel ? `Começar com ${NOMES[sel]}` : 'Escolha acima'; }
function abrirFase(n) { fase = n; cena = null; J.fx.clear(); jogo = new FASES[n].cls(J); modo = 'cartao'; controles(false); const f = FASES[n]; $('cN').textContent = f.n; $('cT').textContent = f.t; $('cO').textContent = f.o; $('cL').innerHTML = f.l.map(x => `<li>${x}</li>`).join(''); mostrar('cartao'); audio.musica(f.musica); }
function comecar() { modo = 'jogo'; pausado = false; mostrar(null); controles(true); audio.musica(FASES[fase].musica); }
function recomecar() { abrirFase(fase); comecar(); }
function terminou(venceu, pts) {
  controles(false); if (!venceu) { modo = 'perdeu'; J.tent++; $('dT').textContent = ['Que tropeço!', 'A Terra foi atingida', 'Não foi desta vez'][fase]; $('dP').textContent = ['Respire fundo e tente a corrida de novo.', 'Mire primeiro nos asteroides mais baixos.', 'Defenda quando ele brilhar em vermelho. Na próxima, os golpes dele vêm mais fracos.'][fase]; mostrar('perdeu'); return; }
  pontos[fase] = pts; J.tent = 0; if (fase < 2) save.fase = Math.max(save.fase, fase + 1); else { save.fase = 0; save.venceu = true; const total = pontos.reduce((a, b) => a + b, 0); save.novo = total > save.recorde; save.recorde = Math.max(save.recorde, total); } guarda();
  if (fase === 0) contar('depois1', () => abrirFase(1)); else if (fase === 1) contar('depois2', () => abrirFase(2)); else contar('final', encerrar);
}
function encerrar() { modo = 'fim'; cena = { d: CENAS.final, i: 0, f: 7, fixo: true }; const total = pontos.reduce((a, b) => a + b, 0); $('fP').textContent = 'Daniel e Aline venceram Chiriforinfola e salvaram a Terra. Agora, cuidar do planeta é missão de todos nós.'; $('fS').textContent = `${total.toLocaleString('pt-BR')} pontos${save.novo ? '. Novo recorde!' : `. Recorde: ${save.recorde.toLocaleString('pt-BR')}`}`; mostrar('fim'); audio.tocar('vitoria'); }
function pausar(v) { if (modo !== 'jogo' || pausado === v) return; pausado = v; soltarTudo(); mostrar(v ? 'pausa' : null); controles(!v); }
let voltaInfo = 'menu';
function info(tp) { voltaInfo = modo === 'fim' ? 'fim' : 'menu'; const el = $('iC'); el.className = tp === 'cred' ? 'meio' : ''; $('iT').textContent = tp === 'cred' ? 'Créditos' : 'Como jogar'; el.innerHTML = tp === 'cred' ? '<p><b>Chicxulub e a Ameaça de Chiriforinfola</b></p><p>' + CREDITO + '</p><p>Estrelando: Daniel, Aline e Chiriforinfola</p><p>Cenário da Fase 2: Universidade Federal de Viçosa (UFV)</p><p>Programação, animação, sons e trilhas: feitos com Claude</p><p>Homenagem aos clássicos jogos de corrida, de defesa e de luta. Projeto de fã, sem ligação com as marcas que o inspiraram.</p>' : FASES.map(f => `<p><b>${f.n}.</b> ${f.l.map(x => x.replace(/<\/?b>/g, '')).join('. ')}.</p>`).join('') + '<p><b>No computador:</b> setas ou A e D para andar, espaço para pular, J ataque, K poder, I defesa, L supremo, P pausa.</p>'; mostrar('info'); }
// ajustes: som, música e tela inteira, no menu e na pausa
const cheia = () => !!(document.fullscreenElement || document.webkitFullscreenElement), podeCheia = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
function rotulos() { for (const [id, v] of [['aSom', save.som], ['aMus', save.musica], ['aCheia', cheia()]]) { const b = $(id); b.setAttribute('aria-checked', String(v)); b.querySelector('b').textContent = v ? 'ligado' : 'desligado'; } $('aMus').querySelector('b').textContent = save.musica ? 'ligada' : 'desligada'; $('aCheia').querySelector('b').textContent = cheia() ? 'ligada' : 'desligada'; $('aCheia').disabled = !podeCheia; $('aNota').hidden = podeCheia; audio.opcoes(save.som, save.musica); }
function ajustes() { rotulos(); mostrar('ajustes'); }
function nova() { pontos = [0, 0, 0]; J.tent = 0; escolher(); }

const clique = (id, fn) => $(id).addEventListener('click', () => { audio.destravar(); audio.tocar('clique'); fn(); });
clique('bJogar', () => contar('abertura', () => contar('titulo', nova))); clique('bCont', () => { J.quem = save.quem; J.tent = 0; pontos = [...save.pontos]; abrirFase(save.fase); }); clique('bComo', () => info('como')); clique('fCred', () => info('cred')); clique('iOk', () => mostrar(voltaInfo));
clique('bAj', ajustes); clique('pAj', ajustes); clique('aOk', () => mostrar(modo === 'jogo' ? 'pausa' : 'menu'));
clique('aSom', () => { save.som = !save.som; rotulos(); gravar(save); audio.tocar('clique'); }); clique('aMus', () => { save.musica = !save.musica; rotulos(); gravar(save); });
clique('aCheia', async () => { const d = document, r = d.documentElement; try { if (cheia()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { await (r.requestFullscreen || r.webkitRequestFullscreen).call(r); await screen.orientation?.lock?.('landscape'); } } catch { /* sem trava de orientação: o jogo segue */ } rotulos(); });
for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { rotulos(); ajustar(); });
$('bAvanca').addEventListener('click', () => { audio.destravar(); tocarCena(); });
clique('bPular', () => { if (!cena) return; const d = cena.depois; cena = null; d(); });
document.querySelectorAll('.per').forEach(b => b.addEventListener('click', () => { sel = b.dataset.q; audio.tocar('pulo2'); marca(); }));
clique('bVoltaE', menu); clique('bVai', () => { if (!sel) return; J.quem = sel; save.fase = 0; save.pontos = pontos = [0, 0, 0]; guarda(); abrirFase(0); });
clique('bIni', comecar); clique('bPausa', () => pausar(true)); clique('pCont', () => pausar(false)); clique('pRec', recomecar); clique('pMenu', menu); clique('dRec', recomecar); clique('dMenu', menu); clique('fNovo', nova); clique('fMenu', menu);
ouvir((a, v) => { if (a === 'pausa' && v) return pausar(!pausado); if (modo !== 'jogo' || pausado || !jogo) return; audio.destravar(); if (['toque', 'arrasta', 'solta', 'paira', 'cancela'].includes(a)) jogo[a]?.(v); else jogo.acao?.(a, v); });
iniciar(palco, cv);
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(true); audio.suspender(); } else audio.destravar(); });
addEventListener('blur', () => soltarTudo());

// ---------- laço ----------
let ant = 0, acc = 0; const PASSO = 1 / 60;
function passo(dt) {
  t += dt;
  if (modo === 'cena' && cena) { cena.f += dt; if (cena.n < cena.txt.length) { cena.n = Math.min(cena.txt.length, cena.n + dt * 48); $('txt').textContent = cena.txt.slice(0, Math.floor(cena.n)); } if (cena.f > cena.d.falas[cena.i].s) proxima(); } else if (modo === 'fim' && cena) cena.f += dt;
  if ((modo === 'jogo' && !pausado) && jogo) { jogo.update(dt); if (jogo && jogo.s.estado !== 'jogo' && jogo.s.estado !== 'intro' && !$('bPausa').hidden) controles(false); } if (!pausado) J.fx.update(dt);
}
function desenhar() {
  c.setTransform(escala, 0, 0, escala, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; const [ox, oy] = calmo ? [0, 0] : J.fx.offset(); c.save(); if (ox || oy) { const k = 1.03; c.translate(J.W / 2 + ox, 270 + oy); c.scale(k, k); c.translate(-J.W / 2, -270); }
  if (modo === 'menu' || modo === 'escolha') { fundoMenu(c, J, t, modo, sel); } else if (cena) { cena.d.draw(c, J, cena.i, cena.f, t); J.fx.draw(c); } else if (jogo) jogo.draw(c); c.restore(); J.fx.overlay(c, J.W, 540);
}
function quadro(ts) { requestAnimationFrame(quadro); const d = Math.min(0.1, (ts - ant) / 1000 || 0); ant = ts; if (window.__gi.parado) return; if (d < 0.1 && !document.hidden) { quadros++; lento += d; if (quadros >= 90) { if (lento / quadros > 0.025 && nitidez > 0.55) { nitidez *= 0.82; ajustar(); } quadros = lento = 0; } } acc += d; let n = 0; while (acc >= PASSO && n++ < 5) { passo(PASSO); acc -= PASSO; } if (n > 5) acc = 0; desenhar(); }

// ---------- carga ----------
ajustar(); rotulos(); $('cred').textContent = CREDITO;
const lista = ['daniel', 'aline', 'cheri', 'cheri_body', 'cheri_tail', 'cheri_arm', 'asteroide', 'terra', 'impacto', 'dinos', 'devastada', 'capa', 'portal', 'ufv', 'final']; let ok = 0;
const carregar = n => new Promise((r, x) => { const i = new Image(); i.onload = () => { J.img[n] = i; $('cg').style.width = `${++ok / lista.length * 100}%`; r(); }; i.onerror = () => x(new Error(`imagem ${n}`)); i.src = `img/${n}.webp`; });
Promise.all(lista.map(carregar)).then(async () => { try { await Promise.race([Promise.all([document.fonts.load('40px Bangers'), document.fonts.load('700 20px "Baloo 2"')]), new Promise(r => setTimeout(r, 2500))]); } catch { /* usa a fonte do aparelho */ } J.img.chefe = { body: J.img.cheri_body, tail: J.img.cheri_tail, arm: J.img.cheri_arm }; buildAura(J.img.cheri); cenarioDevastado(); cenarioFinal(); $('carrega').hidden = true; menu(); requestAnimationFrame(quadro); }).catch(() => { $('carrega').firstElementChild.textContent = 'Não consegui carregar as imagens. Confira a internet e abra de novo.'; });
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
// gancho dos testes
window.__gi = { J, get modo() { return modo; }, get jogo() { return jogo; }, get cena() { return cena; }, get fase() { return fase; }, get pausado() { return pausado; }, passo, desenhar, abrirFase, comecar, contar, menu, parado: false };
