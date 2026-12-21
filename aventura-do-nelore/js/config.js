// config.js: todos os números do jogo num lugar só, para ajustar o equilíbrio sem mexer na lógica.

export const COLS = 15;          // largura da grade (bordas incluídas)
export const ROWS = 11;          // altura da grade (bordas incluídas)
export const STEP = 1 / 60;      // passo fixo da simulação (segundos)

export const TILE = { FLOOR: 0, WALL: 1, BLOCK: 2, WATER: 3 };

export const PLAYER = {
  baseSpeed: 3.0,       // casas por segundo
  speedStep: 0.45,      // ganho por nível de "Patas velozes"
  waterFactor: 0.55,    // lentidão na água do Pantanal
  hitBox: 0.66,         // lado do quadrado de contato com inimigos (em casas)
  invulnAfterShield: 1.8,
  dyingTime: 1.7,
  startLives: 3,
};

export const BOMB = {
  fuse: 2.6,            // segundos até explodir
  fireTime: 0.55,       // quanto tempo o fogo fica na casa
  kickSpeed: 8,         // casas por segundo da placa chutada
  giantBonus: 3,        // alcance extra da placa gigante
  maxRange: 10,
};

// Limites máximos de cada artefato (evita desequilíbrio).
export const CAPS = { bombs: 6, range: 7, speed: 4, giant: 3, shield: 1, kick: 1, detonator: 1, lives: 9 };

export const ITEMS = {
  bomb:      { name: 'Superprodução',     short: '+1 placa',         color: '#8a5a2b' },
  speed:     { name: 'Patas velozes',     short: 'Mais rápido',      color: '#2f80c9' },
  kick:      { name: 'Chute poderoso',    short: 'Chute as placas',  color: '#7d3fb8' },
  fire:      { name: 'Superexplosão',     short: '+1 de alcance',    color: '#e0502a' },
  giant:     { name: 'Placa gigante',     short: 'Placa gigante',    color: '#5b7d1f' },
  shield:    { name: 'Escudo protetor',   short: 'Escudo',           color: '#1aa39a' },
  detonator: { name: 'Detonação especial',short: 'Detone quando quiser', color: '#d4352e' },
  life:      { name: 'Vida extra',        short: '+1 vida',          color: '#e83f7a' },
};

export const ENEMIES = {
  cigarra:  { name: 'Cigarrinha-das-pastagens', plural: 'Cigarrinhas', speed: 1.35, points: 100, hit: 0.62 },
  fogo:     { name: 'Boneco de fogo', plural: 'Bonecos de fogo', speed: 1.85,  points: 200, hit: 0.66 },
  carroca:  { name: 'Carroça de passeio', plural: 'Carroças', speed: 1.9,  points: 300, hit: 0.72 },
  rato:     { name: 'Rato de olhos vermelhos', plural: 'Ratos', speed: 2.55, points: 300, hit: 0.6 },
  onca:     { name: 'Onça-pintada', plural: 'Onças', speed: 1.95, points: 500, hit: 0.7 },
  minotauro:{ name: 'Boi Gigante Minotauro', plural: 'Minotauro', speed: 1.5,  points: 5000, hit: 0.9 },
};

export const BOSS = {
  hp: 12,
  invuln: 1.1,
  // [vida mínima da etapa em fração, velocidade andando, aviso antes da investida, intervalo entre investidas, tontura]
  stages: [
    { above: 0.66, walk: 1.5, warn: 0.85, cooldown: 4.2, stun: 1.8, charge: 6.5, breaks: false, summon: 0 },
    { above: 0.33, walk: 1.9, warn: 0.7,  cooldown: 3.2, stun: 1.5, charge: 7.5, breaks: true,  summon: 0 },
    { above: 0,    walk: 2.3, warn: 0.55, cooldown: 2.5, stun: 1.3, charge: 8.5, breaks: true,  summon: 2 },
  ],
};

// Seis fases. start = poderes com que o Nelore começa a fase; items = artefatos escondidos nos blocos.
export const PHASES = [
  { id: 1, key: 'verde', name: 'Pastagem Verde', enemy: 'cigarra', count: 4, density: 0.42, pattern: 'classic',
    start: { bombs: 1, range: 2, speed: 0 }, items: ['bomb', 'fire', 'speed', 'fire', 'shield'], par: 110,
    goal: 'Elimine as cigarrinhas e ache a porteira escondida', bg: '#4f8a2b' },
  { id: 2, key: 'seca', name: 'Pastagem Seca', enemy: 'fogo', count: 4, density: 0.5, pattern: 'narrow',
    start: { bombs: 2, range: 2, speed: 1 }, items: ['bomb', 'fire', 'kick', 'speed', 'shield', 'life'], par: 140,
    goal: 'Apague os bonecos de fogo. Eles são rápidos!', bg: '#b49a4a' },
  { id: 3, key: 'estrada', name: 'Estrada Rural', enemy: 'carroca', count: 5, density: 0.46, pattern: 'road',
    start: { bombs: 2, range: 2, speed: 1, kick: 1 }, items: ['bomb', 'fire', 'detonator', 'giant', 'speed', 'shield'], par: 150,
    goal: 'Antecipe o caminho das carroças', bg: '#a7845a' },
  { id: 4, key: 'curral', name: 'Curral Sujo', enemy: 'rato', count: 7, density: 0.56, pattern: 'corral',
    start: { bombs: 2, range: 3, speed: 1, kick: 1 }, items: ['bomb', 'fire', 'giant', 'detonator', 'shield', 'speed', 'life'], par: 170,
    goal: 'Os ratos mudam de direção sem aviso', bg: '#6d5236' },
  { id: 5, key: 'pantanal', name: 'Pantanal', enemy: 'onca', count: 5, density: 0.44, pattern: 'swamp', spawnMin: 10,
    start: { bombs: 2, range: 3, speed: 2, kick: 1 }, items: ['bomb', 'fire', 'giant', 'shield', 'detonator', 'life', 'speed'], par: 180,
    goal: 'As onças caçam você. A água deixa o Nelore lento', bg: '#3f7a5a' },
  { id: 6, key: 'arena', name: 'Batalha Final: o Minotauro', enemy: 'minotauro', count: 1, density: 0.3, pattern: 'arena', boss: true,
    start: { bombs: 3, range: 3, speed: 2, kick: 1, shield: 1 }, items: ['bomb', 'giant', 'giant', 'life', 'shield', 'fire', 'shield'], par: 200,
    goal: 'Ponha placas no caminho da investida do Minotauro', bg: '#5a8f34' },
];

export const SCORE = { block: 10, item: 50, itemBonus: 100, timeBonusPerSec: 20, phaseClear: 1000 };
