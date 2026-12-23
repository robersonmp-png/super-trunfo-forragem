// storage.js: guarda no aparelho o personagem, a fase alcançada, o recorde e as opções de som.
const K = 'guerreirosImpacto.save.v1';
const BASE = { quem: null, fase: 0, pontos: [0, 0, 0], recorde: 0, som: true, musica: true, venceu: false };
export function ler() { try { return { ...BASE, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { return { ...BASE }; } }
export function gravar(s) { try { localStorage.setItem(K, JSON.stringify(s)); } catch { /* sem espaço ou modo privado: o jogo segue sem salvar */ } }
