// Heads-up display: money, environment gauges, toasts, floating "+$" text, 2D/3D layer switching.
import { sound } from "../audio";
import * as THREE from "three";
import { CHECKIN_SECONDS } from "../config";
import { icon, iconText, type IconName } from "./icons";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const fmtMoney = (cents: number) => (cents / 100).toFixed(2);

export type GaugeLevel = "ok" | "warn" | "bad";
interface Gauge {
  el: HTMLElement;
  bar: HTMLElement;
  val: HTMLElement;
  last: string;
  lastLvl: GaugeLevel;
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

  constructor() {
    const g = $("gauges");
    const defs: [string, IconName, string][] = [
      ["clean", "sparkle", "Cleanliness"],
      ["o2", "bubbles", "Oxygen"],
      ["temp", "temp", "Temperature"],
      ["pop", "fish", "Population"],
      ["food", "feed", "Fish hunger (full = good)"],
      ["mood", "heart", "Fish happiness"],
    ];
    for (const [key, ic, title] of defs) {
      const el = document.createElement("div");
      el.className = "gauge";
      el.title = title;
      el.innerHTML = `<i>${icon(ic)}</i><div class="bar"><u></u></div><span></span>`;
      g.appendChild(el);
      this.gauges.set(key, { el, bar: el.querySelector("u")!, val: el.querySelector("span")!, last: "", lastLvl: "ok" });
    }
  }

  setGauge(key: string, frac: number, text: string, lvl: GaugeLevel) {
    const g = this.gauges.get(key)!;
    if (g.last !== text) {
      g.val.textContent = text;
      g.bar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%";
      g.last = text;
    }
    if (g.lastLvl !== lvl) {
      g.el.classList.toggle("warn", lvl === "warn");
      g.el.classList.toggle("bad", lvl === "bad");
      g.lastLvl = lvl;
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

  toast(msg: string, ic?: IconName) {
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
      sx = (_v.x * 0.5 + 0.5) * window.innerWidth;
      sy = (-_v.y * 0.5 + 0.5) * window.innerHeight;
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
