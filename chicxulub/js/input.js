// input.js: toque (com a tela girada ou não), joystick, botões e teclado.
export const inp = { ax: 0, ay: 0, atk: false, def: false, pod: false };
export const tela = { rot: false, cx: 0, cy: 0, u: 1, W: 960 };
/** Ponto do dedo em unidades do jogo, mesmo com o palco girado 90 graus no celular em pé. */
export function local(e) { const dx = e.clientX - tela.cx, dy = e.clientY - tela.cy; const [x, y] = tela.rot ? [dy, -dx] : [dx, dy]; return { x: x / tela.u + tela.W / 2, y: y / tela.u + 270 }; }
let on = () => {};
export function ouvir(fn) { on = fn; }
export function soltarTudo() { Object.assign(inp, { ax: 0, ay: 0, atk: false, def: false, pod: false }); teclas.clear(); document.querySelectorAll('.bt.on').forEach(b => b.classList.remove('on')); const k = document.getElementById('pino'); if (k) k.style.transform = ''; }
const teclas = new Set(); let ultDir = 0, ultT = 0;
function direcao(d) { // dois toques rápidos para o mesmo lado, ou defesa + direção = esquiva
  const t = performance.now(); if (inp.def || (d === ultDir && t - ultT < 300)) { on('esquiva', d); ultT = 0; } else ultT = t; ultDir = d;
}
export function iniciar(palco, tela2d) {
  // toque no cenário: pulo (Fase 1) e mira (Fase 2)
  let id = null;
  tela2d.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { tela2d.setPointerCapture(id); } catch { /* ponteiro sintético */ } on('toque', local(e)); });
  tela2d.addEventListener('pointermove', e => { if (e.pointerId === id) on('arrasta', local(e)); else if (id === null && e.pointerType === 'mouse') on('paira', local(e)); });
  const fim = c => e => { if (e.pointerId === id) { id = null; on(c ? 'cancela' : 'solta', local(e)); } };
  tela2d.addEventListener('pointerup', fim(false)); tela2d.addEventListener('pointercancel', fim(true));
  // joystick: a base fica fixa, mas o toque vale em toda a área em volta
  const z = document.getElementById('joy'), pino = document.getElementById('pino'); let jid = null, lado = 0;
  const mexe = e => { const r = z.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = e.clientX - cx, dy = e.clientY - cy; if (tela.rot) [dx, dy] = [dy, -dx]; const R = 52 * tela.u, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; pino.style.transform = `translate(${dx * k}px,${dy * k}px)`; inp.ax = Math.max(-1, Math.min(1, dx / R)); inp.ay = Math.max(-1, Math.min(1, dy / R)); const n = Math.abs(inp.ax) > 0.5 ? Math.sign(inp.ax) : 0; if (n && n !== lado) direcao(n); lado = n; };
  z.addEventListener('pointerdown', e => { if (jid !== null) return; jid = e.pointerId; try { z.setPointerCapture(jid); } catch { /* ok */ } lado = 0; mexe(e); });
  z.addEventListener('pointermove', e => { if (e.pointerId === jid) mexe(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, e => { if (e.pointerId === jid) { jid = null; lado = 0; inp.ax = inp.ay = 0; pino.style.transform = ''; } });
  // botões de ação
  document.querySelectorAll('.bt[data-a]').forEach(b => {
    const a = b.dataset.a; let bid = null;
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (bid !== null) return; bid = e.pointerId; try { b.setPointerCapture(bid); } catch { /* ok */ } b.classList.add('on'); if (a in inp) inp[a] = true; on(a, true); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { if (e.pointerId !== bid) return; bid = null; b.classList.remove('on'); if (a in inp) inp[a] = false; on(a, false); });
  });
  palco.addEventListener('contextmenu', e => e.preventDefault());
  // teclado
  const M = { ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir', ArrowUp: 'pulo', KeyW: 'pulo', Space: 'pulo', KeyJ: 'atk', KeyK: 'pod', KeyL: 'sup', KeyI: 'def', ShiftLeft: 'def', KeyP: 'pausa', Escape: 'pausa' };
  const eixo = () => { inp.ax = (teclas.has('dir') ? 1 : 0) - (teclas.has('esq') ? 1 : 0); };
  addEventListener('keydown', e => { const a = M[e.code]; if (!a || e.repeat || (e.target.closest && e.target.closest('button') && e.code === 'Space')) return; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); if (teclas.has(a)) return; teclas.add(a); if (a === 'esq' || a === 'dir') { eixo(); direcao(a === 'dir' ? 1 : -1); } else { if (a in inp) inp[a] = true; on(a, true); } });
  addEventListener('keyup', e => { const a = M[e.code]; if (!a || !teclas.delete(a)) return; if (a === 'esq' || a === 'dir') eixo(); else { if (a in inp) inp[a] = false; on(a, false); } });
}
