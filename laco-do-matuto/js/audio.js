/* audio.js: efeitos e trilha sintetizados (Web Audio), sem arquivos.
   Funciona offline e respeita o botão de som. */
(function () {
  let ac = null, master = null, musicGain = null, on = true, musicTimer = null, step = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ac.destination);
      musicGain = ac.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
    } catch (e) { ac = null; }
  }
  function setOn(v) {
    on = v;
    if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ac.currentTime, 0.02);
  }

  function tone(f, d, o) {
    if (!ac || !on) return;
    o = o || {};
    const t = ac.currentTime + (o.at || 0);
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.25, t + (o.att || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let node = osc;
    if (o.lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; osc.connect(f2); node = f2; }
    node.connect(g); g.connect(o.bus || master);
    osc.start(t); osc.stop(t + d + 0.05);
  }
  function noise(d, o) {
    if (!ac || !on) return;
    o = o || {};
    const t = ac.currentTime + (o.at || 0);
    const len = Math.floor(ac.sampleRate * d);
    const buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = o.ftype || 'bandpass'; f.frequency.setValueAtTime(o.f || 1200, t);
    if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t + d);
    f.Q.value = o.q || 1;
    const g = ac.createGain(); g.gain.setValueAtTime(o.vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }

  const S = {
    throw() { noise(0.28, { f: 500, fto: 2600, q: 2, vol: 0.35 }); },
    moo(big) { // mugido: serra grave com glissando
      const b = big ? 95 : 150;
      tone(b, 0.75, { type: 'sawtooth', to: b * 0.78, vol: 0.18, lp: 700, att: 0.08 });
      tone(b * 1.01, 0.75, { type: 'sawtooth', to: b * 0.8, vol: 0.1, lp: 500, att: 0.1 });
    },
    thud() { tone(120, 0.25, { type: 'sine', to: 50, vol: 0.5 }); noise(0.15, { f: 300, vol: 0.25 }); },
    snag() { noise(0.4, { f: 3500, q: 8, vol: 0.18 }); tone(900, 0.3, { type: 'square', to: 600, vol: 0.06 }); },
    coin(v) {
      const n = v >= 500 ? 5 : v >= 250 ? 3 : 2;
      for (let i = 0; i < n; i++) { tone(1318, 0.12, { type: 'square', vol: 0.07, at: i * 0.07 }); tone(1976, 0.25, { type: 'square', vol: 0.06, at: i * 0.07 + 0.04 }); }
    },
    elite() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.18, at: i * 0.08 })); },
    cut() { noise(0.08, { f: 4000, q: 4, vol: 0.4 }); noise(0.08, { f: 3000, q: 4, vol: 0.35, at: 0.1 }); tone(200, 0.3, { type: 'sine', to: 60, vol: 0.3, at: 0.12 }); },
    dump() { tone(180, 0.2, { type: 'sine', to: 90, vol: 0.3 }); },
    empty() { tone(300, 0.15, { type: 'sine', to: 200, vol: 0.12 }); },
    tick() { tone(1500, 0.05, { type: 'square', vol: 0.06 }); },
    click() { tone(800, 0.05, { type: 'triangle', vol: 0.1 }); },
    buy() { tone(880, 0.1, { vol: 0.15 }); tone(1320, 0.2, { vol: 0.15, at: 0.08 }); },
    deny() { tone(220, 0.18, { type: 'square', vol: 0.08 }); tone(180, 0.22, { type: 'square', vol: 0.08, at: 0.1 }); },
    win() { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { vol: 0.18, at: i * 0.11 })); },
    lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.4, { type: 'sawtooth', vol: 0.08, lp: 1200, at: i * 0.22 })); },
    fanfare() { [523, 523, 659, 784, 659, 784, 1047, 1047].forEach((f, i) => { tone(f, 0.35, { type: 'square', vol: 0.08, at: i * 0.15 }); tone(f / 2, 0.35, { vol: 0.12, at: i * 0.15 }); }); }
  };

  // trilha leve em estilo de viola: dedilhado em sol maior
  const MEL = [392, 494, 587, 494, 440, 523, 659, 523, 392, 494, 587, 784, 740, 587, 494, 440];
  const BASS = [196, 0, 147, 0, 220, 0, 165, 0, 196, 0, 147, 0, 147, 0, 220, 0];
  function music(play) {
    clearInterval(musicTimer); musicTimer = null;
    if (!play || !ac) return;
    musicTimer = setInterval(() => {
      if (!on || ac.state !== 'running') return;
      const i = step++ % 16;
      tone(MEL[i], 0.32, { type: 'triangle', vol: 0.5, bus: musicGain, att: 0.005 });
      if (BASS[i]) tone(BASS[i], 0.5, { type: 'sine', vol: 0.7, bus: musicGain });
    }, 230);
  }

  CR.Audio = { init, setOn, music, S };
})();
