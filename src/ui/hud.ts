// Heads-up display: money, environment gauges, toasts, floating "+$" text, 2D/3D layer switching.
import { sound } from "../audio";
import * as THREE from "three";
import { CHECKIN_SECONDS } from "../config";
import { icon, iconText, type IconName } from "./icons";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Size of the game area in CSS px. Use this, not window.innerWidth/innerHeight (see fitApp). */
export const appSize = { w: window.innerWidth, h: window.innerHeight };

/**
 * Size #app to the real screen. iOS home-screen apps with a see-through status bar report a
 * viewport that is short by the status-bar height, which left an empty bar along the bottom.
 * There, the screen size is the true size of the app.
 */
export function fitApp() {
  let w = window.innerWidth, h = window.innerHeight;
  const iosHomeScreen = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (iosHomeScreen) {
    const portrait = w < h;
    const sw = portrait ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
    const sh = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    // only a status-bar-sized gap; anything bigger is a real viewport change
    if (Math.abs(sw - w) < 2 && sh > h && sh - h <= 80) h = sh;
  }
  appSize.w = w;
  appSize.h = h;
  document.documentElement.style.setProperty("--app-h", h + "px");
}

export const fmtMoney = (cents: number) => (cents / 100).toFixed(2);

export type GaugeLevel = "ok" | "warn" | "bad";
interface Gauge {
  el: HTMLElement;
  bar: HTMLElement;
  val: HTMLElement;
  last: string;
  lastLvl: GaugeLevel;
  /** short label + pill shown on the main screen while this gauge is in trouble */
  label: string;
  alert: HTMLButtonElement;
}

const _v = new THREE.Vector3();

export class Hud {
  private gauges = new Map<string, Gauge>();
  private moneyEl = $("moneyVal");
  private moneyPill = $("money");
  private ring = $("checkinRing") as unknown as SVGCircleElement;
  private floaters = $("floaters");
  private toasts = $("toasts");
  private lastCents = -1;

  /** tapping a warning pill opens the Tank panel */
  onAlert: () => void = () => {};

  constructor() {
    const g = $("gauges");
    const alerts = $("alerts");
    const defs: [string, IconName, string, string][] = [
      ["clean", "sparkle", "Cleanliness", "Dirty water"],
      ["o2", "bubbles", "Oxygen", "Low oxygen"],
      ["temp", "temp", "Temperature", "Wrong temp"],
      ["pop", "fish", "Population", "Overcrowded"],
      ["food", "feed", "Fish hunger (full = good)", "Hungry fish"],
      ["mood", "heart", "Fish happiness", "Unhappy fish"],
    ];
    for (const [key, ic, title, label] of defs) {
      const el = document.createElement("div");
      el.className = "gauge";
      el.title = title;
      el.innerHTML = `<i>${icon(ic)}</i><div class="bar"><u></u></div><span></span>`;
      g.appendChild(el);
      const alert = document.createElement("button");
      alert.className = "alert hidden";
      alert.innerHTML = `<i>${icon(ic)}</i><b>${label}</b><span></span>`;
      alert.addEventListener("click", () => this.onAlert());
      alerts.appendChild(alert);
      this.gauges.set(key, { el, bar: el.querySelector("u")!, val: el.querySelector("span")!, last: "", lastLvl: "ok", label, alert });
    }
  }

  setGauge(key: string, frac: number, text: string, lvl: GaugeLevel) {
    const g = this.gauges.get(key)!;
    if (g.last !== text) {
      g.val.textContent = text;
      g.alert.querySelector("span")!.textContent = text;
      g.bar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%";
      g.last = text;
    }
    if (g.lastLvl !== lvl) {
      g.el.classList.toggle("warn", lvl === "warn");
      g.el.classList.toggle("bad", lvl === "bad");
      g.lastLvl = lvl;
      g.alert.classList.toggle("hidden", lvl === "ok");
      g.alert.classList.toggle("warn", lvl === "warn");
      g.alert.classList.toggle("bad", lvl === "bad");
    }
  }

  setMoney(cents: number, checkinLeft: number) {
    if (cents !== this.lastCents) {
      if (cents > this.lastCents && this.lastCents >= 0) {
        this.moneyPill.classList.remove("bump");
        void this.moneyPill.offsetWidth;
        this.moneyPill.classList.add("bump");
      }
      this.moneyEl.textContent = fmtMoney(cents);
      $("shopMoney").textContent = fmtMoney(cents);
      this.lastCents = cents;
    }
    const frac = 1 - checkinLeft / CHECKIN_SECONDS;
    this.ring.style.strokeDashoffset = String(94.2 * (1 - frac));
  }

  private toastAt = new Map<string, number>();
  toast(msg: string, ic?: IconName) {
    // the same message again within 3 s is spam (held key, mashed button): ignore it
    const now = performance.now();
    if (now - (this.toastAt.get(msg) ?? -1e9) < 3000) return;
    this.toastAt.set(msg, now);
    sound.notify();
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = iconText(ic, msg);
    this.toasts.appendChild(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild!.remove();
    setTimeout(() => t.remove(), 3300);
  }

  /** Floating "+$0.20" at a world position (or screen point). */
  floatAt(text: string, world: THREE.Vector3 | null, camera: THREE.Camera, sx = 0, sy = 0, color?: string) {
    if (world) {
      _v.copy(world).project(camera);
      if (_v.z > 1) return;
      sx = (_v.x * 0.5 + 0.5) * appSize.w;
      sy = (-_v.y * 0.5 + 0.5) * appSize.h;
    }
    const el = document.createElement("div");
    el.className = "floater";
    el.textContent = text;
    if (color) el.style.color = color;
    this.floaters.appendChild(el);
    const anim = el.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) translate(-50%, -50%) scale(0.7)`, opacity: 0 },
        { transform: `translate(${sx}px, ${sy - 20}px) translate(-50%, -50%) scale(1.1)`, opacity: 1, offset: 0.2 },
        { transform: `translate(${sx}px, ${sy - 70}px) translate(-50%, -50%) scale(1)`, opacity: 0 },
      ],
      { duration: 1200, easing: "ease-out" },
    );
    anim.onfinish = () => el.remove();
    if (this.floaters.children.length > 24) this.floaters.firstChild!.remove();
  }

  show3D(on: boolean) {
    $("hud2d").classList.toggle("hidden", on);
    $("hud3d").classList.toggle("hidden", !on);
  }

  private lastHint = "";
  hint(text: string, ic?: IconName) {
    const key = (ic ?? "") + "|" + text;
    if (this.lastHint === key) return;
    this.lastHint = key;
    $("hint").innerHTML = iconText(ic, text);
  }
}
