// audio.js: efeitos sonoros e música originais, gerados na hora pelo próprio navegador (Web Audio). Nenhum arquivo de som.
let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
const state = { sfx: true, music: true };
let musicTimer = null, musicStep = 0, musicNext = 0, song = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = state.sfx ? 0.8 : 0; sfxBus.connect(comp);
  musicBus = ctx.createGain(); musicBus.gain.value = state.music ? 0.32 : 0; musicBus.connect(comp);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setSfx(on) { state.sfx = on; if (sfxBus) sfxBus.gain.value = on ? 0.8 : 0; }
export function setMusic(on) { state.music = on; if (musicBus) musicBus.gain.value = on ? 0.32 : 0; }

function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function osc(type, f, t, dur, peak, bus = sfxBus, f2, a = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, a, peak, dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + a + dur + 0.05);
  return o;
}
function noise(t, dur, peak, filterType, f1, f2, q = 1, bus = sfxBus) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const fl = ctx.createBiquadFilter(); fl.type = filterType; fl.Q.value = q;
  fl.frequency.setValueAtTime(f1, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); env(g, t, 0.004, peak, dur);
  s.connect(fl).connect(g).connect(bus); s.start(t); s.stop(t + dur + 0.05);
}

function moo(t, pitch = 1, len = 0.55) { // mugido sintetizado: dente de serra + filtro de "boca"
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = 9;
  const base = 120 * pitch;
  for (const x of [o, o2]) { x.frequency.setValueAtTime(base * 0.9, t); x.frequency.linearRampToValueAtTime(base * 1.08, t + len * 0.3); x.frequency.linearRampToValueAtTime(base * 0.8, t + len); }
  f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(450, t); f.frequency.linearRampToValueAtTime(900, t + len * 0.4); f.frequency.linearRampToValueAtTime(380, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.06); g.gain.setValueAtTime(0.35, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(f); o2.connect(f); f.connect(g).connect(sfxBus);
  o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
}

export function play(name, opt = {}) {
  if (!ensure() || !state.sfx) return;
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case 'place': // "plof" molhado e cômico
      osc('sine', 300, t, 0.16, 0.5, sfxBus, 90);
      noise(t, 0.12, 0.25, 'lowpass', 900, 200);
      break;
    case 'explode': {
      const big = opt.giant;
      noise(t, big ? 0.9 : 0.55, big ? 0.9 : 0.7, 'lowpass', 2400, 120, 0.7);
      osc('sine', big ? 110 : 140, t, big ? 0.6 : 0.4, 0.9, sfxBus, 35);
      // "pfrrrt" cartunesco
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(big ? 95 : 130, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.35);
      lfo.frequency.value = 34; lg.gain.value = 30; lfo.connect(lg).connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 700;
      env(g, t, 0.01, 0.28, 0.32);
      o.connect(f).connect(g).connect(sfxBus); o.start(t); lfo.start(t); o.stop(t + 0.4); lfo.stop(t + 0.4);
      break;
    }
    case 'block': noise(t, 0.18, 0.25, 'bandpass', 1800, 600, 2); break;
    case 'kick': osc('triangle', 520, t, 0.1, 0.4, sfxBus, 180); noise(t, 0.06, 0.3, 'highpass', 2000); break;
    case 'bombstop': osc('sine', 200, t, 0.08, 0.25, sfxBus, 120); break;
    case 'pickup': {
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => osc('square', f, t + i * 0.06, 0.12, 0.13));
      notes.forEach((f, i) => osc('sine', f * 2, t + i * 0.06, 0.15, 0.08));
      moo(t + 0.22, 1.25, 0.35);
      break;
    }
    case 'kill': osc('square', 880, t, 0.08, 0.15, sfxBus, 1500); osc('sine', 1300, t + 0.07, 0.12, 0.2, sfxBus, 600); noise(t, 0.08, 0.15, 'highpass', 3000); break;
    case 'death': {
      osc('sawtooth', 400, t, 0.9, 0.22, sfxBus, 80);
      osc('square', 300, t + 0.05, 0.85, 0.1, sfxBus, 60);
      moo(t + 0.25, 0.75, 0.9);
      break;
    }
    case 'shield': osc('sine', 1400, t, 0.4, 0.3, sfxBus, 900); osc('triangle', 2100, t, 0.3, 0.12); break;
    case 'nobomb': osc('square', 160, t, 0.08, 0.12); break;
    case 'exitfound': osc('triangle', 660, t, 0.15, 0.25); osc('triangle', 990, t + 0.12, 0.25, 0.25); break;
    case 'exitopen': [392, 523, 659, 784].forEach((f, i) => osc('triangle', f, t + i * 0.09, 0.25, 0.22)); noise(t, 0.4, 0.06, 'bandpass', 500, 300, 6); break;
    case 'allclear': moo(t, 1.1, 0.6); break;
    case 'findexit': osc('sine', 880, t, 0.15, 0.15); osc('sine', 880, t + 0.2, 0.15, 0.15); break;
    case 'pounce': osc('sawtooth', 180, t, 0.25, 0.18, sfxBus, 420); noise(t, 0.25, 0.15, 'bandpass', 600, 1500, 3); break;
    case 'bosswarn': moo(t, 0.5, 0.7); noise(t + 0.1, 0.5, 0.15, 'highpass', 3000, 6000); break;
    case 'bosscharge': noise(t, 0.6, 0.3, 'lowpass', 400, 150); osc('sawtooth', 70, t, 0.5, 0.25, sfxBus, 50); break;
    case 'bossstun': osc('sine', 90, t, 0.4, 0.7, sfxBus, 40); noise(t, 0.35, 0.4, 'lowpass', 1200, 100); [1200, 1500, 1800].forEach((f, i) => osc('sine', f, t + 0.2 + i * 0.07, 0.12, 0.08)); break;
    case 'bosshit': osc('square', 220, t, 0.2, 0.25, sfxBus, 110); moo(t + 0.05, 0.62, 0.4); break;
    case 'bossstage': moo(t, 0.45, 1.1); noise(t, 1.0, 0.2, 'lowpass', 300, 80); break;
    case 'bossdown': moo(t, 0.5, 1.6); osc('sawtooth', 200, t, 1.6, 0.15, sfxBus, 40); break;
    case 'summon': noise(t, 0.4, 0.2, 'bandpass', 800, 2400, 4); break;
    case 'detonate': osc('square', 1200, t, 0.05, 0.15); osc('square', 1600, t + 0.06, 0.05, 0.15); break;
    case 'win': {
      const seq = [523, 659, 784, 1047, 784, 1047, 1319];
      seq.forEach((f, i) => { osc('square', f, t + i * 0.11, 0.16, 0.12); osc('triangle', f / 2, t + i * 0.11, 0.18, 0.15); });
      moo(t + 0.85, 1.15, 0.6);
      break;
    }
    case 'click': osc('triangle', 700, t, 0.05, 0.15); break;
    case 'star': osc('triangle', 1047 + (opt.i || 0) * 260, t, 0.25, 0.2); osc('sine', 2093 + (opt.i || 0) * 520, t, 0.25, 0.08); break;
  }
}

// ---------- música (forró/baião instrumental com sanfona, zabumba e triângulo sintetizados) ----------
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 11] };
const SONGS = {
  menu:     { bpm: 112, root: 55, scale: 'major', seed: 3, prog: [0, 3, 4, 0] },
  verde:    { bpm: 118, root: 57, scale: 'major', seed: 11, prog: [0, 3, 4, 0] },
  seca:     { bpm: 126, root: 55, scale: 'mixo', seed: 23, prog: [0, 6, 3, 0] },
  estrada:  { bpm: 122, root: 60, scale: 'major', seed: 37, prog: [0, 4, 5, 3] },
  curral:   { bpm: 132, root: 57, scale: 'mixo', seed: 41, prog: [0, 3, 6, 4] },
  pantanal: { bpm: 106, root: 52, scale: 'dorian', seed: 59, prog: [0, 3, 0, 4] },
  arena:    { bpm: 144, root: 52, scale: 'minor', seed: 71, prog: [0, 5, 3, 4] },
};
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

function buildSong(def) {
  let s = def.seed;
  const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const sc = SCALES[def.scale];
  const deg = (d, oct = 0) => def.root + 12 * oct + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  // melodia: 4 compassos de 8 colcheias, repetida com variação
  const motif = [];
  let d = 4;
  for (let i = 0; i < 32; i++) {
    if (i % 8 === 0) d = def.prog[(i / 8) | 0] + (r() < 0.5 ? 2 : 4);
    if (r() < 0.32) { motif.push(null); continue; }
    d += [-2, -1, -1, 0, 1, 1, 2][Math.floor(r() * 7)];
    d = Math.max(-1, Math.min(11, d));
    motif.push(deg(d, 1));
  }
  return { def, motif, deg };
}

function scheduleStep(step, t) {
  const { def, motif, deg } = song;
  const bar = Math.floor(step / 8) % 4;
  const chord = def.prog[bar];
  const i = step % 8;
  const e8 = 60 / def.bpm / 2;
  // zabumba: grave no 1 e no "e" do 2; bacalhau (estalo) no 2 e 4
  if (i === 0 || i === 3 || i === 6) { osc('sine', 95, t, 0.18, i === 0 ? 0.55 : 0.4, musicBus, 45); }
  if (i === 2 || i === 6) noise(t, 0.05, 0.12, 'highpass', 2500, 0, 1, musicBus);
  // triângulo em semicolcheias
  noise(t, 0.03, i % 2 ? 0.035 : 0.06, 'bandpass', 7500, 0, 8, musicBus);
  noise(t + e8 / 2, 0.025, 0.03, 'bandpass', 7500, 0, 8, musicBus);
  // baixo
  if (i === 0 || i === 4) osc('triangle', mtof(deg(chord, -2)), t, e8 * 1.6, 0.42, musicBus);
  if (i === 3 || i === 7) osc('triangle', mtof(deg(chord + 4, -2)), t, e8 * 0.9, 0.3, musicBus);
  // acorde da sanfona (curto, no contratempo)
  if (i % 2 === 1) for (const dd of [0, 2, 4]) osc('square', mtof(deg(chord + dd, 0)), t, e8 * 0.5, 0.035, musicBus);
  // melodia (sanfona: dois quadrados levemente desafinados)
  const note = motif[step % 32];
  if (note && (step % 64 < 32 || i % 2 === 0)) {
    const f = mtof(note);
    osc('square', f, t, e8 * 0.9, 0.055, musicBus, 0, 0.012);
    const o = osc('sawtooth', f * 1.003, t, e8 * 0.9, 0.035, musicBus, 0, 0.012);
    o.detune.value = 6;
  }
}

export function startMusic(name) {
  if (!ensure()) return;
  const def = SONGS[name] || SONGS.verde;
  if (song && song.def === def && musicTimer) return;
  stopMusic();
  song = buildSong(def);
  musicStep = 0; musicNext = ctx.currentTime + 0.1;
  const tick = () => {
    if (!song) return;
    const e8 = 60 / song.def.bpm / 2;
    while (musicNext < ctx.currentTime + 0.25) { if (state.music) scheduleStep(musicStep, musicNext); musicStep++; musicNext += e8; }
  };
  musicTimer = setInterval(tick, 60); tick();
}
export function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; song = null; }
export function pauseAudio() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resumeAudio() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
