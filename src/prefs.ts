// Comfort settings saved on the device: reduced motion and the left-handed 3D layout.
// Each one is a class on <html>, so CSS can react to it without any extra wiring.
const MOTION_KEY = "splashscreen.motion.v1"; // "1" reduce, "0" full motion, missing = follow the device setting
const LEFTY_KEY = "splashscreen.lefty.v1"; // "1" = joystick on the right, dash and exit on the left

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode
  }
}
function write(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* ignore */
  }
}

const systemReduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

let motionPref = read(MOTION_KEY);
let lefty = read(LEFTY_KEY) === "1";

function apply() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.classList.toggle("reduce-motion", prefs.reducedMotion);
  html.classList.toggle("lefty", lefty);
}

export const prefs = {
  /** true when animations should be cut down: the player's choice, or the device setting if they never chose */
  get reducedMotion() {
    return motionPref === null ? systemReduced() : motionPref === "1";
  },
  setReducedMotion(v: boolean) {
    motionPref = v ? "1" : "0";
    write(MOTION_KEY, motionPref);
    apply();
  },
  get leftHanded() {
    return lefty;
  },
  setLeftHanded(v: boolean) {
    lefty = v;
    write(LEFTY_KEY, v ? "1" : "0");
    apply();
  },
};

apply();
// following the device setting: keep up if it changes while the game is open
if (typeof matchMedia === "function") {
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => motionPref === null && apply());
}
