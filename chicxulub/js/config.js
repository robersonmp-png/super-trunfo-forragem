// config.js: todos os números do jogo em um só lugar. Dificuldade geral: fácil.
export const TITULO = ['CHICXULUB', 'E A AMEAÇA DE', 'CHIRIFORINFOLA'];
export const CREDITO = 'Ideia, história e direção: Róberson Machado Pimentel e Daniel Ferreira da Mata Pimentel';
export const VH = 540;            // altura virtual da tela; a largura acompanha o aparelho
export const NOMES = { daniel: 'Daniel', aline: 'Aline' };

export const CORRIDA = {
  duracao: 58, v0: 330, v1: 500, gravidade: 2300, pulo: 800, pulo2: 720,
  vidas: 5, invencivel: 1.7, folga0: 1.75, folga1: 1.12, folgaExtra: 0.6,
  metros: 1000, pontosCristal: 50,
};
export const DEFESA = {
  integridade: 100, vPedra: 900, gravidade: 420,
  recarga: { daniel: 0.34, aline: 0.26 }, raio: { daniel: 60, aline: 47 },
  mira: 85,                       // ajuda de mira, em unidades da tela
  tipos: {
    P: { r: 18, vida: 1, v: [62, 88], dano: 5, pts: 50 },
    M: { r: 30, vida: 2, v: [48, 64], dano: 9, pts: 90 },
    G: { r: 46, vida: 3, v: [36, 46], dano: 14, pts: 150, parte: 2 },
    X: { r: 88, vida: 22, v: [15, 15], dano: 40, pts: 1000, parte: 4 },
  },
  ondas: [ // [asteroides, intervalo em segundos]
    ['PPPPP', 1.5], ['PPMPPMP', 1.3], ['MPPMPMPPM', 1.15], ['PGPMPPMGPP', 1.1], ['XPPPPPP', 2.2],
  ],
  super: { carga: 0.075, raio: 190, dano: 6 },
};
export const LUTA = {
  arena: 1400, gravidade: 2000, pulo: 760, pulo2: 680,
  heroi: {
    daniel: { vida: 100, vel: 235, forca: 1.12, ritmo: 1, poder: 'Onda dos Guerreiros' },
    aline: { vida: 100, vel: 262, forca: 1, ritmo: 1.14, poder: 'Tempestade Infinita' },
  },
  golpes: { soco: 7, chute: 11, aereo: 9, carregado: 23, rajada: 13, especial: 36, supremo: 96 },
  custo: { rajada: 12, especial: 35 }, energia0: 30, energiaSeg: 4, energiaGolpe: 5, energiaDefesa: 4,
  defesa: 0.2,                    // fração do dano que passa pela defesa
  carga: 0.42,                    // segundos segurando para carregar o golpe
  chefe: { vida: 1180, vel: 92, formas: [0.66, 0.33], pensa: [1.35, 1.05, 0.8], dano: [0.8, 0.95, 1.1], cura: 90, curasMax: 2 },
  danoChefe: { garra: 8, bola: 6, explosao: 9, raio: 13, salto: 10, esfera: 15 },
  alivio: 0.15,                   // a cada nova tentativa o chefe bate 15% mais fraco (até 45%)
};
