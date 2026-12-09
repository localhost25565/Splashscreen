// Haptics: a tiny phone buzz on feeding, buying and earning. Off-switch lives in Settings.
// navigator.vibrate exists on Android browsers. iOS Safari has none, but since iOS 18 tapping a switch-style checkbox
// gives a light system tick, so on iPhone each buzz clicks a hidden one (a single tick, no patterns, and only while the
// buzz comes from a tap). Anywhere else the setting shows but explains it isn't available.
const KEY = "splashscreen.haptics.v1";

let on = true;
try {
  on = localStorage.getItem(KEY) !== "0";
} catch {
  /* private mode */
}

const vibrate = typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
/** iPhone / iPad Safari (iPads report a Mac user agent, but with touch points) with the `switch` checkbox */
const iosSwitch =
  !vibrate &&
  typeof document !== "undefined" &&
  /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) &&
  navigator.maxTouchPoints > 1 &&
  "switch" in HTMLInputElement.prototype;
const PATTERNS = { tap: 8, coin: 14, buy: [14, 40, 22], nope: [30, 50, 30] } as const;

let tick: HTMLLabelElement | null = null;
function iosTick() {
  if (!tick) {
    tick = document.createElement("label");
    tick.setAttribute("aria-hidden", "true");
    tick.style.cssText = "position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    tick.appendChild(input);
    document.body.appendChild(tick);
  }
  tick.click();
}

export const haptics = {
  /** this browser can buzz at all (the Settings switch is greyed out when not) */
  supported: vibrate || iosSwitch,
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
  /** set while the home tank is simulated off screen (Pet Store open): no buzzes from it */
  hushed: false,
  buzz(kind: keyof typeof PATTERNS) {
    if (!on || this.hushed) return;
    try {
      if (vibrate) navigator.vibrate(PATTERNS[kind] as number | number[]);
      else if (iosSwitch) iosTick();
    } catch {
      /* some browsers throw without a recent tap */
    }
  },
};
