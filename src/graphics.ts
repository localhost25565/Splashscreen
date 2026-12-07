// Graphics quality (Low / High): one saved preference plus the knobs the renderer reads.
//   Low  - clean and light: grounding shadows, soft vignette, capped resolution. Easy on phones.
//   High - adds light shafts, drifting motes, finer caustics, rim-lit fish and full resolution.
// Everything stays procedural (no textures) and the adaptive resolution still guards the frame rate.
export type Quality = "low" | "high";

const KEY = "splashscreen.gfx.v1";

function load(): Quality {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "low" || v === "high") return v;
  } catch {
    /* private mode */
  }
  // first run: phones start on Low, everything else on High (the player can switch any time)
  return window.matchMedia?.("(pointer: coarse)").matches ? "low" : "high";
}

/** shared uniforms the shaders read (changing .value switches an effect on or off live, no recompile) */
export const gfxUniforms = {
  /** fish rim light strength */
  rim: { value: 0 },
  /** finer second layer of floor caustics */
  caustic2: { value: 0 },
};

type Listener = (q: Quality) => void;
const listeners = new Set<Listener>();
let current: Quality = load();

function apply() {
  const high = current === "high";
  gfxUniforms.rim.value = high ? 0.22 : 0;
  gfxUniforms.caustic2.value = high ? 1 : 0;
  document.documentElement.dataset.gfx = current;
}
apply();

export const graphics = {
  get quality() {
    return current;
  },
  get high() {
    return current === "high";
  },
  set(q: Quality) {
    if (q === current) return;
    current = q;
    try {
      localStorage.setItem(KEY, q);
    } catch {
      /* ignore */
    }
    apply();
    for (const l of listeners) l(q);
  },
  /** run `fn` now and whenever the quality changes */
  onChange(fn: Listener) {
    listeners.add(fn);
    fn(current);
  },
  /** highest device-pixel ratio worth rendering at this quality */
  maxPixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    return current === "high" ? Math.min(dpr, coarse ? 1.75 : 2) : Math.min(dpr, 1.25);
  },
};
