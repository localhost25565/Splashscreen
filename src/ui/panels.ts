// Supplies sheet (plants, decor, gear, food) + Tank Controls sheet.
// Fish are bought by browsing the pet store tanks (store/petStore.ts).
import type * as THREE from "three";
import {
  CATALOG,
  MAX_ITEMS,
  SPECIES,
  catalogById,
  petTitle,
  type CatalogItem,
  type SpeciesId,
} from "../config";
import type { GameState } from "../save";
import { $, fmtMoney } from "./hud";
import { BACKGROUNDS, SUBSTRATES, backgroundTexture, substrateThumb } from "../scene/look";
import { fishThumb, itemThumb } from "./thumbs";
import { icon, iconText, type IconName } from "./icons";
import { graphics, type GfxMode } from "../graphics";
import { haptics } from "../haptics";
import { sound } from "../audio";

export interface PanelHost {
  state: GameState;
  renderer: THREE.WebGLRenderer;
  buyItem(id: string): string | null;
  fishList(): { id: number; name: string; species: SpeciesId; variant: string; seed: number; hunger: number; happiness: number; sick: boolean; treated: boolean; note: string | null; grow?: number }[];
  swimAs(id: number): void;
  rehome(id: number): void;
  rename(id: number, name: string): void;
  treat(id: number): string | null;
  envInfo(): { capacity: number; bioload: number; filter: number; plants: number };
  resetGame(): void;
  setLook(kind: "background" | "substrate", id: string): void;
  buyLook(kind: "background" | "substrate", id: string): string | null;
  onChange(): void;
}

type Tab = "food" | "decor" | "gear";
// three groups, side by side in a fixed row: what your pets need, how the tank looks, and the equipment
const TABS: [Tab, string, IconName][] = [
  ["food", "Food & Care", "feed"],
  ["decor", "Decor", "plant"],
  ["gear", "Gear", "wrench"],
];
const SWIPE_HINT_KEY = "splashscreen.swipeHint";

export class Panels {
  private tab: Tab = "food";
  constructor(private host: PanelHost) {
    document.querySelectorAll<HTMLButtonElement>("[data-close]").forEach((b) =>
      b.addEventListener("click", () => this.close(b.dataset.close!)),
    );
    for (const id of ["shop", "tankPanel", "settingsPanel"]) this.swipeToClose($(id), id);
    const tabs = $("shopTabs");
    TABS.forEach(([id, label, ic], i) => {
      const b = document.createElement("button");
      b.className = "tab";
      b.dataset.tab = id;
      b.innerHTML = `${icon(ic)}<span></span>`;
      b.querySelector("span")!.textContent = label;
      b.addEventListener("click", () => this.goTab(i));
      tabs.appendChild(b);
    });
    // the highlight under the active tab: slides on tap and follows the finger while swiping
    const ink = document.createElement("i");
    ink.className = "tab-ink";
    tabs.appendChild(ink);
    this.swipeTabs($("shopGrid"));
  }

  private get tabIndex() {
    return TABS.findIndex((t) => t[0] === this.tab);
  }

  /** move the tab highlight to a (fractional) tab position */
  private setInk(pos: number, animate: boolean) {
    const ink = $("shopTabs").querySelector<HTMLElement>(".tab-ink")!;
    ink.style.transition = animate ? "" : "none";
    ink.style.transform = `translateX(${pos * 100}%)`;
  }

  /** switch tab; the new page slides in from the side it lives on (from = where the old page was dragged to, px) */
  private goTab(i: number, from = 0) {
    const cur = this.tabIndex;
    if (i === cur || i < 0 || i >= TABS.length) return;
    const dir = Math.sign(i - cur);
    this.tab = TABS[i][0];
    this.renderShop();
    const body = $("shopGrid");
    body.scrollTop = 0;
    const grid = body.firstElementChild as HTMLElement;
    const w = body.clientWidth;
    grid.style.transition = "none";
    grid.style.transform = `translateX(${dir * w + from}px)`;
    void grid.offsetWidth;
    grid.style.transition = "transform 0.24s cubic-bezier(.2,.8,.3,1)";
    grid.style.transform = "translateX(0)";
  }

  /** Swipe the item grid left/right to change tabs. Vertical drags still scroll the list. */
  private swipeTabs(body: HTMLElement) {
    let pid = -1, x0 = 0, y0 = 0, dx = 0, t0 = 0, mode: "" | "x" | "y" = "";
    let grid: HTMLElement | null = null;
    const reset = () => ((pid = -1), (mode = ""), (grid = null));
    body.addEventListener("pointerdown", (e) => {
      if (pid !== -1 || (e.pointerType === "mouse" && e.button !== 0)) return;
      pid = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      t0 = e.timeStamp;
      mode = "";
      grid = body.firstElementChild as HTMLElement;
    });
    body.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid || !grid) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!mode) {
        if (Math.hypot(mx, my) < 10) return;
        mode = Math.abs(mx) > Math.abs(my) * 1.2 ? "x" : "y";
        if (mode === "x") {
          body.setPointerCapture(pid);
          grid.style.transition = "none";
        }
      }
      if (mode !== "x") return;
      const i = this.tabIndex;
      // rubber-band past the first / last tab
      dx = (i === 0 && mx > 0) || (i === TABS.length - 1 && mx < 0) ? mx * 0.3 : mx;
      grid.style.transform = `translateX(${dx}px)`;
      this.setInk(i - dx / body.clientWidth, false);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      const g = grid, wasX = mode === "x";
      reset();
      if (!wasX || !g) return;
      const w = body.clientWidth;
      const fast = Math.abs(dx) / Math.max(1, e.timeStamp - t0) > 0.5;
      const i = this.tabIndex, next = i - Math.sign(dx);
      if (e.type === "pointerup" && (Math.abs(dx) > w * 0.3 || (fast && Math.abs(dx) > 40)) && next >= 0 && next < TABS.length) {
        this.goTab(next, dx);
      } else {
        g.style.transition = "transform 0.2s ease-out";
        g.style.transform = "translateX(0)";
        this.setInk(i, true);
      }
      // a drag is not a tap: don't let it press a Buy button
      if (Math.abs(dx) > 6) body.addEventListener("click", (c) => (c.stopPropagation(), c.preventDefault()), { capture: true, once: true });
    };
    body.addEventListener("pointerup", end);
    body.addEventListener("pointercancel", end);
  }

  /** first time Supplies opens on this device: nudge the grid sideways with a "swipe" tip */
  private swipeHint() {
    try {
      if (localStorage.getItem(SWIPE_HINT_KEY)) return;
      localStorage.setItem(SWIPE_HINT_KEY, "1");
    } catch {
      return;
    }
    const sheet = $("shop");
    const tip = document.createElement("div");
    tip.className = "swipe-tip";
    tip.innerHTML = iconText("wave", "Swipe to switch tabs");
    sheet.appendChild(tip);
    setTimeout(() => $("shopGrid").querySelector(".grid")?.classList.add("nudge"), 350);
    setTimeout(() => tip.classList.add("out"), 3200);
    setTimeout(() => tip.remove(), 3700);
  }

  /** Mobile drawer: drag the handle/header down to dismiss it (the desktop side sheet ignores this). */
  private swipeToClose(sheet: HTMLElement, id: string) {
    const side = matchMedia("(min-width: 700px) and (pointer: fine)");
    let startY = 0, dy = 0, pid = -1, t0 = 0;
    sheet.addEventListener("pointerdown", (e) => {
      if (side.matches || pid !== -1) return;
      const t = e.target as HTMLElement;
      // only the handle (the sheet's own top edge) and the header start a drag
      const inHead = !!t.closest(".sheet-head") && !t.closest("button");
      const onHandle = t === sheet && e.offsetY < 24;
      if (!inHead && !onHandle) return;
      pid = e.pointerId;
      startY = e.clientY;
      dy = 0;
      t0 = e.timeStamp;
      sheet.style.animation = "none";
      sheet.style.transition = "none";
      sheet.setPointerCapture(pid);
    });
    sheet.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = `translate(-50%, ${dy}px)`;
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      const fast = dy / Math.max(1, e.timeStamp - t0) > 0.6; // px per ms
      sheet.style.transition = "transform 0.18s ease-out";
      if (e.type === "pointerup" && (dy > 110 || (fast && dy > 30))) {
        sheet.style.transform = "translate(-50%, 100%)";
        setTimeout(() => {
          this.close(id);
          sheet.style.transform = sheet.style.transition = sheet.style.animation = "";
        }, 170);
      } else {
        sheet.style.transform = "translate(-50%, 0)";
        setTimeout(() => (sheet.style.transform = sheet.style.transition = sheet.style.animation = ""), 190);
      }
    };
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
  }

  isOpen() {
    return ["shop", "tankPanel", "settingsPanel"].some((id) => !$(id).classList.contains("hidden"));
  }

  close(id?: string) {
    if (!id || id === "shop") $("shop").classList.add("hidden");
    if (!id || id === "tankPanel") $("tankPanel").classList.add("hidden");
    if (!id || id === "settingsPanel") $("settingsPanel").classList.add("hidden");
  }

  /** the Supplies sheet (plants, decor, gear, food); fish are bought in the pet store */
  openShop() {
    this.close("tankPanel");
    $("shop").classList.remove("hidden");
    this.renderShop();
    this.swipeHint();
  }

  openSettings() {
    this.close();
    $("settingsPanel").classList.remove("hidden");
    this.renderSettings();
  }

  /** Settings sheet: music and sound effects, each with an on/off switch and a volume slider */
  renderSettings() {
    const body = $("settingsBody");
    body.innerHTML = "";
    const group = (ic: IconName, label: string, sub: string, onKey: "music" | "sfx", volKey: "musicVol" | "sfxVol") => {
      const cur = sound.settings;
      const r = document.createElement("div");
      // title + switch on one line, the description under it, then a full-width volume slider
      r.className = "row stack audio";
      r.innerHTML = `<div class="row-head"><div><label></label><small></small></div><button class="toggle"></button></div><input type="range" min="0" max="100" step="5">`;
      r.querySelector("label")!.innerHTML = iconText(ic, label);
      r.querySelector("small")!.textContent = sub;
      const t = r.querySelector<HTMLButtonElement>("button")!;
      const v = r.querySelector<HTMLInputElement>("input")!;
      t.classList.toggle("on", cur[onKey]);
      v.value = String(Math.round(cur[volKey] * 100));
      fillRange(v);
      v.disabled = !cur[onKey];
      t.addEventListener("click", () => {
        const on = !t.classList.contains("on");
        t.classList.toggle("on", on);
        v.disabled = !on;
        sound.unlock();
        sound.setPref(onKey === "music" ? { music: on } : { sfx: on });
      });
      v.addEventListener("input", () => sound.setPref(volKey === "musicVol" ? { musicVol: +v.value / 100 } : { sfxVol: +v.value / 100 }));
      v.addEventListener("change", () => sound.click());
      body.appendChild(r);
    };
    // graphics quality: Low is light on phones, High adds light shafts, motes, caustics and rim-lit fish
    const gr = document.createElement("div");
    gr.className = "row stack";
    gr.innerHTML = `<div><label></label><small></small></div><div class="seg" role="radiogroup" aria-label="Graphics quality"></div>`;
    gr.querySelector("label")!.innerHTML = iconText("sparkle", "Graphics");
    const sub = gr.querySelector("small")!;
    const seg = gr.querySelector(".seg")!;
    const SUBS = {
      auto: "Picks for your device and drops to Low if the game gets slow",
      low: "Light and smooth: best for phones and older devices",
      high: "Prettier water: light shafts, floating motes, sharper caustics",
    };
    const sync = () => {
      sub.textContent = SUBS[graphics.mode] + (graphics.mode === "auto" ? ` (now ${graphics.high ? "High" : "Low"})` : "");
      seg.querySelectorAll("button").forEach((b) => {
        const on = b.dataset.q === graphics.mode;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
      });
    };
    for (const [q, label] of [["auto", "Auto"], ["low", "Low"], ["high", "High"]] as [GfxMode, string][]) {
      const b = document.createElement("button");
      b.dataset.q = q;
      b.textContent = label;
      b.setAttribute("role", "radio");
      b.addEventListener("click", () => {
        graphics.setMode(q);
        sound.click();
        sync();
      });
      seg.appendChild(b);
    }
    sync();
    graphics.onChange(() => seg.isConnected && sync());
    body.appendChild(gr);
    if (haptics.supported) {
      const h = document.createElement("div");
      h.className = "row";
      h.innerHTML = `<div style="flex:1"><label></label><small>A short buzz when you feed, buy or earn</small></div><button class="toggle"></button>`;
      h.querySelector("label")!.innerHTML = iconText("heart", "Haptics");
      const t = h.querySelector<HTMLButtonElement>("button")!;
      t.classList.toggle("on", haptics.enabled);
      t.addEventListener("click", () => {
        const on = !t.classList.contains("on");
        t.classList.toggle("on", on);
        haptics.set(on);
        sound.click();
      });
      body.appendChild(h);
    }
    group("sparkle", "Music", "Calm background tunes", "music", "musicVol");
    group("bubbles", "Sound effects", "Splashes, coins and clicks", "sfx", "sfxVol");
    const zone = document.createElement("div");
    zone.className = "danger-zone";
    zone.innerHTML = `<h3></h3><p>Erases your fish, decorations, supplies, money and progress, then starts a brand new tank with the beginner kit. This can't be undone, and music, sound and graphics settings are kept.</p><button class="btn danger big"></button>`;
    zone.querySelector("h3")!.innerHTML = iconText("sick", "Start Over");
    const reset = zone.querySelector<HTMLButtonElement>("button")!;
    reset.textContent = "Start Over";
    reset.addEventListener("click", () => {
      confirmPopup("Reset tank?", "Everything will be erased and you'll start a brand new tank.", "Reset", () => this.host.resetGame());
    });
    body.appendChild(zone);
  }

  openTank() {
    this.close("shop");
    $("tankPanel").classList.remove("hidden");
    this.renderTank();
  }

  // ------------------------------------------------------------ shop
  renderShop() {
    const s = this.host.state;
    document.querySelectorAll<HTMLElement>(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === this.tab));
    this.setInk(this.tabIndex, true);
    const grid = document.createElement("div");
    grid.className = "grid";
    // a full-width heading between the sections of a tab
    const section = (title: string) => {
      const h = document.createElement("h4");
      h.className = "shop-section";
      h.textContent = title;
      grid.appendChild(h);
    };
    const items = (kinds: string[]) => {
      for (const c of CATALOG.filter((x) => kinds.includes(x.kind))) grid.appendChild(this.itemCard(c));
    };
    const looks = (bg: boolean) => {
      for (const d of bg ? BACKGROUNDS : SUBSTRATES) {
        const key = (bg ? "bg:" : "sub:") + d.id;
        const owned = s.look.owned.includes(key);
        const inUse = (bg ? s.look.background : s.look.substrate) === d.id;
        const img = bg ? (backgroundTexture(d.id).image as HTMLCanvasElement).toDataURL() : substrateThumb(d as (typeof SUBSTRATES)[number]);
        const kind = bg ? "background" : "substrate";
        const el = this.card(img, d.name, undefined, d.blurb, owned ? "Owned ✓" : "", d.price, inUse ? "In use ✓" : null, () =>
          owned ? (this.host.setLook(kind, d.id), null) : this.host.buyLook(kind, d.id),
        );
        if (inUse) el.querySelector("button")!.classList.add("owned");
        else if (owned) el.querySelector("button")!.textContent = "Use";
        grid.appendChild(el);
      }
    };
    if (this.tab === "food") items(["food", "care"]);
    else if (this.tab === "gear") items(["gear"]);
    else {
      section("Plants");
      items(["plant"]);
      section("Decorations");
      items(["decor"]);
      section("Backdrops");
      looks(true);
      section("Substrates");
      looks(false);
    }
    const body = $("shopGrid");
    body.replaceChildren(grid);
  }

  private itemCard(c: CatalogItem) {
    const s = this.host.state;
    let block: string | null = null;
    if (c.unique && s.gear.includes(c.id)) block = "Owned";
    else if (c.requires && !s.gear.includes(c.requires)) block = "Needs " + catalogById(c.requires).name;
    else if ((c.kind === "plant" || c.kind === "decor") && s.items.length >= MAX_ITEMS) block = "No room";
    let meta = "";
    if (c.kind === "plant") meta = `+${(c.o2! * 60).toFixed(0)} O₂/min`;
    if (c.kind === "food") meta = `You have ${c.food!.type === "flake" ? s.food.flake : s.food.pellet}`;
    if (c.kind === "care") meta = `You have ${s.medicine}`;
    return this.card(itemThumb(this.host.renderer, c.id), c.name, c.scientific, c.blurb, meta, c.price, block, () => this.host.buyItem(c.id));
  }

  private card(img: string, name: string, scientific: string | undefined, blurb: string, meta: string, price: number, block: string | null, buy: () => string | null) {
    const el = document.createElement("div");
    el.className = "card";
    const afford = this.host.state.cents >= price;
    el.innerHTML = `<img class="thumb" alt="" src="${img}"><h3></h3><p></p><div class="meta"></div><button class="buy"></button>`;
    el.querySelector("h3")!.textContent = name;
    if (scientific) el.querySelector("h3")!.after(sciLabel(scientific));
    el.querySelector("p")!.textContent = blurb;
    el.querySelector(".meta")!.textContent = meta;
    const b = el.querySelector("button")!;
    if (block) {
      b.textContent = block;
      b.disabled = true;
      if (block === "Owned") {
        b.classList.add("owned");
        b.innerHTML = iconText("check", block);
      }
    } else {
      b.textContent = "$" + fmtMoney(price);
      b.disabled = !afford;
    }
    b.addEventListener("click", () => {
      const err = buy();
      if (!err) {
        this.host.onChange();
        this.renderShop();
      }
    });
    return el;
  }

  // ------------------------------------------------------------ tank controls
  renderTank() {
    const s = this.host.state;
    const e = s.env;
    const has = (g: string) => s.gear.includes(g);
    const info = this.host.envInfo();
    const body = $("tankBody");
    body.innerHTML = "";

    const row = (html: string) => {
      const d = document.createElement("div");
      d.className = "row";
      d.innerHTML = html;
      body.appendChild(d);
      return d;
    };
    const toggle = (ic: IconName, label: string, sub: string, on: boolean, owned: boolean, set: (v: boolean) => void) => {
      const r = row(`<div><label></label><small></small></div><button class="toggle"></button>`);
      r.querySelector("label")!.innerHTML = iconText(ic, label);
      r.querySelector("small")!.textContent = owned ? sub : "Buy it in the Shop → Gear";
      const t = r.querySelector("button")!;
      t.classList.toggle("on", on && owned);
      t.disabled = !owned;
      t.addEventListener("click", () => {
        set(!t.classList.contains("on"));
        t.classList.toggle("on");
        this.host.onChange();
      });
    };

    const tr = row(`<div style="flex:1"><label>Target temperature: <b id="tt"></b></label><small>Heater warms, chiller cools toward this.</small><input id="ttr" type="range" min="18" max="30" step="0.5"></div>`);
    const tt = tr.querySelector<HTMLElement>("#tt")!;
    const ttr = tr.querySelector<HTMLInputElement>("#ttr")!;
    ttr.value = String(e.targetTemp);
    fillRange(ttr);
    tt.textContent = e.targetTemp.toFixed(1) + "°C";
    ttr.addEventListener("input", () => {
      e.targetTemp = +ttr.value;
      tt.textContent = e.targetTemp.toFixed(1) + "°C";
    });
    toggle("flame", "Heater", "Warms the water", e.heaterOn, has("heater"), (v) => (e.heaterOn = v));
    toggle("snowflake", "Chiller", "Cools the water", e.chillerOn, has("chiller"), (v) => (e.chillerOn = v));
    toggle("bubbles", "Air bubbler", "Adds lots of oxygen", e.bubblerOn, has("bubbler"), (v) => (e.bubblerOn = v));
    toggle("bulb", "Tank light", "Plants make more oxygen; glows at night", e.lightOn, has("light"), (v) => (e.lightOn = v));
    row(info.filter
      ? `<div><label>${icon("swirl")} Filter level ${info.filter}</label><small>Slows dirt buildup. Upgrade in the Shop.</small></div>`
      : `<div><label>${icon("swirl")} No filter</label><small>The water gets dirty fast. Buy a filter in the Shop → Gear.</small></div>`);
    row(`<div><label>${icon("fish")} Population ${info.bioload.toFixed(1)} / ${info.capacity.toFixed(1)}</label><small>More plants & a better filter make room for more pets.</small></div>`);

    const h = document.createElement("h3");
    h.textContent = "Your pets (tap to swim or crawl as the big ones!)";
    const medRow = document.createElement("small");
    medRow.innerHTML = iconText("pill", `Medicine: ${this.host.state.medicine}. Sick fish need it to get better; buy more in Supplies → Food & Care.`);
    medRow.style.display = "block";
    h.style.margin = "14px 0 4px";
    body.appendChild(h);
    body.appendChild(medRow);
    for (const f of this.host.fishList()) {
      const r = document.createElement("div");
      r.className = "fishrow";
      r.innerHTML = `<img alt=""><div class="grow"><b></b> <small></small>
        <div class="mini"><span>${icon("feed")}</span><div class="bar"><i style="width:${f.hunger}%"></i></div><span>${icon("heart")}</span><div class="bar"><i style="width:${f.happiness}%"></i></div></div></div>
        <button class="btn primary"></button><button class="btn" title="Rename">${icon("pencil")}</button><button class="btn" title="Give medicine">${icon("pill")}</button><button class="btn" title="About this fish">${icon("info")}</button><button class="btn danger" title="Give to a friend">${icon("wave")}</button>`;
      const info = document.createElement("div");
      info.className = "sp-info";
      info.hidden = true;
      (r.querySelector("img") as HTMLImageElement).src = fishThumb(this.host.renderer, f.species, f.variant, false, f.seed);
      r.querySelector("b")!.textContent = f.name;
      r.querySelector("small")!.innerHTML =
        iconText(undefined, (f.grow !== undefined && f.grow < 1 ? "Baby " : "") + petTitle(f.species, f.variant)) +
        (f.treated ? " · " + iconText("pill", "treated") : f.sick ? " · " + iconText("sick", "sick") : "");
      r.querySelector("small")!.after(sciLabel(SPECIES[f.species].scientific));
      const [swim, ren, med, about, give] = r.querySelectorAll("button");
      const sp = SPECIES[f.species];
      if (sp.kind === "fish" || sp.rideable) swim.textContent = sp.kind === "fish" ? "Swim" : "Control";
      else swim.remove(); // tiny pets can't be controlled
      info.innerHTML = "<p></p><p></p><p></p>";
      const [p1, p2, p3] = info.querySelectorAll("p");
      p1.textContent = sp.lore;
      p2.textContent = "Needs: " + sp.needs;
      p3.innerHTML = f.note ? iconText("worried", f.note) : iconText("happy", "Everything this fish needs is in the tank.");
      about.addEventListener("click", () => (info.hidden = !info.hidden));
      med.hidden = !f.sick || f.treated;
      med.addEventListener("click", () => {
        this.host.treat(f.id);
        this.renderTank();
      });
      ren.addEventListener("click", () => {
        confirmPopup("Rename fish", `What should ${f.name} be called?`, "Save", (n) => {
          this.host.rename(f.id, n);
          this.renderTank();
        }, f.name, false);
      });
      swim.addEventListener("click", () => {
        this.close();
        this.host.swimAs(f.id);
      });
      give.addEventListener("click", () => {
        confirmPopup(`Give ${f.name} away?`, `${f.name} will go live in a friend's tank. This frees up space.`, "Give away", () => {
          this.host.rehome(f.id);
          this.renderTank();
        });
      });
      body.appendChild(r);
      body.appendChild(info);
    }
  }
}

/**
 * In-game popup (instead of the browser's confirm/prompt boxes).
 * With `input`, it shows a text field (prefilled, max 16 chars) and passes the typed text to `onOk`.
 */
function confirmPopup(title: string, text: string, okLabel: string, onOk: (value: string) => void, input?: string, danger = true) {
  const wrap = document.createElement("div");
  wrap.id = "confirmPopup";
  wrap.innerHTML = `<div class="pill"><h2></h2><p></p>${input !== undefined ? '<input type="text" maxlength="16" autocomplete="off" spellcheck="false">' : ""}<div class="actions"><button class="btn">Cancel</button><button class="btn"></button></div></div>`;
  wrap.querySelector("h2")!.textContent = title;
  wrap.querySelector("p")!.textContent = text;
  const field = wrap.querySelector<HTMLInputElement>("input");
  if (field) field.value = input!;
  const [cancel, ok] = wrap.querySelectorAll<HTMLButtonElement>("button");
  ok.textContent = okLabel;
  ok.classList.add(danger ? "danger" : "primary");
  const close = () => wrap.remove();
  const accept = () => {
    const v = field ? field.value.trim().slice(0, 16) : "";
    if (field && !v) return;
    close();
    onOk(v);
  };
  cancel.addEventListener("click", close);
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  ok.addEventListener("click", accept);
  field?.addEventListener("keydown", (e) => {
    e.stopPropagation(); // typing must not trigger game shortcuts
    if (e.key === "Enter") accept();
    if (e.key === "Escape") close();
  });
  document.getElementById("app")!.appendChild(wrap);
  if (field) {
    field.focus();
    field.select();
  }
}

/** keep a range input's pink fill in step with its value (the track is painted from --fill) */
function fillRange(input: HTMLInputElement) {
  const paint = () => input.style.setProperty("--fill", ((+input.value - +input.min) / (+input.max - +input.min)) * 100 + "%");
  input.addEventListener("input", paint);
  paint();
}

/** italic scientific-name label */
function sciLabel(name: string) {
  const e = document.createElement("i");
  e.className = "sci";
  e.textContent = name;
  return e;
}
