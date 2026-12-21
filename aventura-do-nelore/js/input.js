// input.js: joystick virtual (ou setas), botões de ação e teclado.
export class Input {
  constructor() {
    this.dx = 0; this.dy = 0;
    this.pulse = { bomb: false, giant: false, kick: false, detonate: false };
    this.keys = new Set();
    this.mode = 'joystick';
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.onAction = null;
    this.bindKeys();
  }

  setMode(m) { this.mode = m; document.body.classList.toggle('dpad', m === 'dpad'); }

  /** Lê o estado do passo atual; os botões valem uma vez só. */
  read() {
    let dx = this.dx, dy = this.dy;
    const k = this.keys;
    const kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    const ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    if (kx || ky) { dx = kx; dy = ky; }
    const out = { dx, dy, ...this.pulse };
    this.pulse = { bomb: false, giant: false, kick: false, detonate: false };
    return out;
  }

  clear() { this.dx = this.dy = 0; this.keys.clear(); this.pulse = { bomb: false, giant: false, kick: false, detonate: false }; this.stickEnd(); }

  press(name) { this.pulse[name] = true; if (this.onAction) this.onAction(name); }

  bindKeys() {
    window.addEventListener('keydown', e => {
      if (e.repeat && !e.code.startsWith('Arrow')) return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyJ') { this.press('bomb'); e.preventDefault(); }
      if (e.code === 'KeyK' || e.code === 'KeyX') this.press('kick');
      if (e.code === 'KeyG' || e.code === 'ShiftLeft') this.press('giant');
      if (e.code === 'KeyE' || e.code === 'KeyL') this.press('detonate');
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
  }

  /** Joystick flutuante: encosta o dedo em qualquer ponto da área e arrasta. */
  bindStick(zone, base, knob) {
    this.stickEls = { zone, base, knob };
    const R = () => base.offsetWidth * 0.42;
    const start = e => {
      if (this.mode !== 'joystick') return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      if (this.stick.id !== null) return;
      this.stick.id = t.identifier ?? 'mouse';
      const zr = zone.getBoundingClientRect();
      this.stick.ox = t.clientX; this.stick.oy = t.clientY;
      base.style.left = (t.clientX - zr.left) + 'px'; base.style.top = (t.clientY - zr.top) + 'px';
      base.classList.add('on');
      move(e);
      e.preventDefault();
    };
    const move = e => {
      if (this.stick.id === null) return;
      const list = e.changedTouches ? [...e.changedTouches] : [e];
      const t = list.find(x => (x.identifier ?? 'mouse') === this.stick.id);
      if (!t) return;
      let vx = t.clientX - this.stick.ox, vy = t.clientY - this.stick.oy;
      const r = R(), len = Math.hypot(vx, vy);
      if (len > r) { // a base acompanha o dedo se ele for longe
        const ex = (len - r) / len;
        this.stick.ox += vx * ex; this.stick.oy += vy * ex;
        const zr = zone.getBoundingClientRect();
        base.style.left = (this.stick.ox - zr.left) + 'px'; base.style.top = (this.stick.oy - zr.top) + 'px';
        vx *= r / len; vy *= r / len;
      }
      knob.style.transform = `translate(${vx}px, ${vy}px)`;
      const dead = r * 0.22;
      if (Math.hypot(vx, vy) < dead) { this.dx = this.dy = 0; return; }
      this.dx = vx / r; this.dy = vy / r;
      e.preventDefault();
    };
    const end = e => {
      const list = e.changedTouches ? [...e.changedTouches] : [e];
      if (!list.some(x => (x.identifier ?? 'mouse') === this.stick.id)) return;
      this.stickEnd();
    };
    zone.addEventListener('touchstart', start, { passive: false });
    zone.addEventListener('touchmove', move, { passive: false });
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
    zone.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
  }

  stickEnd() {
    this.stick.id = null; this.dx = this.dy = 0;
    if (this.stickEls) { this.stickEls.knob.style.transform = ''; this.stickEls.base.classList.remove('on'); this.stickEls.base.style.left = ''; this.stickEls.base.style.top = ''; }
  }

  /** Cruz direcional: quatro botões (segurar = andar). */
  bindDpad(buttons) {
    for (const b of buttons) {
      const [dx, dy] = b.dataset.dir.split(',').map(Number);
      const on = e => { this.dx = dx; this.dy = dy; b.classList.add('on'); e.preventDefault(); };
      const off = e => { if (this.dx === dx && this.dy === dy) { this.dx = this.dy = 0; } b.classList.remove('on'); };
      b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off); b.addEventListener('touchcancel', off);
      b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); b.addEventListener('mouseleave', off);
    }
  }

  bindButton(el, name) {
    const fire = e => { e.preventDefault(); e.stopPropagation(); el.classList.add('on'); this.press(name); };
    const off = () => el.classList.remove('on');
    el.addEventListener('touchstart', fire, { passive: false });
    el.addEventListener('touchend', off); el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', e => { if (e.button === 0) fire(e); });
    el.addEventListener('mouseup', off); el.addEventListener('mouseleave', off);
  }
}
