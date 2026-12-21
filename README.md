# Super Trunfo Forragem

Jogo de cartas educativo com 32 plantas forrageiras, comparadas por produtividade, valor nutricional, formas de uso e tolerância a pragas e ao clima. Realização: UFF e NEEPPP.

**Jogar:** https://robersonmp-png.github.io/super-trunfo-forragem/

- Contra o computador, vários no mesmo aparelho ou online (cada um no seu celular, sem login).
- O modo online usa salas ponto a ponto com [PeerJS](https://peerjs.com/) (licença MIT, em `vendor/`).
- Pode ser instalado no celular como app ("Adicionar à tela inicial").

## Laço do Matuto

Jogo de laçar bezerros e bois Nelore no pasto, com 10 fases e a Casa Agropecuária. Realização: UFF e NEEPPP. Desenvolvido por Róberson Machado Pimentel.

**Jogar:** https://robersonmp-png.github.io/super-trunfo-forragem/laco-do-matuto/

- Instala no celular como app: no Android, menu do Chrome e depois "Instalar app"; no iPhone, Safari, Compartilhar e depois "Adicionar à Tela de Início".
- Funciona sem internet depois da primeira abertura. Ao atualizar o jogo, mude a versão `V` em `laco-do-matuto/sw.js`.
- Todos os valores do jogo (metas, preços, pesos) ficam em `laco-do-matuto/js/config.js`.

## BULLBOOM (antes Aventura do Nelore)

Jogo de ação em grade para celular: o boi usa placas de fezes que explodem numa nuvem de fumaça marrom para vencer cigarrinhas, bonecos de fogo, carroças, ratos e onças, e enfrenta o Boi Gigante Minotauro na sexta fase. Realização: UFF e NEEPPP. Desenvolvido por Róberson Machado Pimentel.

**Jogar:** https://robersonmp-png.github.io/super-trunfo-forragem/aventura-do-nelore/

- Seis fases com cenários próprios, oito artefatos com limites, estrelas, recordes e tutorial rápido na Fase 1.
- Controles de toque (joystick ou setas, configurável) e teclado no computador. Instala no celular como app e funciona sem internet.
- Todos os números do jogo (velocidades, alcance, limites dos artefatos, chefão) ficam em `aventura-do-nelore/js/config.js`. Ao atualizar o jogo, mude a versão `V` em `aventura-do-nelore/sw.js`.
- Testes: `node --test aventura-do-nelore/tests/core.test.mjs` (mecânicas), `node aventura-do-nelore/tests/play.mjs 4` (um jogador automático joga as 6 fases) e `node aventura-do-nelore/tests/e2e.cjs` (navegador, com o jogo servido em `localhost:8765`).
