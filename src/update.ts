// Seamless updates. A new build installs in the background (scripts/build.ts: its service worker waits instead of
// taking over). It is only switched on at a moment nobody is playing, then the page reloads onto it:
//  - at start-up, still behind the loading bubbles: the player just sees the usual boot;
//  - while the game is paused or the pet store is open (nothing is being played);
//  - when the tab or app goes to the background: the game is saved, and the new version is there on return
//    (not while the tank floats in its own picture-in-picture window: it is still being watched there).
// A game being played is never reloaded under the player's hands.
import { bubbleHandoff } from "./ui/bubbleWipe";

const CHECK_EVERY = 30 * 60 * 1000; // ask the server for a new build every 30 minutes while the game is open

let applyNow = () => {};
let held = () => false;
/** while this says so, going to the background doesn't reload onto a new build (the tank is in a floating window) */
export const holdUpdatesWhile = (f: () => boolean) => void (held = f);
/** switch to a downloaded build now, if there is one (a no-op otherwise): call it at a quiet moment, such as a pause or the store opening */
export const applyUpdate = () => applyNow();

export function initUpdates(save: () => void) {
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator && isSecureContext) void run(save);
}

async function run(save: () => void) {
  let reg: ServiceWorkerRegistration;
  try {
    reg = await navigator.serviceWorker.register("./sw.js");
  } catch {
    return; // no service worker (private mode, blocked): the game still updates on the next plain reload
  }
  const hadController = !!navigator.serviceWorker.controller; // false on the very first install: nothing to replace
  let applying = false;

  const apply = () => {
    if (reg.waiting && !applying) {
      applying = true;
      reg.waiting.postMessage("activate");
    }
  };
  applyNow = apply;
  // the new worker took over: reload onto it (progress is saved first, and the next page shows its own boot bubbles)
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || !applying) return;
    save();
    bubbleHandoff();
    location.reload();
  });

  // a build already downloaded in an earlier visit: switch to it now, while the page is still starting up
  if (!document.hidden && reg.waiting && hadController && !(window as unknown as { __booted?: boolean }).__booted) apply();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !held()) apply();
    else void reg.update().catch(() => {});
  });
  setInterval(() => void reg.update().catch(() => {}), CHECK_EVERY);
  void reg.update().catch(() => {});
}
