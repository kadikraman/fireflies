/*
 * Pulse-coupled oscillator field (Mirollo & Strogatz, 1990) plus readouts.
 * The engine owns a main canvas, and optional phase-wheel and sparkline
 * canvases drawn in the same frame.
 *
 * Ported from the design project's firefly-engine.js.
 */

const TAU = Math.PI * 2;
const PERIOD = 2.6;

/*
 * Coupling is normalised against a fixed reference field, and the sight
 * radius scales with the stage, so two stages of different size run
 * identical physics at identical settings.
 */
const REF_AREA = 1020 * 930;

export interface FireflyParams {
  count: number;
  coupling: number;
  radius: number;
  spread: number;
  movement: boolean;
}

export interface FireflyEngineOptions {
  glow?: string;
  trails?: boolean;
  bg?: string;
  onTick?: (R: number, label: string, cycles: number) => void;
}

interface Firefly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  th: number;
  om: number;
  fl: number;
  refr: number;
}

interface Ripple {
  x: number;
  y: number;
  t: number;
}

interface AuxCanvas extends HTMLCanvasElement {
  _w?: number;
  _h?: number;
}

function gauss(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
}

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class FireflyEngine {
  p: FireflyParams = { count: 420, coupling: 0.16, radius: 150, spread: 0.08, movement: false };

  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bg: string;
  private onTick: FireflyEngineOptions['onTick'];
  trails: boolean;

  private f: Firefly[] = [];
  private w = 800;
  private h = 600;
  private R = 0;
  private psi = 0;
  private cycles = 0;
  private hist: number[] = [];
  private readonly histMax = 200;
  private histTick = 0;
  private hover = -1;
  private px = -1;
  private py = -1;
  private ripples: Ripple[] = [];
  private running = true;
  private visible = true;
  private frame = 0;
  private last: number;

  private glow = '#b5abfc';
  private rgb: [number, number, number] = [181, 171, 252];
  private sprite!: HTMLCanvasElement;

  private wheel: AuxCanvas | null = null;
  private spark: AuxCanvas | null = null;

  private grid: number[][] | null = null;
  private cols = 0;
  private rows = 0;
  private cellSize = 0;

  private raf = 0;
  private ro: ResizeObserver | null = null;
  private io: IntersectionObserver | null = null;
  private downAt = 0;
  private downType = 'mouse';
  private onMove: (e: PointerEvent) => void;
  private onLeave: () => void;
  private onDown: (e: PointerEvent) => void;
  private onUp: () => void;

  constructor(canvas: HTMLCanvasElement, opts: FireflyEngineOptions = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.bg = opts.bg ?? '#0e0f19';
    this.trails = opts.trails !== false;
    this.onTick = opts.onTick;

    this.setGlow(opts.glow ?? '#b5abfc');
    this.measure();
    this.reset();

    this.onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      this.px = (e.clientX - r.left) * (this.w / r.width);
      this.py = (e.clientY - r.top) * (this.h / r.height);
    };
    this.onLeave = () => {
      this.px = -1;
      this.py = -1;
      this.hover = -1;
    };
    /*
     * Mouse: hover shows the neighbourhood, click flashes at once.
     * Touch: a quick tap flashes; touch-and-hold shows the neighbourhood
     * instead (the finger position feeds the same hover path), and lifting
     * the finger clears it.
     */
    this.onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      this.px = (e.clientX - r.left) * (this.w / r.width);
      this.py = (e.clientY - r.top) * (this.h / r.height);
      this.downType = e.pointerType || 'mouse';
      if (this.downType === 'mouse') {
        if (this.hover >= 0) this.forceFlash(this.hover);
        else this.forceFlash(this.nearest(this.px, this.py, 1e9));
      } else {
        this.downAt = performance.now();
        this.hover = this.nearest(this.px, this.py, 26);
      }
    };
    this.onUp = () => {
      if (this.downType === 'mouse') return;
      if (performance.now() - this.downAt < 300 && this.px >= 0) {
        this.forceFlash(this.nearest(this.px, this.py, 1e9));
      }
      this.px = -1;
      this.py = -1;
      this.hover = -1;
    };
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);

    this.ro = new ResizeObserver(() => this.measure());
    this.ro.observe(canvas);
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(
        (es) => {
          this.visible = es[0].isIntersecting;
        },
        { threshold: 0.01 }
      );
      this.io.observe(canvas);
    }

    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  private rEff(): number {
    return this.p.radius * Math.sqrt((this.w * this.h) / REF_AREA);
  }

  setGlow(hex: string): void {
    this.glow = hex;
    const rgb = hexToRgb(hex);
    const s = 128;
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `rgba(${rgb.join(',')},1)`);
    grad.addColorStop(0.14, `rgba(${rgb.join(',')},0.72)`);
    grad.addColorStop(0.42, `rgba(${rgb.join(',')},0.18)`);
    grad.addColorStop(1, `rgba(${rgb.join(',')},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    this.sprite = c;
    this.rgb = rgb;
  }

  private measure(): void {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ow = this.w;
    const oh = this.h;
    this.w = r.width;
    this.h = r.height;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.f.length && ow && oh) {
      const sx = this.w / ow;
      const sy = this.h / oh;
      for (const o of this.f) {
        o.x *= sx;
        o.y *= sy;
      }
    }
  }

  private omega(): number {
    return 1 / (PERIOD * Math.max(0.35, 1 + this.p.spread * gauss()));
  }

  private makeFirefly(): Firefly {
    const a = Math.random() * TAU;
    const sp = 6 + Math.random() * 10;
    return {
      x: Math.random() * this.w,
      y: Math.random() * this.h,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      th: Math.random(),
      om: this.omega(),
      fl: 0,
      refr: 0,
    };
  }

  reset(): void {
    const f: Firefly[] = [];
    for (let i = 0; i < this.p.count; i++) f.push(this.makeFirefly());
    this.f = f;
    this.hist = [];
    this.cycles = 0;
  }

  rescatter(): void {
    for (const o of this.f) {
      o.th = Math.random();
      o.fl = 0;
      o.refr = 0;
    }
    this.hist = [];
  }

  setParams(p: Partial<FireflyParams>): void {
    const rebuild = p.count != null && p.count !== this.p.count;
    const respread = p.spread != null && p.spread !== this.p.spread;
    Object.assign(this.p, p);
    if (rebuild) this.resizeSwarm(this.p.count);
    else if (respread) for (const o of this.f) o.om = this.omega();
  }

  private resizeSwarm(n: number): void {
    const f = this.f;
    while (f.length > n) f.pop();
    while (f.length < n) f.push(this.makeFirefly());
  }

  preset(name: 'chaos' | 'cascade' | 'islands'): FireflyParams {
    if (name === 'chaos') this.setParams({ coupling: 0.015, radius: 60, spread: 0.3 });
    else if (name === 'cascade') this.setParams({ coupling: 0.26, radius: 210, spread: 0.05 });
    else if (name === 'islands') this.setParams({ coupling: 0.34, radius: 64, spread: 0.03 });
    this.rescatter();
    return this.p;
  }

  private nearest(x: number, y: number, maxD: number): number {
    let best = -1;
    let bd = maxD * maxD;
    const f = this.f;
    for (let i = 0; i < f.length; i++) {
      const dx = f[i].x - x;
      const dy = f[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  forceFlash(i: number): void {
    if (i < 0) return;
    const fi = this.f[i];
    fi.th = 0;
    fi.fl = 1.35;
    fi.refr = 0.16 * PERIOD;
    this.ripples.push({ x: fi.x, y: fi.y, t: 0 });
    this.pulse([i]);
  }

  /* one round of nudges from a set of firing indices; returns new firers */
  private pulse(firers: number[]): number[] {
    const f = this.f;
    const p = this.p;
    const r = this.rEff();
    const r2 = r * r;
    const dens = (f.length * Math.PI * p.radius * p.radius) / REF_AREA;
    const eps = p.coupling / Math.max(1, dens / 10);
    const next: number[] = [];
    if (!this.grid) this.buildGrid();
    const g = this.grid!;
    const cell = this.cellSize;
    const cols = this.cols;
    const rows = this.rows;
    const span = Math.ceil(r / cell);
    for (const q of firers) {
      const a = f[q];
      const cx = Math.floor(a.x / cell);
      const cy = Math.floor(a.y / cell);
      for (let gy = Math.max(0, cy - span); gy <= Math.min(rows - 1, cy + span); gy++) {
        for (let gx = Math.max(0, cx - span); gx <= Math.min(cols - 1, cx + span); gx++) {
          const b = g[gy * cols + gx];
          for (const j of b) {
            const o = f[j];
            if (o === a || o.refr > 0) continue;
            const dx = o.x - a.x;
            const dy = o.y - a.y;
            if (dx * dx + dy * dy > r2) continue;
            o.th += eps;
            if (o.th >= 1) {
              o.th = 0;
              o.fl = 1.15;
              o.refr = 0.16 * PERIOD;
              next.push(j);
            }
          }
        }
      }
    }
    return next;
  }

  private buildGrid(): void {
    const cell = Math.max(28, Math.min(this.rEff(), 260));
    const cols = Math.max(1, Math.ceil(this.w / cell));
    const rows = Math.max(1, Math.ceil(this.h / cell));
    if (!this.grid || this.cols !== cols || this.rows !== rows) {
      this.grid = new Array(cols * rows);
      for (let i = 0; i < cols * rows; i++) this.grid[i] = [];
      this.cols = cols;
      this.rows = rows;
    } else {
      for (const bucket of this.grid) bucket.length = 0;
    }
    this.cellSize = cell;
    for (let n = 0; n < this.f.length; n++) {
      const gx = Math.min(cols - 1, Math.max(0, Math.floor(this.f[n].x / cell)));
      const gy = Math.min(rows - 1, Math.max(0, Math.floor(this.f[n].y / cell)));
      this.grid[gy * cols + gx].push(n);
    }
  }

  private step(dt: number): void {
    const f = this.f;
    const p = this.p;
    if (p.movement) {
      for (const o of f) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.x < 0) o.x += this.w;
        else if (o.x > this.w) o.x -= this.w;
        if (o.y < 0) o.y += this.h;
        else if (o.y > this.h) o.y -= this.h;
      }
    }
    this.buildGrid();
    let firers: number[] = [];
    for (let i = 0; i < f.length; i++) {
      const o = f[i];
      o.refr = Math.max(0, o.refr - dt);
      o.fl *= Math.exp(-dt / 0.15);
      o.th += o.om * dt;
      if (o.th >= 1) {
        o.th -= 1;
        o.fl = 1.15;
        o.refr = 0.16 * PERIOD;
        firers.push(i);
        this.cycles++;
      }
    }
    let round = 0;
    while (firers.length && round < 3) {
      firers = this.pulse(firers);
      round++;
    }

    let sx = 0;
    let sy = 0;
    for (const o of f) {
      const a = o.th * TAU;
      sx += Math.cos(a);
      sy += Math.sin(a);
    }
    const n = Math.max(1, f.length);
    this.R = Math.sqrt(sx * sx + sy * sy) / n;
    this.psi = Math.atan2(sy, sx);

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].t += dt;
      if (this.ripples[i].t > 0.9) this.ripples.splice(i, 1);
    }

    if (this.px >= 0) this.hover = this.nearest(this.px, this.py, 26);
    this.histTick += dt;
    if (this.histTick > 0.1) {
      this.histTick = 0;
      this.hist.push(this.R);
      if (this.hist.length > this.histMax) this.hist.shift();
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    const f = this.f;
    const w = this.w;
    const h = this.h;
    ctx.globalCompositeOperation = 'source-over';
    if (this.trails) {
      ctx.fillStyle = 'rgba(14,15,25,0.45)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = this.bg;
      ctx.fillRect(0, 0, w, h);
    }

    /* hover neighbourhood, under the swarm */
    if (this.hover >= 0) {
      const hf = f[this.hover];
      const r = this.rEff();
      ctx.save();
      ctx.strokeStyle = 'rgba(145,132,217,0.30)';
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hf.x, hf.y, r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(145,132,217,0.16)';
      ctx.beginPath();
      for (const o of f) {
        if (o === hf) continue;
        const dx = o.x - hf.x;
        const dy = o.y - hf.y;
        if (dx * dx + dy * dy <= r * r) {
          ctx.moveTo(hf.x, hf.y);
          ctx.lineTo(o.x, o.y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    /* resting dots — the field is legible even when nobody is flashing */
    ctx.fillStyle = 'rgba(150,154,175,0.42)';
    for (const o of f) {
      ctx.beginPath();
      ctx.arc(o.x, o.y, 1.15, 0, TAU);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'lighter';
    const sp = this.sprite;
    for (const o of f) {
      const charge = Math.pow(o.th, 6);
      const v = Math.max(charge * 0.34, Math.min(1.2, o.fl));
      if (v < 0.02) continue;
      const s = 8 + 52 * v;
      ctx.globalAlpha = Math.min(1, 0.1 + 0.9 * v);
      ctx.drawImage(sp, o.x - s / 2, o.y - s / 2, s, s);
      if (v > 0.25) {
        ctx.globalAlpha = Math.min(1, v);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(o.x, o.y, 1.0 + 0.9 * v, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    for (const rp of this.ripples) {
      const t = rp.t / 0.9;
      ctx.strokeStyle = `rgba(${this.rgb.join(',')},${(0.4 * (1 - t)).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, 8 + t * 150, 0, TAU);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    if (this.hover >= 0) {
      const hh = f[this.hover];
      ctx.strokeStyle = 'rgba(210,206,253,0.9)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(hh.x, hh.y, 6, 0, TAU);
      ctx.stroke();
    }
  }

  setAux(wheel: HTMLCanvasElement | null, spark: HTMLCanvasElement | null): void {
    this.wheel = wheel;
    this.spark = spark;
    this.fit(this.wheel);
    this.fit(this.spark);
  }

  private fit(c: AuxCanvas | null): void {
    if (!c) return;
    const r = c.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    c.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    c._w = r.width;
    c._h = r.height;
  }

  private drawWheel(): void {
    const c = this.wheel;
    if (!c || !c._w) return;
    const g = c.getContext('2d')!;
    const w = c._w;
    const h = c._h!;
    const cx = w / 2;
    const cy = h / 2;
    const rad = Math.min(w, h) / 2 - 9;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(233,233,237,0.14)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, rad, 0, TAU);
    g.stroke();
    const f = this.f;
    const stepN = Math.max(1, Math.floor(f.length / 320));
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < f.length; i += stepN) {
      const a = f[i].th * TAU - Math.PI / 2;
      const rr = rad * (0.8 + ((i * 0.618) % 1) * 0.2);
      const v = Math.max(0.25, Math.min(1, f[i].fl));
      g.fillStyle = `rgba(${this.rgb.join(',')},${(0.25 + 0.75 * v).toFixed(3)})`;
      g.beginPath();
      g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.5 + v, 0, TAU);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    const pa = this.psi - Math.PI / 2;
    g.strokeStyle = '#9184d9';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(pa) * rad * this.R, cy + Math.sin(pa) * rad * this.R);
    g.stroke();
    g.fillStyle = '#9184d9';
    g.beginPath();
    g.arc(cx, cy, 2, 0, TAU);
    g.fill();
  }

  private drawSpark(): void {
    const c = this.spark;
    if (!c || !c._w) return;
    const g = c.getContext('2d')!;
    const w = c._w;
    const h = c._h!;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(233,233,237,0.10)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, h - 0.5);
    g.lineTo(w, h - 0.5);
    g.stroke();
    const n = this.hist.length;
    if (n < 2) return;
    const stepX = w / (this.histMax - 1);
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const x = i * stepX;
      const y = h - 2 - this.hist[i] * (h - 4);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokeStyle = '#9184d9';
    g.lineWidth = 1.5;
    g.stroke();
    g.lineTo((n - 1) * stepX, h);
    g.lineTo(0, h);
    g.closePath();
    g.fillStyle = 'rgba(145,132,217,0.14)';
    g.fill();
  }

  private label(): string {
    const R = this.R;
    if (R < 0.28) return 'scattered';
    if (R < 0.55) return 'gathering';
    if (R < 0.82) return 'converging';
    return 'in step';
  }

  private loop(now: number): void {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.running || !this.visible || dt <= 0) return;
    this.frame++;
    this.step(dt);
    this.draw();
    if (this.frame % 2 === 0) {
      this.drawWheel();
      this.drawSpark();
    }
    if (this.onTick && this.frame % 4 === 0) this.onTick(this.R, this.label(), this.cycles);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    if (this.ro) this.ro.disconnect();
    if (this.io) this.io.disconnect();
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
  }
}
