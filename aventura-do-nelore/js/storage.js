// storage.js: progresso, recordes e configurações guardados no próprio aparelho.
const KEY = 'aventuraNelore.save.v1';

const DEFAULT = {
  unlocked: 1,
  best: {},              // { [fase]: { score, stars, time } }
  settings: { sfx: true, music: true, vib: true, controls: 'joystick', tutorialDone: false },
};

export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!s) return structuredClone(DEFAULT);
    return { ...structuredClone(DEFAULT), ...s, settings: { ...DEFAULT.settings, ...(s.settings || {}) }, best: s.best || {} };
  } catch { return structuredClone(DEFAULT); }
}

export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sem espaço: segue sem salvar */ } }

/** Registra o resultado; devolve true se for recorde da fase. */
export function record(s, phaseId, result) {
  const prev = s.best[phaseId];
  const isRecord = !prev || result.total > prev.score;
  s.best[phaseId] = {
    score: Math.max(prev ? prev.score : 0, result.total),
    stars: Math.max(prev ? prev.stars : 0, result.stars),
    time: prev ? Math.min(prev.time, result.time) : result.time,
  };
  if (phaseId < 6) s.unlocked = Math.max(s.unlocked, phaseId + 1);
  else s.unlocked = 6;
  s.finished = s.finished || phaseId === 6;
  save(s);
  return isRecord;
}

export function reset() { const s = structuredClone(DEFAULT); save(s); return s; }
