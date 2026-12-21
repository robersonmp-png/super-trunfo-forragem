/* engine.js: regras e física da partida, sem desenho nem DOM.
   A tela lê o estado e os eventos (this.events) para tocar sons e efeitos. */
(function () {
  const { W, H, PIVOT, TUNE, LEVELS, ITEMS } = CR;

  class Engine {
    constructor(index, opts) {
      opts = opts || {};
      this.index = index;
      this.level = LEVELS[index];
      this.goal = this.level.goal;
      this.timeLeft = this.level.time;
      this.strength = opts.leite ? TUNE.milkStrength : 1;
      this.alicates = opts.alicates || 0;
      this.items = CR.Level.generate(index, { capim: !!opts.capim });
      this.earned = 0;
      this.elites = 0;
      this.catches = 0;
      this.t = 0;
      this.ended = false;
      this.result = null;
      this.targeting = false;
      this.lastPull = false;
      this.events = [];
      this.lasso = { phase: 0, angle: 0, len: TUNE.idleLen, state: 'swing', caught: null, snag: 0, pullSpeed: 0 };
      this.lastTick = Math.ceil(this.timeLeft);
    }

    tip() {
      const l = this.lasso;
      return { x: PIVOT.x + Math.sin(l.angle) * l.len, y: PIVOT.y + Math.cos(l.angle) * l.len };
    }
    emit(type, data) { this.events.push(Object.assign({ type }, data || {})); }
    valuablesLeft() { return this.items.some(i => !i.gone && i.kind !== 'obstacle' && !i.caught); }

    throw() {
      const l = this.lasso;
      if (this.ended || l.state !== 'swing' || this.timeLeft <= 0) return false;
      if (this.targeting) { this.targeting = false; return false; }
      l.state = 'throw';
      this.emit('throw');
      return true;
    }

    useAlicate() {
      const l = this.lasso;
      if (this.ended || this.alicates <= 0) return false;
      if ((l.state === 'pull' || l.state === 'snag') && l.caught && l.caught.kind === 'obstacle') {
        this.destroy(l.caught);
        l.caught = null;
        l.state = 'pull';
        return 'cut';
      }
      if (l.state === 'swing') {
        this.targeting = !this.targeting;
        return 'target';
      }
      return false;
    }

    // Toque no pasto enquanto o alicate está escolhido
    targetAt(x, y) {
      if (!this.targeting) return false;
      this.targeting = false;
      let best = null, bd = 1e9;
      for (const it of this.items) {
        if (it.gone || it.kind !== 'obstacle' || it.caught) continue;
        if (CR.Level.hits(it, x, y, 26)) {
          const d = Math.hypot(it.x - x, it.y - y);
          if (d < bd) { bd = d; best = it; }
        }
      }
      if (!best) { this.emit('miss'); return false; }
      this.destroy(best);
      return true;
    }

    destroy(it) {
      it.gone = true;
      it.caught = false;
      this.alicates--;
      this.emit('cut', { item: it, x: it.x, y: it.y });
    }

    finishEarly() {
      if (this.ended || this.earned < this.goal || this.lasso.state !== 'swing') return false;
      this.end('early');
      return true;
    }

    end(reason) {
      if (this.ended) return;
      this.ended = true;
      this.targeting = false;
      const ok = this.earned >= this.goal;
      const timeBonus = ok && reason !== 'time' ? Math.floor(Math.max(0, this.timeLeft)) * TUNE.timeBonusPerSec : 0;
      const eliteBonus = this.elites * TUNE.eliteBonus;
      this.result = {
        ok, reason, earned: this.earned, goal: this.goal, elites: this.elites, catches: this.catches,
        timeBonus, eliteBonus: ok ? eliteBonus : 0,
        total: this.earned + timeBonus + (ok ? eliteBonus : 0),
        alicates: this.alicates
      };
      this.emit('end', { result: this.result });
    }

    update(dt) {
      if (this.ended) return;
      this.t += dt;
      const l = this.lasso;

      // relógio
      if (!this.lastPull) {
        this.timeLeft -= dt;
        const s = Math.ceil(this.timeLeft);
        if (s < this.lastTick) { this.lastTick = s; if (s <= 10 && s > 0) this.emit('tick', { s }); }
        if (this.timeLeft <= 0) {
          this.timeLeft = 0;
          if ((l.state === 'pull' || l.state === 'snag') && l.caught && l.caught.kind !== 'obstacle') {
            this.lastPull = true; // termina de puxar o último animal
            this.emit('lastpull');
          } else { this.end('time'); return; }
        }
      }

      // elites caminham devagar pelo pasto
      for (const it of this.items) {
        if (it.type === 'elite' && !it.caught && !it.gone) {
          const d = ITEMS.elite;
          const nx = it.x0 + Math.sin(it.phase + this.t * d.walk / d.walkRange) * d.walkRange;
          it.face = nx < it.x ? -1 : 1;
          it.x = nx;
        }
      }

      if (l.state === 'swing') {
        l.phase += dt;
        l.angle = TUNE.swingAmp * Math.sin((2 * Math.PI * l.phase) / TUNE.swingPeriod);
        l.len = TUNE.idleLen;
      } else if (l.state === 'throw') {
        let move = TUNE.throwSpeed * dt;
        while (move > 0 && l.state === 'throw') {
          const s = Math.min(8, move);
          move -= s;
          l.len += s;
          const p = this.tip();
          const B = this.bounds || { x0: 0, x1: W, y1: H };
          if (p.x < B.x0 || p.x > B.x1 || p.y > B.y1) { l.state = 'pull'; this.emit('empty'); break; }
          for (const it of this.items) {
            if (it.gone || it.caught) continue;
            if (CR.Level.hits(it, p.x, p.y, TUNE.tipR)) {
              it.caught = true;
              l.caught = it;
              // o laço envolve o ponto de contato
              l.len = Math.hypot(it.x - PIVOT.x, it.y - PIVOT.y) - it.ry * 0.55;
              l.angle = Math.atan2(it.x - PIVOT.x, it.y - PIVOT.y);
              if (it.type === 'wire') { l.state = 'snag'; l.snag = TUNE.snagTime; this.emit('snag', { item: it }); }
              else { l.state = 'pull'; this.emit('catch', { item: it }); }
              break;
            }
          }
        }
      } else if (l.state === 'snag') {
        l.snag -= dt;
        if (l.snag <= 0) l.state = 'pull';
      } else if (l.state === 'pull') {
        const sp = (l.caught ? l.caught.pull : TUNE.emptyPull) * this.strength;
        l.pullSpeed = sp;
        l.len -= sp * dt;
        if (l.caught) {
          const p = this.tip();
          l.caught.x = p.x + Math.sin(l.angle) * l.caught.ry * 0.55;
          l.caught.y = p.y + Math.cos(l.angle) * l.caught.ry * 0.55;
        }
        if (l.len <= TUNE.idleLen) {
          l.len = TUNE.idleLen;
          const it = l.caught;
          l.caught = null;
          l.state = 'swing';
          if (it) {
            it.gone = true;
            it.caught = false;
            this.catches++;
            if (it.value > 0) {
              this.earned += it.value;
              if (it.type === 'elite') this.elites++;
              this.emit('deliver', { item: it, value: it.value });
            } else this.emit('dump', { item: it });
          }
          if (this.lastPull) { this.end('time'); return; }
          if (!this.valuablesLeft()) { this.end('clear'); return; }
        }
      }
    }
  }

  CR.Engine = Engine;
})();
