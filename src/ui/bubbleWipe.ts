// A bubble transition: bubbles rise from the bottom and swell until they fill the screen, the scene changes behind them,
// then they pop one by one to reveal it. Used for the first load, the Pet Store doors and the tank-upgrade restart.
// Drawn on one canvas (no images). With "reduce motion" it is a plain fade.

interface Bubble {
  x: number;
  y: number;
  r: number;
  /** when it starts to grow (cover) and when it pops (reveal), seconds */
  grow: number;
  pop: number;
  wob: number;
}

const COVER_TIME = 0.42; // how long one bubble takes to swell
const POP_TIME = 0.22;
const font = '800 24px ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

class Wipe {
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
  private text = "";
  private onCovered: (() => void) | null = null;
  private onDone: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
    const c = this.canvas;
    c.id = "bubbleWipe";
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:auto;touch-action:none";
    document.body.appendChild(c);
    this.size();
    this.layout();
  }

  private size() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  /** a jittered grid of big bubbles, so the screen is always completely covered once they have swollen */
  private layout() {
    const cell = Math.max(this.w, this.h) / 7.5;
    const cols = Math.ceil(this.w / cell) + 1, rows = Math.ceil(this.h / cell) + 1;
    const list: Bubble[] = [];
    for (let j = -0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const x = (i - 0.5 + 0.5 * (j % 2) + (Math.random() - 0.5) * 0.35) * cell;
        const y = (j - 0.5 + (Math.random() - 0.5) * 0.35) * cell;
        list.push({
          x,
          y,
          r: cell * (0.78 + Math.random() * 0.3),
          grow: clamp01((this.h - y) / this.h) * 0.42 + Math.random() * 0.14, // the bottom swells first
          pop: Math.random() * 0.5,
          wob: Math.random() * 6.28,
        });
      }
    // a handful of smaller bubbles in between, for a livelier look
    for (let k = 0; k < 14; k++) {
      const y = Math.random() * this.h;
      list.push({ x: Math.random() * this.w, y, r: cell * (0.22 + Math.random() * 0.3), grow: clamp01((this.h - y) / this.h) * 0.42 + Math.random() * 0.2, pop: Math.random() * 0.5, wob: Math.random() * 6.28 });
    }
    this.bubbles = list;
    this.coverEnd = Math.max(...list.map((b) => b.grow)) + COVER_TIME;
    this.revealEnd = Math.max(...list.map((b) => b.pop)) + POP_TIME;
  }

  /** start swelling; `onCovered` runs once the screen is completely covered */
  cover(onCovered: () => void) {
    this.onCovered = onCovered;
    this.phase = "cover";
    this.begin();
  }

  /** start already covered (the first load hands over from the plain loading screen) */
  startCovered() {
    this.phase = "hold";
    this.begin();
    this.phaseAt = this.t0;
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
    const alive = (now - this.t0) / 1000;

    if (this.phase === "cover" && since >= this.coverEnd) {
      this.phase = "hold";
      this.phaseAt = now;
      const cb = this.onCovered;
      this.onCovered = null;
      cb?.();
    }

    let all = true;
    if (this.phase !== "reveal" || since < this.revealEnd) {
      // back to front: smaller ones last so they sit on top
      for (const b of this.bubbles) {
        let k = 1, alpha = 1, ring = 0;
        if (this.phase === "cover") {
          const g = clamp01((since - b.grow) / COVER_TIME);
          if (g < 1) all = false;
          k = g <= 0 ? 0 : easeOutBack(g);
          if (g <= 0) continue;
        } else if (this.phase === "reveal") {
          const p = (since - b.pop) / POP_TIME;
          if (p >= 1) continue;
          if (p > 0) {
            k = 1 + p * 0.14;
            alpha = 1 - p;
            ring = p;
          }
        }
        // a gentle bob while it holds
        const bob = this.phase === "cover" ? 0 : Math.sin(alive * 2 + b.wob) * 0.012;
        const rise = this.phase === "cover" ? (1 - clamp01((since - b.grow) / COVER_TIME)) * 50 : 0;
        this.bubble(b.x, b.y + rise, b.r * (k + bob), alpha, ring);
      }
    }

    if (this.phase === "hold" || (this.phase === "cover" && all) || (this.phase === "reveal" && since < 0.18)) {
      const a = this.phase === "reveal" ? 1 - since / 0.18 : clamp01(since / 0.2 + (this.phase === "cover" ? 1 : 0));
      if (this.text) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = font;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = '800 30px ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif';
        ctx.lineJoin = "round";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "#16627a";
        ctx.strokeText(this.text, this.w / 2, this.h / 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(this.text, this.w / 2, this.h / 2);
        ctx.restore();
      }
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

  private bubble(x: number, y: number, r: number, alpha: number, ring: number) {
    if (r <= 0.5) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
    g.addColorStop(0, "#e2faff");
    g.addColorStop(0.35, "#8fe0f0");
    g.addColorStop(0.8, "#3fb0d0");
    g.addColorStop(1, "#2a8fb4");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.2832);
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.045);
    ctx.strokeStyle = "rgba(240,253,255,0.85)";
    ctx.stroke();
    // the shine
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.17, r * 0.1, -0.7, 0, 6.2832);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.18, y - r * 0.62, r * 0.045, 0, 6.2832);
    ctx.fill();
    if (ring > 0) {
      // the pop: a quick ring flying outward
      ctx.globalAlpha = (1 - ring) * 0.9;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, r * (1 + ring * 0.35), 0, 6.2832);
      ctx.stroke();
    }
    ctx.restore();
  }
}

let current: Wipe | null = null;

/** swell bubbles over the screen; resolves once it is completely covered (the wipe stays up until `bubbleReveal`) */
export function bubbleCover(text = ""): Promise<void> {
  if (current) return Promise.resolve();
  if (reduced()) return fadeCover(text);
  current = new Wipe(text);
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
export async function bubbleWipe(swap: () => void, text = "", hold = 260) {
  if (current) return;
  await bubbleCover(text);
  swap();
  await new Promise((r) => setTimeout(r, hold));
  await bubbleReveal();
}

/** the first load: the plain loading screen hands over to a covered wipe, which then pops away */
export async function bubbleOpen(text: string, hold = 150) {
  if (current) return;
  if (reduced()) {
    await fadeCover(text);
  } else {
    current = new Wipe(text);
    current.startCovered();
  }
  await new Promise((r) => setTimeout(r, hold));
  await bubbleReveal();
}

// ---- reduced motion: a plain fade instead of bubbles
function fadeCover(text: string): Promise<void> {
  const el = document.createElement("canvas");
  el.id = "bubbleWipe";
  el.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60;background:#2a8fb4;opacity:0;transition:opacity .25s";
  document.body.appendChild(el);
  void text;
  current = { canvas: el } as unknown as Wipe;
  requestAnimationFrame(() => (el.style.opacity = "1"));
  return new Promise((r) => setTimeout(r, 260));
}
function fadeOut(el: HTMLElement): Promise<void> {
  el.style.opacity = "0";
  return new Promise((r) => setTimeout(() => { el.remove(); r(); }, 280));
}
