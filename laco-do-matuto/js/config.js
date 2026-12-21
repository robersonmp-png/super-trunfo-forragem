/* Laço do Matuto
   config.js: todos os números de balanceamento ficam aqui.
   Mude valores, pesos, metas e preços sem mexer no resto do código. */
window.CR = window.CR || {};

CR.W = 720;            // largura lógica do mundo
CR.H = 1120;           // altura lógica do mundo
CR.PIVOT = { x: 360, y: 214 };   // mão do cowboy, de onde o laço oscila
CR.FIELD_TOP = 300;    // início da pastagem útil (abaixo da cerca)

CR.TUNE = {
  swingAmp: 1.22,      // amplitude do pêndulo (radianos, ~70°)
  swingPeriod: 2.7,    // segundos por ida e volta completa
  idleLen: 58,         // comprimento do laço em repouso
  throwSpeed: 660,     // velocidade de lançamento (px/s)
  emptyPull: 780,      // velocidade de recolhimento vazio
  tipR: 15,            // raio de colisão da argola do laço
  milkStrength: 1.6,   // multiplicador de força com Copo de Leite
  snagTime: 0.75,      // segundos preso no arame farpado
  eliteBonus: 100,     // bônus por boi de elite no fim da fase
  timeBonusPerSec: 10  // bônus por segundo restante ao concluir antes
};

/* Elementos da pastagem.
   value: dinheiro; pull: velocidade de recolhimento (menor = mais pesado);
   rx/ry: elipse de colisão, medida sobre os sprites da pasta img/. */
CR.ITEMS = {
  calf:  { name: 'Bezerro Nelore',      value: 100, pull: 340, rx: 33, ry: 27, kind: 'animal' },
  cow:   { name: 'Nelore adulto',       value: 250, pull: 190, rx: 51, ry: 41, kind: 'animal' },
  elite: { name: 'Boi Nelore de elite', value: 500, pull: 215, rx: 57, ry: 46, kind: 'animal', walk: 26, walkRange: 46 },
  bag:   { name: 'Saco de dinheiro',    value: [80, 300], pull: 380, rx: 24, ry: 26, kind: 'bag' },
  mound: { name: 'Cupinzeiro',          value: 0, pull: [165, 105], rx: [34, 50], ry: [28, 41], kind: 'obstacle' },
  wire:  { name: 'Arame farpado',       value: 0, pull: 88, rx: 43, ry: 32, kind: 'obstacle', snag: true }
};

/* 10 níveis. guard = quantos obstáculos são posicionados de propósito
   na frente de animais valiosos (distribuição estratégica).
   As metas foram calibradas por simulação (ver testes). */
CR.LEVELS = [
  { name: 'Muito fácil',   time: 60, goal: 600,  calf: 10, cow: 2, elite: 0, bag: 0, mound: 1,  wire: 0, guard: 0 },
  { name: 'Fácil',         time: 60, goal: 750,  calf: 7,  cow: 4, elite: 0, bag: 1, mound: 2,  wire: 0, guard: 0 },
  { name: 'Fácil',         time: 60, goal: 900,  calf: 7,  cow: 4, elite: 1, bag: 1, mound: 4,  wire: 0, guard: 1 },
  { name: 'Moderado',      time: 60, goal: 1000, calf: 6,  cow: 5, elite: 1, bag: 1, mound: 5,  wire: 1, guard: 2 },
  { name: 'Moderado',      time: 60, goal: 1100, calf: 6,  cow: 5, elite: 2, bag: 1, mound: 5,  wire: 3, guard: 3 },
  { name: 'Difícil',       time: 60, goal: 1200, calf: 5,  cow: 6, elite: 2, bag: 1, mound: 6,  wire: 4, guard: 4 },
  { name: 'Difícil',       time: 60, goal: 1300, calf: 5,  cow: 5, elite: 3, bag: 1, mound: 6,  wire: 6, guard: 5 },
  { name: 'Muito difícil', time: 60, goal: 1450, calf: 4,  cow: 6, elite: 3, bag: 2, mound: 7,  wire: 6, guard: 6 },
  { name: 'Especialista',  time: 60, goal: 1550, calf: 4,  cow: 6, elite: 4, bag: 2, mound: 7,  wire: 8, guard: 7 },
  { name: 'Desafio final', time: 60, goal: 1600, calf: 4,  cow: 6, elite: 5, bag: 2, mound: 7,  wire: 8, guard: 8 }
];

/* Casa Agropecuária. price(n) recebe o número do PRÓXIMO nível (2..10). */
CR.SHOP = [
  { id: 'leite', name: 'Copo de Leite', max: 1,
    desc: 'Força de vaqueiro: recolhe o laço 60% mais rápido durante toda a próxima fase.',
    price: n => 3 * (150 + n * 40) },
  { id: 'capim', name: 'Capim', max: 1,
    desc: 'Pasto reforçado: 50% mais bezerros e 40% mais Nelores adultos na próxima fase.',
    price: n => 3 * (180 + n * 45) },
  { id: 'alicate', name: 'Alicate', max: 5,
    desc: 'Corta arame farpado e derruba cupinzeiros. Uso único, acumula até 5.',
    price: n => 3 * (80 + n * 15) }
];
