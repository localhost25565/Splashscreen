// Haptics: a tiny phone buzz on feeding, buying and earning. Off-switch lives in Settings.
// navigator.vibrate exists on Android browsers; iOS Safari has none, so the setting is hidden there.
const KEY = "splashscreen.haptics.v1";

let on = true;
try {
  on = localStorage.getItem(KEY) !== "0";
} catch {
  /* private mode */
}

const supported = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
const PATTERNS = { tap: 8, coin: 14, buy: [14, 40, 22], nope: [30, 50, 30] } as const;

export const haptics = {
  supported,
  get enabled() {
    return on;
  },
  set(v: boolean) {
    on = v;
    try {
      localStorage.setItem(KEY, v ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (v) this.buzz("tap");
  },
  buzz(kind: keyof typeof PATTERNS) {
    if (!on || !supported) return;
    try {
      navigator.vibrate(PATTERNS[kind] as number | number[]);
    } catch {
      /* some browsers throw without a recent tap */
    }
  },
};
