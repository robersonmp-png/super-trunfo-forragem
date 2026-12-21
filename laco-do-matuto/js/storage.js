/* storage.js: salvamento automático do progresso no aparelho. */
(function () {
  const KEY = 'cowboyRanch.save.v1'; // chave antiga mantida para não perder progresso
  const fresh = () => ({
    v: 1, balance: 0, unlocked: 1, alicates: 0,
    boosts: { leite: false, capim: false },
    best: {}, record: 0, recordName: '', sound: true, vibrate: true, finished: false, plays: 0,
    player: null, history: []
  });
  let mem = null;

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s && mem) s = mem;
    const base = fresh();
    if (!s || typeof s !== 'object') return base;
    const out = Object.assign(base, s);
    out.boosts = Object.assign(fresh().boosts, s.boosts || {});
    out.best = Object.assign({}, s.best || {});
    out.history = Array.isArray(s.history) ? s.history.slice(0, 40) : [];
    if (out.player && (typeof out.player.name !== 'string' || !/^(cowboy|cowgirl)$/.test(out.player.char))) out.player = null;
    out.unlocked = Math.max(1, Math.min(10, out.unlocked | 0));
    out.alicates = Math.max(0, Math.min(5, out.alicates | 0));
    out.balance = Math.max(0, +out.balance || 0);
    return out;
  }
  function save(s) {
    mem = JSON.parse(JSON.stringify(s));
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* sem armazenamento: segue em memória */ }
  }
  function reset() {
    const s = fresh();
    const cur = load();
    // recomeçar zera o jogo, mas guarda personagem, recordes e histórico
    s.sound = cur.sound; s.vibrate = cur.vibrate; s.player = cur.player;
    s.record = cur.record; s.recordName = cur.recordName; s.history = cur.history; s.best = cur.best;
    save(s);
    return s;
  }
  // usado pelo artefato para guardar o estado entre versões publicadas
  function restore(s) { if (s && typeof s === 'object' && s.v === 1) { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} } }

  CR.Store = { load, save, reset, restore, fresh };
})();
