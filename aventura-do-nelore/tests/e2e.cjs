// e2e.cjs: abre o jogo num Chromium sem tela e confere o fluxo de verdade.
// Uso: python3 -m http.server 8765 (na pasta do jogo) e depois: node tests/e2e.cjs
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8765/index.html';
const OUT = process.env.OUT || '/tmp';

(async () => {
  const browser = await chromium.launch();
  const report = [];
  const errors = [];
  const ok = (name, cond, extra = '') => { report.push(`${cond ? 'OK   ' : 'FALHA'} ${name} ${extra}`); if (!cond) process.exitCode = 1; };

  for (const [w, h, label] of [[390, 844, 'celular em pé'], [844, 390, 'celular deitado'], [768, 1024, 'tablet']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(`[${label}] ${e.message}`));
    p.on('console', m => { if (m.type() === 'error') errors.push(`[${label}] ${m.text()}`); });
    await p.goto(URL);
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await p.waitForSelector('#sTitle.on');
    const titleBtns = await p.$$eval('#sTitle .btns button', b => b.map(x => x.textContent.trim()));
    ok(`[${label}] tela inicial com os 4 botões`, titleBtns.length === 4, titleBtns.join(' | '));

    // Jogar -> intro -> tutorial
    await p.tap('#bPlay');
    await p.waitForSelector('#sIntro.on');
    await p.tap('#sIntro');
    await p.waitForTimeout(300);
    ok(`[${label}] tutorial aparece na 1ª vez`, await p.isVisible('#tutorial'));

    // joystick por toque (CDP) move o Nelore
    const cdp = await ctx.newCDPSession(p);
    const pad = await p.$eval('#padZone', e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const x0 = await p.evaluate(() => window.__nelore.game.player.x);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pad.x, y: pad.y, id: 1 }] });
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: pad.x + i * 10, y: pad.y, id: 1 }] }); await p.waitForTimeout(16); }
    await p.waitForTimeout(500);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const x1 = await p.evaluate(() => window.__nelore.game.player.x);
    ok(`[${label}] joystick de toque anda`, x1 > x0 + 0.5, `${x0.toFixed(2)} -> ${x1.toFixed(2)}`);

    // botão de placa por toque
    await p.tap('#bBomb');
    await p.waitForTimeout(100);
    ok(`[${label}] botão Placa solta placa`, await p.evaluate(() => window.__nelore.game.bombs.length === 1));
    await p.screenshot({ path: `${OUT}/e2e-${w}x${h}-fase1.png` });

    // pausa e reinício
    await p.tap('#bPause');
    ok(`[${label}] pausa abre`, await p.isVisible('#sPause'));
    const tPause = await p.evaluate(() => window.__nelore.game.time);
    await p.waitForTimeout(400);
    ok(`[${label}] pausa congela o tempo`, await p.evaluate(t => window.__nelore.game.time === t, tPause));
    await p.tap('#bRestart');
    ok(`[${label}] reiniciar limpa as placas`, await p.evaluate(() => window.__nelore.game.bombs.length === 0 && window.__nelore.game.time < 0.5));

    // conclui a fase 1 pelo atalho de teste: elimina inimigos e entra na porteira
    await p.evaluate(() => {
      const g = window.__nelore.game;
      for (const e of g.enemies) g.killEnemy(e);
      const [ex, ey] = g.exit; g.breakBlock(ex, ey, true); g.player.x = ex; g.player.y = ey;
    });
    await p.waitForSelector('#sResult.on', { timeout: 6000 });
    const stars = await p.$$eval('#rStars i', s => s.length);
    ok(`[${label}] tela de resultados com estrelas`, stars === 3);
    ok(`[${label}] fase 2 desbloqueada`, await p.evaluate(() => JSON.parse(localStorage.getItem('aventuraNelore.save.v1')).unlocked >= 2));
    await p.tap('#bNext');
    await p.waitForSelector('#sIntro.on');
    ok(`[${label}] próxima fase é a Pastagem Seca`, (await p.textContent('#iName')) === 'Pastagem Seca');
    await p.tap('#sIntro');
    await ctx.close();
  }

  // cada fase com o jogador automático por alguns segundos: sem erros e medindo quadros
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(`[bot] ${e.message}`));
  await p.goto(URL);
  await p.evaluate(() => localStorage.setItem('aventuraNelore.save.v1', JSON.stringify({ unlocked: 6, best: {}, settings: { tutorialDone: true } })));
  await p.reload();
  await p.waitForSelector('#sTitle.on');
  await p.evaluate(async () => { const m = await import('./tests/bot.mjs'); const mem = {}; window.__nelore.auto = g => m.botInput(g, mem); });
  for (let ph = 0; ph < 6; ph++) {
    await p.evaluate(i => window.__nelore.startPhase(i, 9), ph);
    await p.evaluate(() => { window.__nelore.fps.worst = 0; });
    await p.waitForTimeout(9000);
    const st = await p.evaluate(() => ({ fps: window.__nelore.fps.value, worst: window.__nelore.fps.worst, mode: document.querySelector('.screen.on')?.id || 'jogo', t: window.__nelore.game.time, score: window.__nelore.game.score }));
    ok(`[bot] fase ${ph + 1} roda`, st.fps > 40 && st.t > 0, `fps ${st.fps.toFixed(0)}, pior quadro ${(st.worst * 1000).toFixed(0)} ms, pontos ${st.score}, tela ${st.mode}`);
    await p.screenshot({ path: `${OUT}/e2e-bot-fase${ph + 1}.png` });
  }
  // chefão até o fim -> tela final
  await p.evaluate(() => { window.__nelore.auto = null; window.__nelore.startPhase(5, 3); });
  await p.evaluate(() => { const g = window.__nelore.game; const b = g.boss; b.hp = 1; b.invuln = 0; g.fire[Math.round(b.y) * 15 + Math.round(b.x)] = 0.5; g.player.invuln = 99; });
  await p.waitForSelector('#sResult.on', { timeout: 10000 });
  ok('[chefão] derrota do Minotauro conclui a fase', (await p.textContent('#rTitle')).includes('Minotauro'));
  await p.tap('#bNext');
  await p.waitForSelector('#sEnd.on', { timeout: 3000 });
  ok('[chefão] tela final de vitória', true);
  await p.screenshot({ path: `${OUT}/e2e-final.png` });
  await ctx.close();

  // game over
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const q = await c3.newPage();
  await q.goto(URL); await q.waitForSelector('#sTitle.on');
  await q.evaluate(() => { window.__nelore.startPhase(0, 1); const g = window.__nelore.game; g.placeBomb(false); g.bombs[0].timer = 0; });
  await q.waitForSelector('#sOver.on', { timeout: 5000 });
  ok('[vidas] sem vidas mostra Fim de jogo', true);
  await c3.close();

  await browser.close();
  console.log(report.join('\n'));
  console.log(errors.length ? 'ERROS NO CONSOLE:\n' + errors.join('\n') : 'Nenhum erro no console.');
  if (errors.length) process.exitCode = 1;
})();
