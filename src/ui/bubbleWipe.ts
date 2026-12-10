// The loading screen: a screen of soap bubbles. They rise from the bottom and swell until they fill the screen, the scene
// changes behind them, then they pop one by one to reveal it. It is the first thing you see on load (see bubbleBoot.ts),
// and plays again for the Pet Store doors and the tank-upgrade restart. Drawn on one canvas, no images.
// With "reduce motion" it is a plain fade.
import { prefs } from "../prefs";

interface Bubble {
  x: number;
  y: number;
  r: number;
  /** when it starts to swell (cover) and when it pops (reveal), seconds */
  grow: number;
  pop: number;
  wob: number;
}

const SWELL = 0.38; // how long one bubble takes to swell
const POP = 0.2;
const TAU = Math.PI * 2;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutBack = (t: number) => 1 + 2.1 * Math.pow(t - 1, 3) + 1.1 * Math.pow(t - 1, 2);

const reduced = () => prefs.reducedMotion;

/**
 * Handing the bubble screen across a page reload (switching tanks, a tank upgrade): the page about to reload stores the
 * bubbles' layout seed and a picture of the last frame. The new page's head script shows the picture on its very first
 * paint (see index.html), then bubbleBoot rebuilds the same bubbles in the same places, bobbing in step (their motion
 * runs on the wall clock), so it looks like one loading screen, not two.
 */
const SEED_KEY = "splashscreen.wipeSeed";
const SNAP_KEY = "splashscreen.wipeSnap";

/** small seeded random generator (mulberry32), so a layout can be rebuilt exactly */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Wipe {
  readonly canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private bubbles: Bubble[] = [];
  private raf = 0;
  private t0 = 0;
  private phase: "cover" | "hold" | "reveal" = "cover";
  private phaseAt = 0;
  private coverEnd = 0;
  private revealEnd = 0;
  private onCovered: (() => void) | null = null;
  private onDone: (() => void) | null = null;
  readonly seed: number;
  private rand: () => number;

  constructor(seed = Math.floor(Math.random() * 2 ** 31)) {
    this.seed = seed;
    this.rand = seeded(seed);
    const c = this.canvas;
    c.id = "bubbleWipe";
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:auto;touch-action:none";
    document.body.appendChild(c);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    c.width = Math.round(this.w * this.dpr);
    c.height = Math.round(this.h * this.dpr);
    this.layout();
  }

  /** a foam of bubbles of every size: a few big ones, lots of small ones. The water behind them covers the gaps. */
  private layout() {
    const { w, h } = this;
    const unit = Math.min(w, h) / 700;
    const list: Bubble[] = [];
    const add = (r: number) => {
      const y = this.rand() * (h + r) ;
      list.push({ x: this.rand() * w, y, r, grow: clamp01((h - y) / h) * 0.5 + this.rand() * 0.12, pop: this.rand() * 0.55, wob: this.rand() * TAU });
    };
    const big = 7 + Math.round(unit * 2);
    for (let i = 0; i < big; i++) add((90 + this.rand() * 90) * unit);
    const n = Math.min(260, Math.round((w * h) / 5200));
    for (let i = 0; i < n; i++) add((10 + Math.pow(this.rand(), 2.2) * 80) * unit);
    list.sort((a, b) => b.r - a.r); // big ones underneath, small ones on top
    this.bubbles = list;
    this.coverEnd = Math.max(...list.map((b) => b.grow)) + SWELL;
    this.revealEnd = Math.max(...list.map((b) => b.pop)) + POP;
  }

  /** start swelling; `onCovered` runs once the screen is completely covered */
  cover(onCovered: () => void) {
    this.onCovered = onCovered;
    this.phase = "cover";
    this.begin();
  }

  /** start already covered (the first load) */
  startCovered() {
    this.phase = "hold";
    this.begin();
  }

  reveal(onDone: () => void) {
    this.onDone = onDone;
    this.phase = "reveal";
    this.phaseAt = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private begin() {
    this.t0 = this.phaseAt = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    const since = (now - this.phaseAt) / 1000;
    // the drift and bob run on the wall clock, so a page that picks the screen up after a reload carries on in step
    const alive = ((performance.timeOrigin + now) / 1000) % 3600;

    if (this.phase === "cover" && since >= this.coverEnd) {
      this.phase = "hold";
      this.phaseAt = now;
      const cb = this.onCovered;
      this.onCovered = null;
      cb?.();
    }

    // the water the bubbles sit in: it rises while they swell, and drains away as they pop
    this.water(this.phase === "cover" ? clamp01(since / (this.coverEnd * 0.92)) : 1, this.phase === "reveal" ? clamp01(1 - since / (this.revealEnd * 0.9)) : 1);

    for (const b of this.bubbles) {
      let k = 1, alpha = 1, ring = 0;
      if (this.phase === "cover") {
        const g = clamp01((since - b.grow) / SWELL);
        if (g <= 0) continue;
        k = easeOutBack(g);
      } else if (this.phase === "reveal") {
        const p = (since - b.pop) / POP;
        if (p >= 1) continue;
        if (p > 0) {
          k = 1 + p * 0.12;
          alpha = 1 - p;
          ring = p;
        }
      }
      const bob = this.phase === "cover" ? 0 : Math.sin(alive * 1.6 + b.wob) * 0.012;
      const rise = this.phase === "cover" ? (1 - clamp01((since - b.grow) / SWELL)) * 40 : 0;
      this.bubble(b.x + Math.sin(alive * 0.9 + b.wob) * 1.5, b.y + rise, b.r * (k + bob), alpha, ring);
    }

    if (this.phase === "reveal" && since >= this.revealEnd) {
      this.canvas.remove();
      const cb = this.onDone;
      this.onDone = null;
      cb?.();
      return;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  /** deep water that fills from the bottom (rise 0..1), fading out as `alpha` drops */
  private water(rise: number, alpha: number) {
    if (alpha <= 0 || rise <= 0) return;
    const { ctx, w, h } = this;
    const top = h * (1 - rise * 1.12);
    const g = ctx.createLinearGradient(0, top, 0, top + h * 0.12 + 1);
    g.addColorStop(0, "rgba(22,98,122,0)");
    g.addColorStop(1, "rgba(22,98,122,1)");
    ctx.save();
    ctx.globalAlpha = alpha;
    // a soft surface line, then the full colour below it
    ctx.fillStyle = g;
    ctx.fillRect(0, top, w, h * 0.12 + 1);
    const body = ctx.createLinearGradient(0, top, 0, h);
    body.addColorStop(0, "#1a6f88");
    body.addColorStop(1, "#0d3e52");
    ctx.fillStyle = body;
    ctx.fillRect(0, top + h * 0.12, w, h);
    ctx.restore();
  }

  /** a soap bubble: nearly clear in the middle, a bright rim with a faint rainbow sheen, soft window reflections */
  private bubble(x: number, y: number, r: number, alpha: number, ring: number) {
    if (r <= 0.6) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    // body: clear centre, a tinted, brighter edge (the fresnel look)
    const body = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    body.addColorStop(0, "rgba(150,225,245,0.10)");
    body.addColorStop(0.7, "rgba(120,210,238,0.18)");
    body.addColorStop(0.92, "rgba(170,235,255,0.42)");
    body.addColorStop(1, "rgba(220,250,255,0.62)");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // thin rim, with a rainbow sheen drifting round it
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.strokeStyle = "rgba(235,252,255,0.7)";
    ctx.stroke();
    if (r > 14) {
      const sheen = (a0: number, a1: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(1.5, r * 0.05);
        ctx.beginPath();
        ctx.arc(x, y, r * 0.93, a0, a1);
        ctx.stroke();
      };
      sheen(-2.6, -1.5, "rgba(255,150,210,0.30)");
      sheen(-1.4, -0.5, "rgba(255,230,150,0.24)");
      sheen(0.5, 1.5, "rgba(120,255,235,0.30)");
      sheen(1.6, 2.5, "rgba(170,150,255,0.26)");
    }
    // soft window reflection, top left, fading out (no hard outline)
    const hx = x - r * 0.42, hy = y - r * 0.44;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-0.75);
    ctx.scale(1, 0.55);
    const hl = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.3);
    hl.addColorStop(0, "rgba(255,255,255,0.85)");
    hl.addColorStop(0.6, "rgba(255,255,255,0.3)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
    // a faint crescent of bounced light, bottom right
    if (r > 14) {
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.78, 0.35, 1.15);
      ctx.stroke();
    }
    if (ring > 0) {
      // the pop: a quick ring flying outward
      ctx.globalAlpha = (1 - ring) * 0.8;
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + ring * 0.35), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}

let current: Wipe | null = null;

/** swell bubbles over the screen; resolves once it is completely covered (it stays up until `bubbleReveal`) */
export function bubbleCover(): Promise<void> {
  if (current) return Promise.resolve();
  if (reduced()) return fadeCover();
  current = new Wipe();
  return new Promise((res) => current!.cover(res));
}

/** pop the bubbles one by one; resolves when the scene is fully visible */
export function bubbleReveal(): Promise<void> {
  const w = current;
  if (!w) return Promise.resolve();
  current = null;
  if (reduced()) return fadeOut(w.canvas);
  return new Promise((res) => w.reveal(res));
}

/** cover, change the scene, hold a beat, then reveal. Re-entrant calls are ignored. */
export async function bubbleWipe(swap: () => void, hold = 260) {
  if (current) return;
  await bubbleCover();
  swap();
  await new Promise((r) => setTimeout(r, hold));
  await bubbleReveal();
}

/** the first load: the page starts under a screen of bubbles (bubbleBoot.ts); once the game has drawn, they pop away */
export async function bubbleOpen(hold = 150) {
  if (current) return;
  const boot = (window as unknown as { __bubbleBoot?: Wipe }).__bubbleBoot;
  if (boot) {
    current = boot;
    delete (window as unknown as { __bubbleBoot?: Wipe }).__bubbleBoot;
  } else if (reduced()) {
    await fadeCover();
  } else {
    current = new Wipe();
    current.startCovered();
  }
  await new Promise((r) => setTimeout(r, hold));
  await bubbleReveal();
}

/** start the covered screen at once (called by the tiny script at the top of the page) */
export function bubbleBoot() {
  if (current || (window as unknown as { __bubbleBoot?: Wipe }).__bubbleBoot) return;
  // after a reload behind the bubbles, rebuild the very same ones
  let seed: number | undefined;
  try {
    const s = sessionStorage.getItem(SEED_KEY);
    if (s) seed = +s;
    sessionStorage.removeItem(SEED_KEY);
    sessionStorage.removeItem(SNAP_KEY);
  } catch {
    /* private mode */
  }
  const w = new Wipe(seed);
  w.startCovered();
  (window as unknown as { __bubbleBoot?: Wipe }).__bubbleBoot = w;
  // once the live bubbles have drawn (they cover everything), drop the still picture the page started with
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      document.documentElement.classList.remove("resume");
      document.getElementById("wipeSnap")?.remove();
    }),
  );
}

/** the screen is covered and the page is about to reload: store what the next page needs to carry the bubbles on */
export function bubbleHandoff() {
  const w = current;
  try {
    if (w instanceof Wipe && !reduced()) {
      sessionStorage.setItem(SEED_KEY, String(w.seed));
      sessionStorage.setItem(SNAP_KEY, w.canvas.toDataURL("image/jpeg", 0.85));
    } else sessionStorage.setItem(SNAP_KEY, "color"); // reduced motion: a plain fade colour
  } catch {
    /* storage full or private mode: the next page just starts its own bubbles */
  }
}

// ---- reduced motion: a plain fade instead of bubbles
function fadeCover(): Promise<void> {
  const el = document.createElement("canvas");
  el.id = "bubbleWipe";
  el.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60;background:#1a6f88;opacity:0;transition:opacity .25s";
  document.body.appendChild(el);
  current = { canvas: el } as unknown as Wipe;
  requestAnimationFrame(() => (el.style.opacity = "1"));
  return new Promise((r) => setTimeout(r, 260));
}
function fadeOut(el: HTMLElement): Promise<void> {
  el.style.opacity = "0";
  el.style.transition = "opacity .28s";
  return new Promise((r) => setTimeout(() => { el.remove(); r(); }, 300));
}
