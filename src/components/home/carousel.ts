const N = 5;
export const mod = (i: number, n = N) => ((i % n) + n) % n;

/**
 * Stato e input del carosello: rotella, trackpad, trascinamento, swipe, frecce.
 * La posizione `pos` e' espressa in fotogrammi (frazionaria durante il movimento);
 * a fine gesto la pellicola si aggancia SEMPRE a un fotogramma intero.
 */
export class Carousel {
  pos: number;
  target: number;
  /** velocita' forzata (fotogrammi/s), usata dalla transizione */
  speed = 0;
  /** indice (0..4) del fotogramma centrale */
  index: number;

  onIndex?: (i: number) => void;
  onStep?: () => void; // scatto: cambia il fotogramma piu' vicino al centro
  onOpen?: (i: number) => void; // clic sul fotogramma centrale
  /** hit-test fornito dalla scena: dato un punto schermo, offset in fotogrammi (0 = centro) oppure null */
  hit?: (clientX: number, clientY: number) => number | null;

  private lastRound: number;
  private gestureStart = 0;
  private wheelTimer = 0;
  private wheelActive = false;
  private drag: { x: number; y: number; pos0: number; moved: boolean; vx: number; lt: number; lx: number; ly: number } | null = null;
  private el: HTMLElement | null = null;

  constructor(initial = 0) {
    this.pos = this.target = initial;
    this.index = mod(Math.round(initial));
    this.lastRound = Math.round(initial);
  }

  /** Reimposta la posizione (es. ritorno dalla pagina di una voce). */
  reset(i: number) {
    this.pos = this.target = i;
    this.lastRound = i;
    this.index = mod(i);
  }

  goTo(i: number) {
    this.target = i;
  }
  step(d: number) {
    this.target = Math.round(this.target) + d;
  }

  update(dt: number) {
    if (this.speed > 0) {
      this.pos += this.speed * dt;
      this.target = this.pos;
    } else {
      this.pos += (this.target - this.pos) * (1 - Math.exp(-dt * 9));
      if (Math.abs(this.target - this.pos) < 0.0005) this.pos = this.target;
    }
    const r = Math.round(this.pos);
    if (r !== this.lastRound) {
      this.lastRound = r;
      this.onStep?.();
      const idx = mod(r);
      if (idx !== this.index) {
        this.index = idx;
        this.onIndex?.(idx);
      }
    }
  }

  attach(el: HTMLElement) {
    this.el = el;
    const onWheel = (e: WheelEvent) => {
      if (this.speed > 0) return;
      e.preventDefault();
      if (!this.wheelActive) {
        this.wheelActive = true;
        this.gestureStart = Math.round(this.target);
      }
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 400 : 1;
      const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit;
      this.target += d * 0.0026;
      clearTimeout(this.wheelTimer);
      this.wheelTimer = window.setTimeout(() => {
        const delta = this.target - this.gestureStart;
        // anche un singolo scatto di rotella (piccolo) muove di un fotogramma
        this.target = Math.abs(delta) > 0.12 ? this.gestureStart + Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta))) : this.gestureStart;
        this.wheelActive = false;
      }, 120);
    };
    const onDown = (e: PointerEvent) => {
      if (this.speed > 0 || (e.target as HTMLElement).closest('[data-ui]')) return;
      this.drag = { x: e.clientX, y: e.clientY, pos0: this.target, moved: false, vx: 0, lt: performance.now(), lx: e.clientX, ly: e.clientY };
      el.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const d = this.drag;
      if (!d) {
        const h = this.hit?.(e.clientX, e.clientY);
        el.style.cursor = h === null || h === undefined ? '' : 'pointer';
        return;
      }
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 7) d.moved = true;
      if (!d.moved) return;
      const px = Math.max(140, el.clientWidth * 0.3);
      const dom = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      this.target = d.pos0 - dom / px;
      const now = performance.now();
      const ddom = Math.abs(dx) >= Math.abs(dy) ? e.clientX - d.lx : e.clientY - d.ly;
      const dtm = Math.max(1, now - d.lt);
      d.vx = 0.8 * d.vx + 0.2 * (ddom / dtm); // px/ms
      d.lt = now;
      d.lx = e.clientX;
      d.ly = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      el.releasePointerCapture?.(e.pointerId);
      if (d.moved) {
        const px = Math.max(140, el.clientWidth * 0.3);
        const flick = Math.max(-1.5, Math.min(1.5, (-d.vx * 1000) / px * 0.18));
        this.target = Math.round(this.target + flick);
        if (this.target === d.pos0 && Math.abs(d.vx) > 0.3) this.target += Math.sign(-d.vx);
        return;
      }
      // tocco/clic semplice: hit-test sui fotogrammi
      const h = this.hit?.(e.clientX, e.clientY);
      if (h === null || h === undefined) return;
      if (h === 0) this.onOpen?.(this.index);
      else this.target = Math.round(this.target) + h;
    };
    const onKey = (e: KeyboardEvent) => {
      if (this.speed > 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.step(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.step(-1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        if ((e.target as HTMLElement)?.closest?.('button,a')) return;
        e.preventDefault();
        this.onOpen?.(this.index);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      clearTimeout(this.wheelTimer);
    };
  }
}
