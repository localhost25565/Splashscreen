// Graphics quality (Auto / Low / High): one saved preference plus the knobs the renderer reads.
//   Auto - picks Low or High for the device and drops to Low (for good) if the game runs slow.
//   Low  - clean and light: grounding shadows, soft vignette, capped resolution. Easy on phones.
//   High - adds light shafts, drifting motes, finer caustics, rim-lit fish and full resolution.
// Everything stays procedural (no textures) and the adaptive resolution still guards the frame rate.
export type Quality = "low" | "high";
export type GfxMode = Quality | "auto";

const KEY = "splashscreen.gfx.v1";
const SLOW_KEY = "splashscreen.gfx.slow";

function loadMode(): GfxMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "low" || v === "high" || v === "auto") return v;
  } catch {
    /* private mode */
  }
  return "auto"; // first run: let the game decide
}
function loadSlow(): boolean {
  try {
    return localStorage.getItem(SLOW_KEY) === "1";
  } catch {
    return false;
  }
}
const save = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
/** what Auto picks: phones start on Low, everything else on High, unless this device already proved slow */
function autoPick(): Quality {
  if (slow) return "low";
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
let slow = loadSlow();
let mode: GfxMode = loadMode();
let current: Quality = mode === "auto" ? autoPick() : mode;

function apply() {
  const high = current === "high";
  gfxUniforms.rim.value = high ? 0.22 : 0;
  gfxUniforms.caustic2.value = high ? 1 : 0;
  document.documentElement.dataset.gfx = current;
}
apply();

function resolve(q: Quality) {
  if (q === current) return;
  current = q;
  apply();
  for (const l of listeners) l(q);
}

export const graphics = {
  get quality() {
    return current;
  },
  get high() {
    return current === "high";
  },
  /** the player's choice: Auto, Low or High */
  get mode() {
    return mode;
  },
  setMode(m: GfxMode) {
    mode = m;
    save(KEY, m);
    if (m === "auto") {
      slow = false; // choosing Auto again gives the device a fresh try
      save(SLOW_KEY, "0");
    }
    resolve(m === "auto" ? autoPick() : m);
  },
  /** the frame loop calls this when High can't keep up: in Auto mode, step down to Low. Returns true if it did. */
  reportSlow() {
    if (mode !== "auto" || current !== "high") return false;
    slow = true;
    save(SLOW_KEY, "1");
    resolve("low");
    return true;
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
