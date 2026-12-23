// audio.js: efeitos e trilhas originais, gerados na hora pelo navegador (Web Audio). Nenhum arquivo de som.
let ctx = null, comp, sfx, mus, noiseBuf, delay;
const op = { som: true, musica: true }, VS = 0.75, VM = 0.36;
function ensure() {
  if (ctx) return ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); comp = ctx.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 5; comp.connect(ctx.destination);
  sfx = ctx.createGain(); sfx.gain.value = op.som ? VS : 0; sfx.connect(comp); mus = ctx.createGain(); mus.gain.value = op.musica ? VM : 0; mus.connect(comp);
  delay = ctx.createDelay(1); delay.delayTime.value = 0.28; const fb = ctx.createGain(); fb.gain.value = 0.32; delay.connect(fb).connect(delay); delay.connect(mus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return ctx;
}
export function destravar() { const c = ensure(); if (c && c.state !== 'running') c.resume().catch(() => {}); }
export function opcoes(som, musica) { op.som = som; op.musica = musica; if (ctx) { sfx.gain.value = som ? VS : 0; mus.gain.value = musica ? VM : 0; } }
export function suspender() { if (ctx && ctx.state === 'running') ctx.suspend(); }
function env(g, t, a, pk, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f, t, d, pk, f2, bus = sfx, a = 0.005, cut = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, a, pk, d);
  let n = o; if (cut) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; n = o.connect(fl); } n.connect(g).connect(bus); o.start(t); o.stop(t + a + d + 0.05); return g;
}
function noise(t, d, pk, type, f1, f2, q = 1, bus = sfx, a = 0.004) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f1, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); const g = ctx.createGain(); env(g, t, a, pk, d); s.connect(fl).connect(g).connect(bus); s.loop = true; s.start(t, Math.random()); s.stop(t + a + d + 0.05); }
function voz(t, d, f0, f1, v0, v1, pk, tipo = 'sawtooth') { // voz sintetizada: fonte + filtro de "boca"
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); f.type = 'bandpass'; f.Q.value = 4; f.frequency.setValueAtTime(v0, t); f.frequency.exponentialRampToValueAtTime(v1, t + d); env(g, t, 0.02, pk, d); o.connect(f).connect(g).connect(sfx); o.start(t); o.stop(t + d + 0.08);
}
const risada = (t, n = 6, tom = 1) => { for (let i = 0; i < n; i++) { const q = t + i * 0.15; voz(q, 0.11, (330 - i * 18) * tom, (230 - i * 14) * tom, 1300, 800, 0.9); osc('square', (165 - i * 9) * tom, q, 0.1, 0.08, 120 * tom, sfx, 0.01, 900); } };
const explode = (t, k = 1) => { noise(t, 0.5 * k, 0.8, 'lowpass', 2600, 110, 0.7); osc('sine', 130, t, 0.4 * k, 0.8, 34); };
export function tocar(n, o = {}) {
  if (!op.som || !ensure() || ctx.state !== 'running') return; const t = ctx.currentTime + 0.004;
  switch (n) {
    case 'clique': osc('triangle', 660, t, 0.06, 0.2, 880); break;
    case 'pulo': osc('triangle', 300, t, 0.16, 0.26, 640); noise(t, 0.1, 0.08, 'highpass', 1800); break;
    case 'pulo2': osc('triangle', 460, t, 0.18, 0.26, 980); noise(t, 0.16, 0.1, 'bandpass', 900, 2600, 2); break;
    case 'chao': noise(t, 0.09, 0.2, 'lowpass', 500, 160); break;
    case 'cristal': osc('sine', 1180 + (o.i || 0) % 5 * 130, t, 0.12, 0.2, 1760); osc('sine', 2360, t + 0.05, 0.16, 0.08); break;
    case 'vida': [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, t + i * 0.07, 0.16, 0.22)); break;
    case 'gato': voz(t, 0.42, 520, 760, 900, 2200, 0.8); break;
    case 'cao': for (const q of [0, 0.16]) { voz(t + q, 0.1, 330, 190, 1100, 600, 1); noise(t + q, 0.06, 0.2, 'bandpass', 900, 500, 1); } break;
    case 'galo': [[0, .12, 620, 700], [.14, .1, 740, 800], [.26, .45, 900, 520]].forEach(([q, d, a, b]) => voz(t + q, d, a, b, 1900, 1300, 0.75)); break;
    case 'dano': osc('square', 230, t, 0.2, 0.2, 80, sfx, 0.004, 1200); noise(t, 0.14, 0.4, 'lowpass', 1600, 200); break;
    case 'tiro': noise(t, 0.1, 0.3, 'bandpass', 2400, 700, 2); osc('triangle', 520, t, 0.1, 0.3, 150); break;
    case 'explosao': explode(t, o.k || 0.8); break;
    case 'racha': noise(t, 0.14, 0.45, 'bandpass', 1300, 420, 1.4); osc('square', 150, t, 0.08, 0.16, 70); break;
    case 'impacto': explode(t, 1.7); osc('sawtooth', 62, t, 0.8, 0.35, 28, sfx, 0.01, 300); break;
    case 'onda': [330, 330, 494].forEach((f, i) => osc('sawtooth', f, t + i * 0.13, 0.16, 0.12, 0, sfx, 0.01, 1800)); break;
    case 'alerta': for (const q of [0, 0.32, 0.64]) osc('sawtooth', 420, t + q, 0.24, 0.18, 300, sfx, 0.02, 1500); break;
    case 'soco': noise(t, 0.08, 0.6, 'lowpass', 1900, 300); osc('sine', 190, t, 0.1, 0.55, 65); break;
    case 'forte': noise(t, 0.2, 0.85, 'lowpass', 3000, 160); osc('sine', 150, t, 0.26, 0.85, 36); osc('square', 90, t, 0.12, 0.2, 40); break;
    case 'vento': noise(t, 0.12, 0.16, 'bandpass', 700, 2400, 2); break;
    case 'dash': noise(t, 0.2, 0.28, 'bandpass', 500, 3600, 2.4); break;
    case 'carrega': osc('sawtooth', 110, t, 0.55, 0.12, 440, sfx, 0.1, 1800); osc('sine', 330, t, 0.55, 0.12, 990, sfx, 0.1); break;
    case 'rajada': osc('sawtooth', 900, t, 0.2, 0.18, 190, sfx, 0.004, 3200); osc('sine', 1300, t, 0.14, 0.18, 300); break;
    case 'especial': osc('sawtooth', 520, t, 0.55, 0.26, 90, sfx, 0.01, 2600); noise(t, 0.5, 0.4, 'bandpass', 2600, 300, 1.2); break;
    case 'supremo': osc('sawtooth', 70, t, 0.95, 0.3, 560, sfx, 0.2, 2200); osc('sine', 220, t, 0.95, 0.26, 1760, sfx, 0.2); explode(t + 0.95, 2.2); osc('sawtooth', 160, t + 0.95, 1.5, 0.26, 110, sfx, 0.02, 1500); noise(t + 0.95, 1.5, 0.4, 'bandpass', 900, 700, 0.8); break;
    case 'defende': osc('triangle', 1250, t, 0.14, 0.28, 720); noise(t, 0.07, 0.24, 'highpass', 3000); break;
    case 'sem': osc('square', 150, t, 0.1, 0.1, 110, sfx, 0.004, 800); break;
    case 'prepara': osc('sawtooth', 190, t, 0.3, 0.13, 300, sfx, 0.05, 1200); break;
    case 'garra': noise(t, 0.16, 0.45, 'bandpass', 3200, 800, 2.4); voz(t, 0.2, 240, 130, 900, 500, 0.7); break;
    case 'bola': osc('square', 700, t, 0.22, 0.12, 170, sfx, 0.004, 2600); osc('sine', 420, t, 0.2, 0.25, 120); break;
    case 'zona': osc('sine', 520, t, 0.35, 0.13, 780); break;
    case 'some': osc('sine', 1500, t, 0.28, 0.22, 240); noise(t, 0.24, 0.12, 'highpass', 3500); break;
    case 'aparece': osc('sine', 240, t, 0.26, 0.24, 1500); break;
    case 'raio': osc('sawtooth', 210, t, 0.9, 0.28, 140, sfx, 0.02, 2200); osc('square', 105, t, 0.9, 0.16, 80, sfx, 0.02, 900); noise(t, 0.9, 0.4, 'bandpass', 1600, 700, 0.8); break;
    case 'cura': [392, 494, 587, 740, 880].forEach((f, i) => osc('sine', f, t + i * 0.18, 0.4, 0.13)); break;
    case 'rugido': voz(t, 1.3, 150, 62, 720, 340, 1.4); osc('sawtooth', 75, t, 1.3, 0.3, 38, sfx, 0.05, 600); noise(t, 1.2, 0.35, 'lowpass', 900, 180); break;
    case 'risada': risada(t, 7, o.tom || 1); break;
    case 'trovao': noise(t, 1.6, 0.6, 'lowpass', 900, 60, 0.6); break;
    case 'vitoria': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { osc('sawtooth', f, t + i * 0.12, 0.2, 0.1, 0, sfx, 0.01, 3000); osc('triangle', f / 2, t + i * 0.12, 0.24, 0.2); }); break;
    case 'derrota': [392, 370, 330, 262].forEach((f, i) => osc('triangle', f, t + i * 0.22, 0.34, 0.24)); break;
    case 'titulo': explode(t, 2); [147, 220, 294].forEach(f => osc('sawtooth', f, t, 1.4, 0.13, 0, sfx, 0.01, 1600)); break;
    case 'transforma': osc('sawtooth', 130, t, 1.1, 0.22, 1040, sfx, 0.3, 2600); explode(t + 1.05, 1.4); break;
  }
}
// ---------- trilhas ----------
const m2f = m => 440 * 2 ** ((m - 69) / 12), MEN = [0, 2, 3, 5, 7, 8, 10], MAI = [0, 2, 4, 5, 7, 9, 11];
const T = { // prog: grau do acorde por compasso; mel: graus em colcheias ('.' = pausa, letras = oitava acima)
  menu: { bpm: 92, root: 50, esc: MEN, prog: [0, 5, 2, 6], mel: '4...2...3.2.0...2...4...6.4.3...', bat: 'epico' },
  historia: { bpm: 70, root: 48, esc: MEN, prog: [0, 5, 3, 4], mel: '4.......2.......5.......4...3...', bat: 'nada' },
  corrida: { bpm: 152, root: 52, esc: MEN, prog: [0, 0, 5, 6], mel: '4.4.6.4.3.4.2.0.2.3.4.a.6...4...', bat: 'corre' },
  defesa: { bpm: 126, root: 50, esc: MEN, prog: [0, 3, 5, 4], mel: '0.2.4...6.4.3...5.4.2.3.4.......', bat: 'marcha' },
  luta: { bpm: 166, root: 45, esc: MEN, prog: [0, 0, 5, 6], mel: 'a.6.4.6.a.b.6...a.6.4.3.2.3.4...', bat: 'rock' },
  furia: { bpm: 180, root: 47, esc: MEN, prog: [0, 5, 0, 4], mel: 'a.a.b.a.6.4.a...c.b.a.6.b.a.6.4.', bat: 'rock' },
  final: { bpm: 84, root: 55, esc: MAI, prog: [0, 4, 5, 3], mel: '4...2.4.6...4...5...4.2.3...1...', bat: 'suave' },
};
let song = null, step = 0, next = 0, timer = null;
function nota(s, g, o = 0) { const n = s.esc.length; return s.root + 12 * o + s.esc[((g % n) + n) % n] + 12 * Math.floor(g / n); }
function passo(s, i, t, e8) {
  const c = s.prog[(i >> 3) % 4], k = i % 8, rock = s.bat === 'rock', volta = (i >> 5) % 4, ch = s.mel[i % 32];
  if (s.bat !== 'nada' && s.bat !== 'suave') {
    const bum = { epico: '10010010', corre: '10101010', marcha: '10010110', rock: '10110110' }[s.bat], ta = { epico: '00000010', corre: '01010101', marcha: '00100011', rock: '00100010' }[s.bat];
    if (bum[k] === '1') osc('sine', 120, t, 0.16, 0.75, 40, mus); if (ta[k] === '1') { noise(t, 0.12, s.bat === 'corre' ? 0.16 : 0.34, 'highpass', 1400, 0, 1, mus); osc('triangle', 190, t, 0.07, 0.25, 120, mus); }
    if (s.bat !== 'epico') { noise(t, 0.03, 0.09, 'highpass', 7000, 0, 1, mus); noise(t + e8 / 2, 0.025, 0.05, 'highpass', 8000, 0, 1, mus); }
    osc('sawtooth', m2f(nota(s, c, -1)), t, e8 * 0.8, 0.26, 0, mus, 0.005, 520);
    if (rock) for (const d of [0, 4]) osc('sawtooth', m2f(nota(s, c + d, 0)), t, e8 * (k % 4 === 0 ? 1.6 : 0.5), 0.09, 0, mus, 0.005, 1500);
  }
  if (k === 0) for (const d of [0, 2, 4]) { const g = osc('sawtooth', m2f(nota(s, c + d, s.root < 50 ? 1 : 0)), t, e8 * 8, rock ? 0.035 : 0.075, 0, mus, e8 * 1.5, 900); void g; }
  if (s.bat === 'suave' && k % 2 === 0) osc('sine', m2f(nota(s, c + [0, 2, 4, 2][k / 2], 1)), t, e8 * 2.4, 0.16, 0, mus, 0.01);
  if (ch !== '.' && volta !== 3 || (ch !== '.' && rock)) { const g = ch >= 'a' ? 7 + ch.charCodeAt(0) - 97 : +ch, f = m2f(nota(s, g, s.root < 48 ? 2 : 1)); osc(rock ? 'sawtooth' : 'square', f, t, e8 * 1.7, rock ? 0.11 : 0.075, 0, mus, 0.012, rock ? 2800 : 1900); osc('triangle', f, t, e8 * 1.7, 0.07, 0, delay, 0.012); }
}
export function musica(nome) {
  if (!ensure()) return; const s = T[nome]; if (song === s) return; song = s || null; step = 0; next = ctx.currentTime + 0.08; clearInterval(timer); if (!s) return;
  timer = setInterval(() => { if (!song || ctx.state !== 'running') return; const e8 = 30 / song.bpm; if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05; while (next < ctx.currentTime + 0.22) { if (op.musica) passo(song, step, next, e8); step++; next += e8; } }, 55);
}
