/* ui.js: telas, HUD e Casa Agropecuária (DOM). */
(function () {
  const $ = id => document.getElementById(id);
  const money = v => '$ ' + Math.round(v).toLocaleString('pt-BR');

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    const first = id && $(id) && $(id).querySelector('button.big, button');
    if (first && matchMedia('(pointer:fine)').matches) first.focus({ preventScroll: true });
  }
  function hideAll() { show(null); }

  function icons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = CR.Art.ICONS[el.dataset.icon] || ''; });
  }

  // miniatura de um elemento da pastagem, desenhada com a mesma arte do jogo
  const thumbs = {};
  function thumb(type) {
    if (thumbs[type]) return thumbs[type];
    const c = document.createElement('canvas'); c.width = 240; c.height = 180;
    const g = c.getContext('2d');
    const d = CR.ITEMS[type];
    const it = { type, kind: d.kind, x: 0, y: 0, rx: Array.isArray(d.rx) ? 44 : d.rx, ry: Array.isArray(d.ry) ? 48 : d.ry, phase: 1, face: -1 };
    const fit = { calf: 2.2, cow: 1.45, elite: 1.28, mound: 1.4, wire: 1.6, bag: 2.3 }[type];
    g.translate(120, 86); g.scale(fit, fit);
    CR.Art.item(g, 0.4, it, false, false);
    thumbs[type] = c.toDataURL();
    c.width = c.height = 0; // devolve a memória do canvas
    return thumbs[type];
  }
  function legend(el, mini) {
    const rows = [['calf'], ['cow'], ['elite'], ['bag', '$ 80 a 300'], ['mound'], ['wire']];
    el.innerHTML = rows.map(([t, label]) => {
      const d = CR.ITEMS[t];
      const v = label || money(d.value);
      return `<div><img alt="" src="${thumb(t)}"><b>${d.name}</b><span class="${d.value === 0 ? 'zero' : ''}">${mini && label ? '$ ?' : v}</span></div>`;
    }).join('');
  }

  function setToggle(btn, on, label) {
    btn.textContent = label + (on ? ': ligado' : ': desligado');
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', on);
  }

  const SOUND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8a5 5 0 0 1 0 8M18.5 5.5a8.5 8.5 0 0 1 0 13" stroke="#fff4dc" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  const SOUND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l6 6M22 9l-6 6" stroke="#fff4dc" stroke-width="2" stroke-linecap="round"/></svg>';

  function levelGrid(save, onPick) {
    const g = $('lvGrid');
    g.innerHTML = CR.LEVELS.map((L, i) => {
      const n = i + 1, locked = n > save.unlocked, best = save.best[n];
      return `<button class="lv${n === save.unlocked ? ' cur' : ''}" data-i="${i}" ${locked ? 'disabled aria-label="Nível ' + n + ' bloqueado"' : ''}>
        <b>${n}</b><span>${L.name}</span><em>${locked ? 'Bloqueado' : best ? 'Melhor ' + money(best) : 'Meta ' + money(L.goal)}</em></button>`;
    }).join('');
    g.querySelectorAll('.lv').forEach(b => b.addEventListener('click', () => onPick(+b.dataset.i)));
  }

  function shop(save, nextN, onBuy) {
    $('shBal').textContent = money(save.balance);
    $('shItems').innerHTML = CR.SHOP.map(p => {
      const price = p.price(nextN);
      const have = p.id === 'alicate' ? save.alicates : save.boosts[p.id] ? 1 : 0;
      const full = have >= p.max;
      const poor = save.balance < price;
      const own = p.id === 'alicate' ? `Você tem ${have} de ${p.max}` : have ? 'Comprado para a próxima fase' : '';
      const label = full ? (p.id === 'alicate' ? 'Bolso cheio' : 'Já comprado') : poor ? 'Saldo insuficiente' : 'Comprar';
      return `<div class="prod"><span class="ico">${CR.Art.ICONS[p.id]}</span><h3>${p.name}</h3><p>${p.desc}</p>
        <div class="price">${money(price)}</div><div class="own">${own}</div>
        <button data-id="${p.id}" ${full || poor ? 'disabled' : ''}>${label}</button></div>`;
    }).join('');
    $('shItems').querySelectorAll('button').forEach(b => b.addEventListener('click', () => onBuy(b.dataset.id)));
  }

  let toastT = 0;
  function toast(msg, ms) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms || 1400);
  }

  // HUD só toca no DOM quando o valor muda
  const last = {};
  function set(id, v, prop) {
    if (last[id + (prop || '')] === v) return;
    last[id + (prop || '')] = v;
    const el = $(id);
    if (prop) el[prop] = v; else el.textContent = v;
  }
  function hud(h) {
    set('hLevel', 'Nível ' + h.level);
    set('hMoney', money(h.balance));
    set('hGoal', money(h.goal));
    set('hTime', String(Math.ceil(h.time)));
    $('hTimeBox').classList.toggle('warn', h.time <= 10 && h.time > 0);
    const pct = Math.min(100, (h.earned / h.goal) * 100);
    set('pFill', pct.toFixed(1) + '%', '_w');
    $('pFill').style.width = pct + '%';
    $('pFill').classList.toggle('done', pct >= 100);
    set('pText', h.earned >= h.goal ? `Meta batida! ${money(h.earned)}` : `${money(h.earned)} de ${money(h.goal)}`);
    set('cutN', String(h.alicates));
    set('bCut', h.alicates <= 0 || !h.cutOk, 'disabled');
    $('bCut').classList.toggle('on', h.targeting);
    set('bThrow', !h.canThrow, 'disabled');
    set('bstLeite', !h.leite, 'hidden');
    set('bstCapim', !h.capim, 'hidden');
    set('bFinish', !h.finish, 'hidden');
    if (h.finish) set('bFinish', `Encerrar +${money(Math.floor(h.time) * CR.TUNE.timeBonusPerSec)}`);
    set('aimHint', !h.targeting, 'hidden');
  }

  CR.UI = { $, money, show, hideAll, icons, legend, thumb, setToggle, SOUND_ON, SOUND_OFF, levelGrid, shop, toast, hud };
})();
