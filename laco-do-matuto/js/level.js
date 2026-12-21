/* level.js: montagem determinística de cada fase.
   A mesma fase gera sempre o mesmo pasto, então nada depende de sorte. */
(function () {
  const { W, H, PIVOT, FIELD_TOP, TUNE, ITEMS, LEVELS } = CR;

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const lerp = (a, b, k) => a + (b - a) * k;

  function hits(it, x, y, r) {
    const dx = (x - it.x) / (it.rx + r), dy = (y - it.y) / (it.ry + r);
    return dx * dx + dy * dy <= 1;
  }

  // Primeiro item atingido por um laço lançado no ângulo a (0 = para baixo).
  function raycast(items, a, step) {
    const sx = Math.sin(a), sy = Math.cos(a);
    step = step || 6;
    for (let L = TUNE.idleLen; L < 1600; L += step) {
      const x = PIVOT.x + sx * L, y = PIVOT.y + sy * L;
      if (x < 0 || x > W || y > H) return null;
      for (const it of items) if (!it.gone && !it.caught && hits(it, x, y, TUNE.tipR)) return { item: it, dist: L };
    }
    return null;
  }

  function make(type, x, y, r) {
    const d = ITEMS[type];
    const it = { type, kind: d.kind, x, y, x0: x, rx: d.rx, ry: d.ry, pull: d.pull, value: d.value, phase: r() * 6.28, face: r() < 0.5 ? -1 : 1 };
    it.flip = it.phase > 3.14;
    if (type === 'mound') {
      const s = r();
      it.size = s;
      it.rx = lerp(d.rx[0], d.rx[1], s); it.ry = lerp(d.ry[0], d.ry[1], s);
      it.pull = lerp(d.pull[0], d.pull[1], s);
    }
    if (type === 'bag') it.value = Math.round(lerp(d.value[0], d.value[1], r()) / 10) * 10;
    return it;
  }

  const ZONES = {
    calf: [340, 760], cow: [430, 960], elite: [760, 1060],
    bag: [420, 1050], mound: [380, 1000], wire: [460, 1020]
  };

  function inReach(x, y) {
    const a = Math.atan2(x - PIVOT.x, y - PIVOT.y);
    return Math.abs(a) < TUNE.swingAmp - 0.1 && x > 46 && x < W - 46 && y < H - 40;
  }
  function free(items, it, pad) {
    for (const o of items) {
      const dx = (o.x - it.x) / (o.rx + it.rx + pad), dy = (o.y - it.y) / (o.ry + it.ry + pad);
      if (dx * dx + dy * dy < 1) return false;
    }
    return true;
  }

  function place(items, type, r, tries) {
    const [y0, y1] = ZONES[type];
    for (let k = 0; k < (tries || 400); k++) {
      const y = lerp(y0, y1, r());
      const x = lerp(60, W - 60, r());
      if (!inReach(x, y)) continue;
      const it = make(type, x, y, r);
      if (type === 'elite') it.x0 = it.x;
      const pad = type === 'elite' ? ITEMS.elite.walkRange + 14 : 14;
      if (free(items, it, pad)) { items.push(it); return it; }
    }
    return null;
  }

  // Coloca um obstáculo no caminho de um alvo, mas sem fechar todos os ângulos.
  function guard(items, target, type, r) {
    const ang = Math.atan2(target.x - PIVOT.x, target.y - PIVOT.y);
    const dist = Math.hypot(target.x - PIVOT.x, target.y - PIVOT.y);
    for (let k = 0; k < 60; k++) {
      const f = lerp(0.55, 0.8, r());
      const side = (r() < 0.5 ? -1 : 1) * lerp(0.04, 0.12, r());
      const a = ang + side, d = dist * f;
      const x = PIVOT.x + Math.sin(a) * d, y = PIVOT.y + Math.cos(a) * d;
      if (y < FIELD_TOP + 60 || !inReach(x, y)) continue;
      const it = make(type, x, y, r);
      if (!free(items, it, 8)) continue;
      items.push(it);
      if (fair(items)) return it;
      items.pop();
    }
    return null;
  }

  // O alvo pode ser laçado por algum ângulo sem bater antes em outro item da lista?
  function reachable(items, target) {
    const dx = target.x - PIVOT.x, dy = target.y - PIVOT.y;
    const ang = Math.atan2(dx, dy), dist = Math.hypot(dx, dy);
    const w = Math.asin(Math.min(1, (Math.max(target.rx, target.ry) + TUNE.tipR) / dist));
    const lo = Math.max(-TUNE.swingAmp, ang - w), hi = Math.min(TUNE.swingAmp, ang + w);
    for (let a = lo; a <= hi; a += 0.004) {
      const h = raycast(items, a, 6);
      if (h && h.item === target) return true;
    }
    return false;
  }

  // Nenhum obstáculo pode esconder por completo um animal ou saco.
  function fair(items) {
    const obs = items.filter(i => i.kind === 'obstacle');
    return items.every(v => v.kind === 'obstacle' || reachable(obs.concat([v]), v));
  }

  function placeObstacle(items, type, r) {
    for (let k = 0; k < 40; k++) {
      const it = place(items, type, r, 200);
      if (!it) return null;
      if (fair(items)) return it;
      items.splice(items.indexOf(it), 1);
    }
    return null;
  }

  function generate(index, opts) {
    opts = opts || {};
    const L = LEVELS[index];
    const r = rng(9173 + index * 7919);
    const items = [];
    const counts = {
      elite: L.elite, cow: L.cow, calf: L.calf, bag: L.bag
    };
    if (opts.capim) {
      counts.calf = Math.ceil(L.calf * 1.5);
      counts.cow = Math.ceil(L.cow * 1.4);
    }
    // animais valiosos primeiro, mais fundo
    for (let i = 0; i < counts.elite; i++) place(items, 'elite', r);
    for (let i = 0; i < L.cow; i++) place(items, 'cow', r);
    for (let i = 0; i < L.calf; i++) place(items, 'calf', r);
    for (let i = 0; i < counts.bag; i++) place(items, 'bag', r);

    // obstáculos estratégicos: na frente de elites, depois dos adultos mais fundos
    const targets = items.filter(i => i.type === 'elite')
      .concat(items.filter(i => i.type === 'cow').sort((a, b) => b.y - a.y));
    let mounds = L.mound, wires = L.wire;
    for (let g = 0; g < L.guard && g < targets.length; g++) {
      const useWire = wires > 0 && (g % 2 === 0 || mounds === 0);
      if (useWire ? wires <= 0 : mounds <= 0) continue;
      if (guard(items, targets[g], useWire ? 'wire' : 'mound', r)) useWire ? wires-- : mounds--;
    }
    for (let i = 0; i < wires; i++) placeObstacle(items, 'wire', r);
    for (let i = 0; i < mounds; i++) placeObstacle(items, 'mound', r);

    // Capim: animais extras entram depois, com outra semente, sem mudar o resto
    if (opts.capim) {
      const r2 = rng(5501 + index * 313);
      for (let i = L.cow; i < counts.cow; i++) place(items, 'cow', r2);
      for (let i = L.calf; i < counts.calf; i++) place(items, 'calf', r2);
    }
    items.forEach((it, i) => (it.id = i));
    return items;
  }

  CR.Level = { generate, raycast, hits, reachable, rng };
})();
