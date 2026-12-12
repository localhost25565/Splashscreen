// Supplies sheet (plants, decor, gear, food) + Tank sheet.
// Fish are bought by browsing the pet store tanks (store/petStore.ts).
import type { WebGLRenderer } from "three";
import {
  CATALOG,
  LIGHT_COLORS,
  LIGHT_LEVELS,
  MOON_LEVELS,
  LIGHT_WHITE,
  MAX_ITEMS,
  tankAtLeast,
  MAX_TANKS,
  extraTankPrice,
  SPECIES,
  TANK,
  TANK_SIZES,
  TANK_UPGRADES,
  catalogById,
  lookParts,
  petTitle,
  randomSeed,
  randomVariant,
  withLookPart,
  type CatalogItem,
  type SpeciesId,
} from "../config";
import type { GameState } from "../save";
import { $, fmtMoney } from "./hud";
import { BEAM_RANGE } from "../scene/stage";
import { BACKGROUNDS, SUBSTRATES, backgroundTexture, substrateThumb } from "../scene/look";
import { fishThumb, itemThumb } from "./thumbs";
import { icon, iconText, type IconName } from "./icons";
import { SwipeTabs } from "./swipeTabs";
import { graphics, type GfxMode } from "../graphics";
import { haptics } from "../haptics";
import { prefs } from "../prefs";
import { sound } from "../audio";

export interface PanelHost {
  state: GameState;
  renderer: WebGLRenderer;
  buyItem(id: string): string | null;
  fishList(): { id: number; name: string; species: SpeciesId; variant: string; seed: number; hunger: number; happiness: number; sick: boolean; treated: boolean; treatLeft: number; health: number; note: string | null; grow?: number }[];
  /** open the Pet Store's Supplies on Food & Care (if the store is open) */
  buyMedicine(): void;
  swimAs(id: number): void;
  rehome(id: number): void;
  /** move a pet into another of the player's tanks; returns an error message, or null */
  moveToTank(id: number, tank: number): string | null;
  /** go to another tank (saves, swaps and reloads behind the bubble screen) */
  goToTank(tank: number): void;
  renameTank(tank: number, name: string): void;
  rename(id: number, name: string): void;
  treat(id: number): string | null;
  useConditioner(): string | null;
  envInfo(): { capacity: number; bioload: number; filter: number; plants: number };
  /** Tank Light: how well plants use its colour (1 = white), and how many more plants it wants than the tank has */
  lightInfo(): { spectrum: number; excess: number; wants: number; plants: number };
  resetGame(): void;
  /** show or hide one of your tanks from friends (online play only) */
  setTankHidden(tank: number, hidden: boolean): void;
  /** Settings → Sync now (null when this copy of the game has no online server) */
  sync: null | {
    run(): Promise<string | null>;
    last(): number;
    name(): string | null;
    /** cloud save: the same game on every device signed in as this player */
    cloud: {
      /** a line about where it stands (synced when, off, another device newer) */
      status(): string;
      /** there is an online player to sync as */
      available(): boolean;
      on(): boolean;
      setOn(on: boolean): void;
      /** another device saved newer progress and the player hasn't chosen yet */
      conflict(): boolean;
      /** ask again which game to keep */
      choose(): void;
    };
  };
  /** Settings → Transfer code (null when this copy of the game has no online server) */
  transfer: null | {
    /** upload the save; the code to type on the other device, or an error message */
    make(): Promise<{ code: string; minutes: number } | { error: string }>;
    /** fetch the save behind a code and load it (the page reloads); null on success, else why not */
    use(code: string): Promise<string | null>;
  };
  toast(msg: string): void;
  /** the saved game as text */
  exportSave(): string;
  /** replace the saved game with imported text and reload; returns an error message, or null */
  importSave(raw: string): string | null;
  setLook(kind: "background" | "substrate", id: string): void;
  buyLook(kind: "background" | "substrate", id: string): string | null;
  setFrame(style: "framed" | "glass"): void;
  onChange(): void;
}

/** Hidden debug panel (hold the Settings button for 4 s): everything it can do to the running game. */
export interface DebugHost {
  addMoney(cents: number): void;
  /** jump forward to the next time the in-game clock reads this hour (0..24) */
  setHour(hour: number): void;
  checkinNow(): void;
  /** free-fly camera: fly through the walls and tank (WASD, Space/E up, Shift/Q down, drag to look, R resets) */
  noclip(): boolean;
  setNoclip(on: boolean): void;
  setWater(k: "cleanliness" | "oxygen" | "temp", value: number): void;
  /** add `count` pets of one look (the first with `seed` and `name`, if given); an error message, or null */
  spawn(species: SpeciesId, variant: string, seed: number, name: string, count: number): string | null;
  /** simulation speed multiplier (1 = normal) */
  speed(): number;
  setSpeed(k: number): void;
  healAll(): void;
  makeSick(): string | null;
  setNeeds(hunger: number, happiness: number): void;
}

type Tab = "food" | "decor" | "gear";
// three groups, side by side in a fixed row: what your pets need, how the tank looks, and the equipment
const TABS: [Tab, string, IconName][] = [
  ["food", "Food & Care", "feed"],
  ["decor", "Decor", "plant"],
  ["gear", "Gear", "wrench"],
];
const SWIPE_HINT_KEY = "splashscreen.swipeHint";
const SHOP_FOLD_KEY = "splashscreen.shopFolded";
/**
 * Gear grouped into upgrade chains by `requires` (Lv 1 → Lv 2 → Lv 3, Small → Medium → Large Tank), in catalog order;
 * gear outside any chain is a chain of one.
 */
function upgradeChains(gear: CatalogItem[]): CatalogItem[][] {
  const next = new Map<string, CatalogItem>();
  for (const c of gear) if (c.requires) next.set(c.requires, c);
  const out: CatalogItem[][] = [];
  for (const c of gear) {
    if (c.requires && gear.some((x) => x.id === c.requires)) continue; // a later level: it joins its first level's chain
    const chain = [c];
    for (let n = next.get(c.id); n; n = next.get(n.id)) chain.push(n);
    out.push(chain);
  }
  return out;
}
function readFolded(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SHOP_FOLD_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
/** every sheet (drawer on phones, side panel on desktop); only one is open at a time */
const SHEETS = ["shop", "tankPanel", "settingsPanel", "tanksPanel", "playersPanel"] as const;
// Tank: how the water is doing, the equipment, and your pets
const TANK_TABS: [string, IconName][] = [
  ["Pets", "fish"],
  ["Water", "bubbles"],
  ["Equipment", "wrench"],
];

export class Panels {
  private shopTabs: SwipeTabs;
  private tankTabs: SwipeTabs;
  /** redraws the open Settings page's graphics choice (one listener for every time Settings is drawn) */
  private gfxSync: (() => void) | null = null;
  private syncShow: (() => void) | null = null;
  /** the cloud save's status changed: redraw it if Settings is open */
  refreshSync() {
    this.syncShow?.();
  }
  /** pet cards whose details are expanded on the Tank → Pets tab */
  private openPets = new Set<number>();
  /** the HUD's gauge grid: lives on the Water tab, detached while another tab shows */
  private gaugesEl = $("gauges");
  constructor(private host: PanelHost) {
    document.querySelectorAll<HTMLButtonElement>("[data-close]").forEach((b) =>
      b.addEventListener("click", () => this.close(b.dataset.close!)),
    );
    for (const id of SHEETS) this.swipeToClose($(id), id);
    this.shopTabs = new SwipeTabs($("shopTabs"), $("shopGrid"), TABS.map(([, l, ic]) => [l, ic]), () => this.renderShop());
    this.tankTabs = new SwipeTabs($("tankTabs"), $("tankBody"), TANK_TABS, () => this.renderTank());
    graphics.onChange(() => this.gfxSync?.());
  }

  private get tab(): Tab {
    return TABS[this.shopTabs.index][0];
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

  /**
   * Mobile drawer: opens at half height. Drag the handle/header up to pull it to full height, down to
   * shrink it back or (from half) dismiss it; a tap on the handle/header toggles half / full.
   * The desktop side sheet ignores all of this.
   */
  private swipeToClose(sheet: HTMLElement, id: string) {
    const side = matchMedia("(min-width: 700px) and (pointer: fine)");
    let startY = 0, dy = 0, pid = -1, t0 = 0, h0 = 0, half = 0, full = 0;
    /** heights of the two resting states, measured from the CSS */
    const measure = () => {
      const was = sheet.classList.contains("full");
      sheet.classList.remove("full");
      half = sheet.offsetHeight;
      sheet.classList.add("full");
      full = sheet.offsetHeight;
      sheet.classList.toggle("full", was);
    };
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
      measure();
      h0 = sheet.offsetHeight;
      sheet.style.height = h0 + "px";
      sheet.setPointerCapture(pid);
    });
    sheet.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      dy = e.clientY - startY;
      let h = h0 - dy;
      if (h > full) h = full + (h - full) * 0.2; // stretch a little past full
      if (h >= half) {
        sheet.style.height = h + "px";
        sheet.style.transform = "";
      } else {
        // below half: keep the half sheet and slide it away
        sheet.style.height = half + "px";
        sheet.style.transform = `translate(-50%, ${half - h}px)`;
      }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      const v = dy / Math.max(1, e.timeStamp - t0); // px per ms, + is down
      const h = h0 - dy;
      const wasFull = sheet.classList.contains("full");
      let to: "full" | "half" | "close";
      if (e.type !== "pointerup") to = wasFull ? "full" : "half";
      else if (Math.abs(dy) < 6) to = wasFull ? "half" : "full"; // a tap toggles
      else if (v < -0.5) to = "full";
      else if (v > 0.6) to = wasFull && h > half * 0.8 ? "half" : "close";
      else if (h < half - 110) to = "close";
      else to = h > (half + full) / 2 ? "full" : "half";

      sheet.style.transition = "";
      if (to === "close") {
        sheet.style.transition = "transform 0.18s ease-out";
        sheet.style.transform = "translate(-50%, 100%)";
        setTimeout(() => {
          this.close(id, true);
          sheet.style.transform = sheet.style.transition = sheet.style.animation = sheet.style.height = "";
        }, 170);
        return;
      }
      sheet.classList.toggle("full", to === "full");
      sheet.style.transform = "";
      void sheet.offsetHeight;
      sheet.style.height = ""; // the CSS transition glides to the class's height
      // the slide-in animation stays off while the sheet is open: turning it back on now would replay it (a flash).
      // close() clears it, so the next open slides in as usual.
    };
    sheet.addEventListener("pointerup", end);
    sheet.addEventListener("pointercancel", end);
  }

  isOpen() {
    return SHEETS.some((id) => this.isShown(id));
  }

  /** this sheet is showing (not hidden, not sliding out) */
  isShown(id: (typeof SHEETS)[number]) {
    const c = $(id).classList;
    return !c.contains("hidden") && !c.contains("closing");
  }

  private closeTimers = new Map<string, number>();

  /** hide a sheet; unless `instant`, it plays its slide-out first */
  close(id?: string, instant = false) {
    for (const k of SHEETS) {
      if (id && id !== k) continue;
      const el = $(k);
      if (el.classList.contains("hidden")) continue;
      clearTimeout(this.closeTimers.get(k));
      const done = () => {
        el.classList.remove("closing");
        el.classList.add("hidden");
        el.style.animation = ""; // re-arm the slide-in (switched off while dragging) for the next open
      };
      if (instant || prefs.reducedMotion) { done(); continue; }
      el.style.animation = "";
      el.classList.add("closing");
      this.closeTimers.set(k, window.setTimeout(done, 200));
    }
  }

  /** show a sheet, cancelling any slide-out in flight. Only one sheet is open at a time: any other one goes away at once
   *  (no slide-out, so the two never show on top of each other) */
  private reveal(id: string) {
    for (const k of SHEETS) if (k !== id) this.close(k, true);
    clearTimeout(this.closeTimers.get(id));
    const el = $(id);
    el.classList.remove("closing", "full");
    if (el.classList.contains("hidden")) el.classList.remove("hidden");
  }

  /** show a sheet whose contents another module draws (the Players sheet, ui/players.ts) */
  openSheet(id: (typeof SHEETS)[number]) {
    this.reveal(id);
  }

  /** the Supplies sheet (plants, decor, gear, food); fish are bought in the pet store */
  openShop(tab?: number) {
    if (tab !== undefined) this.shopTabs.index = tab;
    this.reveal("shop");
    this.renderShop();
    this.swipeHint();
  }

  /** the My Tanks list: every tank the player owns, go to one or rename it */
  openTanks() {
    this.reveal("tanksPanel");
    this.renderTanks();
  }

  renderTanks() {
    const s = this.host.state;
    const body = $("tanksBody");
    body.innerHTML = "";
    const thumb = { tiny: "tankExtra", small: "tankS", medium: "tankM", large: "tankL" } as const;
    s.tanks.forEach((t, i) => {
      const here = i === s.active;
      // the tank you're looking at is live: its pets and items are the running ones, not the saved copy
      const pets = here ? this.host.fishList().length : t.fish.filter((f) => !f.dead).length;
      const items = here ? s.items.length : t.items.length;
      const size = TANK_SIZES[here ? s.tank ?? "tiny" : t.tank];
      const away = Math.max(0, Math.round((Date.now() - t.savedAt) / 60000));
      const card = document.createElement("div");
      card.className = "tank-card" + (here ? " here" : "");
      card.innerHTML = `<img alt=""><div class="tc-main"><h3><span></span><button class="tc-rename" aria-label="Rename">${icon("pencil")}</button></h3><small class="tc-size"></small><small class="tc-pets"></small><small class="tc-items"></small><small class="tc-when"></small></div>`;
      card.querySelector("img")!.src = itemThumb(this.host.renderer, thumb[here ? s.tank ?? "tiny" : t.tank]);
      card.querySelector("h3 span")!.textContent = t.name;
      card.querySelector(".tc-size")!.textContent = size.name;
      card.querySelector(".tc-pets")!.textContent = `${pets}/${size.maxPets} pets`;
      card.querySelector(".tc-items")!.textContent = `${items}/${size.maxItems} plants & decor`;
      // the tank you're in has its "Here" badge instead
      // online play: whether friends can see this tank (tap to switch)
      if (this.host.sync) {
        const share = document.createElement("button");
        share.className = "tc-share" + (t.hidden ? " off" : "");
        share.innerHTML = iconText(t.hidden ? "eyeOff" : "look", t.hidden ? "Hidden from friends" : "Friends can see it");
        share.setAttribute("aria-pressed", String(!t.hidden));
        share.addEventListener("click", (e) => {
          e.stopPropagation();
          sound.click();
          this.host.setTankHidden(i, !t.hidden);
          this.host.toast(t.hidden ? `${t.name} is hidden from friends` : `Friends can see ${t.name} again`);
          this.renderTanks();
        });
        card.querySelector(".tc-main")!.appendChild(share);
      }
      if (here) card.querySelector(".tc-when")!.remove();
      else card.querySelector(".tc-when")!.textContent = away < 1 ? "Visited just now" : away < 60 ? `Visited ${away} min ago` : `Visited ${Math.floor(away / 60)} h ago`;
      card.querySelector(".tc-rename")!.addEventListener("click", (e) => {
        e.stopPropagation();
        confirmPopup("Rename tank", "What should this tank be called?", "Save", (n) => {
          this.host.renameTank(i, n);
          this.renderTanks();
        }, t.name, false);
      });
      if (here) {
        const tag = document.createElement("span");
        tag.className = "tc-here";
        tag.innerHTML = iconText("check", "Here");
        card.appendChild(tag);
      } else {
        // the whole row switches to this tank
        card.classList.add("go");
        card.setAttribute("role", "button");
        card.tabIndex = 0;
        card.setAttribute("aria-label", `Go to ${t.name}`);
        card.addEventListener("click", () => this.host.goToTank(i));
        card.addEventListener("keydown", (e) => {
          if (e.target === card && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            this.host.goToTank(i);
          }
        });
      }
      body.appendChild(card);
    });
    const foot = document.createElement("p");
    foot.className = "tanks-foot";
    foot.textContent = s.tanks.length < MAX_TANKS
      ? `You have ${s.tanks.length} of ${MAX_TANKS} tanks. Get another one in Supplies → Gear (Extra Tank). Only the tank you're looking at runs; the others count time away.`
      : `You have all ${MAX_TANKS} tanks. Only the tank you're looking at runs; the others count time away.`;
    body.appendChild(foot);
  }

  openSettings() {
    this.reveal("settingsPanel");
    this.renderSettings();
  }

  /** the hidden debug panel: shown in the Settings sheet */
  openDebug(d: DebugHost) {
    this.close();
    this.reveal("settingsPanel");
    $("settingsPanel").querySelector("h2")!.textContent = "Debug";
    const body = $("settingsBody");
    body.innerHTML = "";
    const section = (title: string, buttons: [string, () => void][], extra?: HTMLElement) => {
      const r = document.createElement("div");
      r.className = "row stack";
      r.innerHTML = `<div class="row-head"><div><label></label></div></div><div class="dbg-btns"></div>`;
      r.querySelector("label")!.textContent = title;
      const box = r.querySelector(".dbg-btns")!;
      for (const [label, fn] of buttons) {
        const b = document.createElement("button");
        b.className = "btn ghost";
        b.textContent = label;
        b.addEventListener("click", () => { fn(); sound.click(); });
        box.appendChild(b);
      }
      if (extra) box.appendChild(extra);
      body.appendChild(r);
    };
    const say = (m: string | null) => m && this.host.toast(m);
    section("Money", [["+$1", () => d.addMoney(100)], ["+$10", () => d.addMoney(1000)], ["+$100", () => d.addMoney(10000)], ["+$1000", () => d.addMoney(100000)]]);
    section("Time of day", [
      ["Morning 6 AM", () => d.setHour(6)], ["Noon 12 PM", () => d.setHour(12)], ["Dusk 5 PM", () => d.setHour(17)],
      ["Night 10 PM", () => d.setHour(22)], ["Dawn 5 AM", () => d.setHour(5)], ["Parent check-in now", () => d.checkinNow()],
    ]);
    const fly = document.createElement("button");
    fly.className = "btn ghost";
    const showFly = () => { fly.textContent = d.noclip() ? "Noclip fly: ON (tap to stop)" : "Noclip fly camera"; };
    showFly();
    fly.addEventListener("click", () => {
      const on = !d.noclip();
      d.setNoclip(on);
      sound.click();
      if (on) this.close(); // get the panel out of the way to fly
      else showFly();
    });
    section("Camera", [], fly);
    section("Water", [
      ["Clean 100%", () => d.setWater("cleanliness", 100)], ["Dirty 15%", () => d.setWater("cleanliness", 15)],
      ["Oxygen 100", () => d.setWater("oxygen", 100)], ["Oxygen 15", () => d.setWater("oxygen", 15)],
      ["Cold 16°C", () => d.setWater("temp", 16)], ["Warm 25°C", () => d.setWater("temp", 25)], ["Hot 33°C", () => d.setWater("temp", 33)],
    ]);
    // game speed: fast-forward hunger, water, growth and the clock
    const spd = document.createElement("div");
    spd.className = "seg";
    spd.setAttribute("role", "radiogroup");
    spd.setAttribute("aria-label", "Game speed");
    for (const k of [1, 2, 5, 10]) {
      const b = document.createElement("button");
      b.textContent = k + "×";
      b.setAttribute("role", "radio");
      const mark = () => spd.querySelectorAll("button").forEach((x) => {
        const on = x.textContent === d.speed() + "×";
        x.classList.toggle("on", on);
        x.setAttribute("aria-checked", String(on));
      });
      b.addEventListener("click", () => { d.setSpeed(k); mark(); sound.click(); });
      spd.appendChild(b);
      queueMicrotask(mark);
    }
    spd.style.width = "100%";
    section("Game speed", [], spd);
    section("Pets", [
      ["Heal everyone", () => d.healAll()], ["Make one sick", () => say(d.makeSick())],
      ["Starve all", () => d.setNeeds(5, 40)], ["Fill all up", () => d.setNeeds(100, 100)],
    ]);
    body.appendChild(this.debugSpawner(d, say));
  }

  /** debug: spawn any species with exactly the look you pick, part by part, with a live preview */
  private spawnPick: { species: SpeciesId; variant: string; seed: number } | null = null;
  private debugSpawner(d: DebugHost, say: (m: string | null) => void) {
    const r = document.createElement("div");
    r.className = "row stack dbg-spawner";
    r.innerHTML = `<div class="row-head"><div><label>Spawn a pet</label><small>Pick a species and its look part by part.</small></div></div>
      <div class="dbg-preview"><img alt=""><div><b class="dbg-title"></b><small class="dbg-seed"></small></div></div>
      <select class="dbg-select dbg-species" aria-label="Species"></select>
      <div class="dbg-parts"></div>
      <div class="dbg-btns"><button class="btn ghost dbg-random">Random look</button><button class="btn ghost dbg-reseed">New seed</button></div>
      <input class="dbg-select dbg-name" type="text" maxlength="24" placeholder="Name (random if empty)" aria-label="Name">
      <div class="dbg-spawn"><div class="seg dbg-count" role="radiogroup" aria-label="How many"></div><button class="btn primary dbg-go">Spawn</button></div>`;
    const q = <T extends HTMLElement>(sel: string) => r.querySelector<T>(sel)!;
    const spSel = q<HTMLSelectElement>(".dbg-species");
    const partsEl = q(".dbg-parts");
    const img = q<HTMLImageElement>(".dbg-preview img");
    // species, grouped by kind
    const groups: Record<string, HTMLOptGroupElement> = {};
    for (const [id, def] of Object.entries(SPECIES)) {
      const label = def.kind === "fish" ? "Fish" : def.kind === "shrimp" ? "Shrimp & crabs" : "Snails";
      if (!groups[label]) { groups[label] = document.createElement("optgroup"); groups[label].label = label; spSel.appendChild(groups[label]); }
      groups[label].appendChild(new Option(def.name, id));
    }
    // remember the last pick while the panel is reopened
    const pick = (this.spawnPick ??= { species: spSel.value as SpeciesId, variant: "", seed: randomSeed() });
    if (!pick.variant) pick.variant = randomVariant(pick.species);
    spSel.value = pick.species;
    let count = 1;
    const draw = () => {
      img.src = fishThumb(this.host.renderer, pick.species, pick.variant, true, pick.seed);
      q(".dbg-title").textContent = petTitle(pick.species, pick.variant);
      q(".dbg-seed").textContent = `${pick.variant} · seed ${pick.seed}`;
      partsEl.replaceChildren();
      for (const part of lookParts(pick.species, pick.variant)) {
        const lab = document.createElement("label");
        lab.className = "dbg-part";
        lab.innerHTML = `<span></span><select class="dbg-select"></select>`;
        lab.querySelector("span")!.textContent = part.label;
        const sel = lab.querySelector("select")!;
        for (const o of part.options) sel.add(new Option(o.name, o.id));
        sel.value = part.value;
        sel.addEventListener("change", () => { pick.variant = withLookPart(pick.species, pick.variant, part.key, sel.value); draw(); });
        partsEl.appendChild(lab);
      }
    };
    spSel.addEventListener("change", () => {
      pick.species = spSel.value as SpeciesId;
      pick.variant = randomVariant(pick.species);
      draw();
    });
    q(".dbg-random").addEventListener("click", () => { pick.variant = randomVariant(pick.species); pick.seed = randomSeed(); draw(); sound.click(); });
    q(".dbg-reseed").addEventListener("click", () => { pick.seed = randomSeed(); draw(); sound.click(); });
    const cnt = q(".dbg-count");
    for (const n of [1, 3, 5]) {
      const b = document.createElement("button");
      b.textContent = "×" + n;
      b.setAttribute("role", "radio");
      b.classList.toggle("on", n === count);
      b.setAttribute("aria-checked", String(n === count));
      b.addEventListener("click", () => {
        count = n;
        cnt.querySelectorAll("button").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-checked", String(on)); });
      });
      cnt.appendChild(b);
    }
    const nameIn = q<HTMLInputElement>(".dbg-name");
    q(".dbg-go").addEventListener("click", () => {
      say(d.spawn(pick.species, pick.variant, pick.seed, nameIn.value.trim(), count));
      sound.click();
      nameIn.value = "";
      pick.seed = randomSeed(); // the next one gets its own pattern
      draw();
    });
    draw();
    return r;
  }

  /** Settings sheet: music and sound effects, each with an on/off switch and a volume slider */
  renderSettings() {
    $("settingsPanel").querySelector("h2")!.textContent = "Settings";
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
    this.gfxSync = () => seg.isConnected && sync();
    body.appendChild(gr);
    // on/off rows: haptics, reduced motion and (touch screens) the left-handed 3D layout
    const switchRow = (ic: IconName, label: string, sub: string, value: boolean, set: (on: boolean) => void, disabled = false) => {
      const h = document.createElement("div");
      h.className = "row";
      h.innerHTML = `<div style="flex:1"><label></label><small></small></div><button class="toggle" role="switch"></button>`;
      h.querySelector("label")!.innerHTML = iconText(ic, label);
      h.querySelector("small")!.textContent = sub;
      const t = h.querySelector<HTMLButtonElement>("button")!;
      t.setAttribute("aria-label", label);
      const show = (on: boolean) => {
        t.classList.toggle("on", on);
        t.setAttribute("aria-checked", String(on));
      };
      show(value && !disabled);
      t.disabled = disabled;
      t.addEventListener("click", () => {
        const on = !t.classList.contains("on");
        show(on);
        set(on);
      });
      body.appendChild(h);
    };
    switchRow(
      "vibrate",
      "Haptics",
      haptics.supported ? "A short buzz when you feed, buy or earn" : "This browser can't vibrate",
      haptics.enabled,
      (on) => haptics.set(on),
      !haptics.supported,
    );
    switchRow("calm", "Reduce motion", "Fewer animations: panels and banners appear at once, and loading is a plain fade", prefs.reducedMotion, (on) => prefs.setReducedMotion(on));
    if (!matchMedia("(pointer: fine)").matches) {
      switchRow("joystick", "Controls on the left", "Fish cam: dash and exit buttons on the left, joystick on the right", prefs.leftHanded, (on) => prefs.setLeftHanded(on));
    }
    group("music", "Music", "Calm background tunes", "music", "musicVol");
    group("bubbles", "Sound effects", "Splashes, coins and clicks", "sfx", "sfxVol");
    body.appendChild(this.updateRow());
    const sr = this.syncRow();
    if (sr) body.appendChild(sr);
    body.appendChild(this.dataRow());
    const tr = this.transferRow();
    if (tr) body.appendChild(tr);
    const zone = document.createElement("div");
    zone.className = "danger-zone";
    zone.innerHTML = `<h3></h3><p>Erases all your tanks, fish, decorations, supplies, money and progress, then starts a brand new tank with the beginner kit. This can't be undone, and music, sound and graphics settings are kept.</p><button class="btn danger big"></button>`;
    zone.querySelector("h3")!.innerHTML = iconText("alert", "Start Over");
    if (this.host.sync?.cloud.on()) zone.querySelector("p")!.textContent += " Your other devices start over too: they play this same game.";
    const reset = zone.querySelector<HTMLButtonElement>("button")!;
    reset.textContent = "Start Over";
    reset.addEventListener("click", () => {
      confirmPopup("Reset tank?", "Everything will be erased and you'll start a brand new tank.", "Reset", () => this.host.resetGame());
    });
    body.appendChild(zone);
  }

  /** Settings → Online: send your tanks and your cloud save now and fetch the latest offers; switch the cloud save
   *  on or off, see when it last synced, and choose a game when another device saved newer progress */
  private syncRow() {
    const sync = this.host.sync;
    if (!sync) return null;
    const cloud = sync.cloud;
    const r = document.createElement("div");
    r.className = "row stack";
    r.innerHTML = `<div class="row-head"><div style="flex:1;min-width:0"><label></label><small class="who"></small></div><button class="btn ghost" data-act="sync">Sync now</button></div>
      <div class="row-head"><div style="flex:1;min-width:0"><label class="sub-label">Same game on all your devices</label><small class="cloud"></small></div><button class="toggle" role="switch" aria-label="Same game on all your devices"></button></div>
      <div class="data-btns" hidden><button class="btn primary" data-act="choose">Choose a game</button></div>`;
    r.querySelector("label")!.innerHTML = iconText("players", "Online");
    const who = r.querySelector<HTMLElement>("small.who")!;
    const line = r.querySelector<HTMLElement>("small.cloud")!;
    const btn = r.querySelector<HTMLButtonElement>('[data-act="sync"]')!;
    const toggle = r.querySelector<HTMLButtonElement>(".toggle")!;
    const choose = r.querySelector<HTMLButtonElement>('[data-act="choose"]')!;
    const show = () => {
      const last = sync.last(), name = sync.name();
      const ago = last ? Math.round((Date.now() - last) / 60000) : -1;
      who.textContent = (name ? `Playing as ${name}. ` : "") + (last ? `Tanks and offers synced ${ago < 1 ? "just now" : `${ago} min ago`}` : "Your tanks sync every few minutes while you play");
      line.textContent = cloud.status();
      const on = cloud.on();
      toggle.classList.toggle("on", on);
      toggle.setAttribute("aria-checked", String(on));
      toggle.disabled = !cloud.available();
      choose.parentElement!.hidden = !cloud.conflict();
    };
    this.syncShow = () => r.isConnected && show();
    show();
    toggle.addEventListener("click", () => {
      sound.click();
      cloud.setOn(!cloud.on());
      show();
      if (cloud.on()) void sync.run().then(show); // check the cloud straight away
    });
    choose.addEventListener("click", () => {
      sound.click();
      cloud.choose();
    });
    btn.addEventListener("click", async () => {
      sound.click();
      btn.disabled = true;
      btn.textContent = "Syncing…";
      const err = await sync.run();
      btn.disabled = false;
      btn.textContent = "Sync now";
      if (!r.isConnected) return;
      show();
      this.host.toast(err ?? (cloud.on() ? "Synced: your game, tanks and offers are up to date" : "Synced: your tanks and offers are up to date"));
    });
    return r;
  }

  /** Settings → Saved data: Export downloads the save as a file, Import loads one back. */
  private dataRow() {
    const r = document.createElement("div");
    r.className = "row stack";
    r.innerHTML = `<div><label></label><small>Keep a copy of your whole game, every tank included, in a file. Load it here or on another device to carry on. Loading replaces the game you have now.</small></div><div class="data-btns"><button class="btn ghost" data-act="export">Save backup</button><button class="btn ghost" data-act="import">Load backup</button></div><input type="file" accept=".json,application/json" hidden>`;
    r.querySelector("label")!.innerHTML = iconText("database", "Backup");
    const say = (m: string) => this.host.toast(m);
    const file = r.querySelector<HTMLInputElement>('input[type="file"]')!;
    r.querySelector('[data-act="export"]')!.addEventListener("click", () => {
      sound.click();
      const url = URL.createObjectURL(new Blob([this.host.exportSave()], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `splashscreen-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say("Saved data downloaded");
    });
    r.querySelector('[data-act="import"]')!.addEventListener("click", () => {
      sound.click();
      file.value = "";
      file.click();
    });
    file.addEventListener("change", async () => {
      const f = file.files?.[0];
      if (!f) return;
      let text = "";
      try {
        text = await f.text();
      } catch {
        return say("Couldn't read that file");
      }
      confirmPopup("Import saved data?", `This replaces your current tank with the data in ${f.name}.`, "Import", () => {
        const err = this.host.importSave(text);
        if (err) say(err);
      });
    });
    return r;
  }

  /** Settings → Transfer: a short one-time code carries the whole game to another device. */
  private transferRow() {
    const t = this.host.transfer;
    if (!t) return null;
    const r = document.createElement("div");
    r.className = "row stack";
    r.innerHTML = `<div><label></label><small>Sign another device in as you: make a code here, then type it on the other device. It carries your whole game and your player name; after that the two devices keep playing the same game by themselves (Same game on all your devices, above). A code works once and runs out after 15 minutes. Entering one replaces the game on that device.</small></div><div class="data-btns"><button class="btn ghost" data-act="make">Make code</button></div><div class="data-btns"><input type="text" maxlength="9" placeholder="ABCD-EFGH" autocapitalize="characters" autocomplete="off" spellcheck="false" style="flex:1;min-width:0;text-transform:uppercase;letter-spacing:.12em"><button class="btn ghost" data-act="use">Use code</button></div>`;
    r.querySelector("label")!.innerHTML = iconText("cloudSync", "Transfer code");
    const make = r.querySelector<HTMLButtonElement>('[data-act="make"]')!;
    const use = r.querySelector<HTMLButtonElement>('[data-act="use"]')!;
    const input = r.querySelector<HTMLInputElement>("input")!;
    make.addEventListener("click", async () => {
      sound.click();
      make.disabled = true;
      make.textContent = "Making…";
      const res = await t.make();
      make.disabled = false;
      make.textContent = "Make code";
      if (!r.isConnected) return;
      if ("error" in res) return this.host.toast(res.error);
      const shown = `${res.code.slice(0, 4)}-${res.code.slice(4)}`;
      confirmPopup("Your transfer code", `${shown}. Type it on your other device within ${res.minutes} minutes (Settings → Transfer code). It works once.`, "Done", () => {});
    });
    const go = () => {
      const code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (code.length !== 8) return this.host.toast("Codes have 8 letters and numbers");
      confirmPopup("Use this code?", "This replaces the game on this device with the one the code carries.", "Load it", async () => {
        use.disabled = true;
        const err = await t.use(code);
        use.disabled = false;
        if (err) this.host.toast(err);
      });
    };
    use.addEventListener("click", () => {
      sound.click();
      go();
    });
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    return r;
  }

  /** Settings → Updates: one button that reloads the game, picking up any new version. */
  private updateRow() {
    const r = document.createElement("div");
    r.className = "row update-row";
    r.innerHTML = `<div style="flex:1;min-width:0"><label></label><small>Reload the game to get the newest content</small></div><button class="btn ghost">Check for updates</button>`;
    r.querySelector("label")!.innerHTML = iconText("cloudSync", "Updates");
    const btn = r.querySelector<HTMLButtonElement>("button")!;
    btn.addEventListener("click", async () => {
      sound.click();
      btn.disabled = true;
      btn.textContent = "Updating…";
      // fetch any new files, then reload into them (the game saves on the way out)
      try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* offline: just reload */ }
      location.reload();
    });
    return r;
  }

  openTank() {
    this.reveal("tankPanel");
    this.renderTank();
  }

  // ------------------------------------------------------------ shop
  /** the card the last purchase came from: it pops once the page is redrawn */
  private justBought: string | null = null;
  /** Supplies sections folded shut ("tab:Title"), remembered on this device */
  private shopFolded = new Set<string>(readFolded());

  renderShop() {
    const s = this.host.state;
    this.shopTabs.sync();
    const grid = document.createElement("div");
    grid.className = "grid shop-grid";
    /** where the next cards go: the open section's own grid */
    let into: HTMLElement = grid;
    // a section: a heading you can tap to fold it away (remembered per device), over its own grid of cards
    const section = (ic: IconName, title: string) => {
      const key = `${this.tab}:${title}`;
      const sec = document.createElement("section");
      sec.className = "shop-sec" + (this.shopFolded.has(key) ? " folded" : "");
      const h = document.createElement("button");
      h.className = "shop-section";
      h.setAttribute("aria-expanded", String(!this.shopFolded.has(key)));
      h.innerHTML = `${iconText(ic, title)}<small></small><svg class="chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9.5l6 6 6-6"/></svg>`;
      const body = document.createElement("div");
      body.className = "shop-sec-body";
      const inner = document.createElement("div");
      inner.className = "shop-sec-grid";
      body.appendChild(inner);
      h.addEventListener("click", () => {
        const fold = !this.shopFolded.has(key);
        if (fold) this.shopFolded.add(key);
        else this.shopFolded.delete(key);
        sec.classList.toggle("folded", fold);
        h.setAttribute("aria-expanded", String(!fold));
        try {
          localStorage.setItem(SHOP_FOLD_KEY, JSON.stringify([...this.shopFolded]));
        } catch {}
      });
      sec.append(h, body);
      grid.appendChild(sec);
      into = inner;
    };
    /** fill in each section's count once its cards are in */
    const counts = () => {
      for (const sec of grid.querySelectorAll(".shop-sec")) sec.querySelector("small")!.textContent = String(sec.querySelector(".shop-sec-grid")!.childElementCount);
    };
    const of = (kinds: string[]) => CATALOG.filter((x) => kinds.includes(x.kind));
    const items = (list: CatalogItem[]) => {
      for (const c of list) into.appendChild(this.itemCard(c));
    };
    const looks = (bg: boolean) => {
      for (const d of bg ? BACKGROUNDS : SUBSTRATES) {
        const key = (bg ? "bg:" : "sub:") + d.id;
        const owned = s.look.owned.includes(key);
        const inUse = (bg ? s.look.background : s.look.substrate) === d.id;
        const img = bg ? (backgroundTexture(d.id).image as HTMLCanvasElement).toDataURL() : substrateThumb(d as (typeof SUBSTRATES)[number]);
        const kind = bg ? "background" : "substrate";
        const el = this.card({
          key,
          tone: "look",
          img,
          name: d.name,
          blurb: d.blurb,
          price: d.price,
          block: inUse ? "In use" : null,
          ribbon: inUse ? "In use" : owned ? "Owned" : undefined,
          action: owned && !inUse ? "Use" : undefined,
          buy: () => (owned ? (this.host.setLook(kind, d.id), null) : this.host.buyLook(kind, d.id)),
        });
        el.classList.add("look");
        into.appendChild(el);
      }
    };
    if (this.tab === "food") {
      section("feed", "Food");
      items(of(["food"]));
      section("pill", "Care");
      items(of(["care"]));
    } else if (this.tab === "gear") {
      // what you can still buy first; what you have already sinks to the bottom
      // levelled gear (Lv 1 → 2 → 3, tank sizes) is one card that turns into the next upgrade as you buy each level
      const shop: HTMLElement[] = [], have: HTMLElement[] = [];
      for (const chain of upgradeChains(of(["gear"]))) {
        if (chain.length > 1) {
          const got = chain.filter((c) => s.gear.includes(c.id)).length;
          (got === chain.length ? have : shop).push(this.itemCard(chain[Math.min(got, chain.length - 1)], { chain, got }));
          continue;
        }
        const c = chain[0];
        const owned = c.extraTank ? s.tanks.length >= MAX_TANKS : !!c.unique && s.gear.includes(c.id);
        (owned ? have : shop).push(this.itemCard(c));
      }
      if (shop.length) {
        section("shop", "For sale");
        into.append(...shop);
      }
      if (have.length) {
        section("check", "Already yours");
        into.append(...have);
      }
    } else {
      const used = s.items.length;
      const room = document.createElement("div");
      room.className = "shop-room" + (used >= MAX_ITEMS ? " full" : "");
      room.innerHTML = `<span>${iconText("aquarium", "Room in this tank")}</span><b></b><div class="bar"><i></i></div>`;
      room.querySelector("b")!.textContent = `${used} / ${MAX_ITEMS}`;
      room.querySelector<HTMLElement>(".bar i")!.style.width = `${Math.min(100, (used / MAX_ITEMS) * 100)}%`;
      grid.appendChild(room);
      section("plant", "Plants");
      items(of(["plant"]));
      section("decor", "Decorations");
      items(of(["decor"]));
      section("look", "Backdrops");
      looks(true);
      section("sparkle", "Substrates");
      looks(false);
    }
    counts();
    const body = $("shopGrid");
    const y = body.scrollTop;
    body.replaceChildren(grid);
    body.scrollTop = y;
    if (this.justBought) {
      grid.querySelector<HTMLElement>(`[data-key="${CSS.escape(this.justBought)}"]`)?.classList.add("bought");
      this.justBought = null;
    }
  }

  /** one shop card; `level` makes it the card of an upgrade chain (`got` = levels already bought, `c` = the next or the top one) */
  private itemCard(c: CatalogItem, level?: { chain: CatalogItem[]; got: number }) {
    const s = this.host.state;
    let block: string | null = null;
    let ribbon: string | undefined;
    if (level) {
      if (level.got === level.chain.length) block = ribbon = "Owned";
    } else if (c.extraTank) {
      if (s.tanks.length >= MAX_TANKS) block = ribbon = "Owned";
    } else if (c.unique && s.gear.includes(c.id)) block = ribbon = "Owned";
    else if (c.requires && !s.gear.includes(c.requires)) block = "Needs " + catalogById(c.requires).name;
    else if (c.minTank && !tankAtLeast(c.minTank)) block = `Needs a ${TANK_SIZES[c.minTank].name} Tank`;
    else if ((c.kind === "plant" || c.kind === "decor") && s.items.length >= MAX_ITEMS) block = "No room";
    let meta: string | undefined;
    let have: number | undefined;
    if (c.kind === "plant") meta = `+${(c.o2! * 60).toFixed(0)} O₂/min`;
    if (c.kind === "food") have = c.food!.type === "flake" ? s.food.flake : s.food.pellet;
    if (c.kind === "care") have = c.care!.type === "conditioner" ? s.conditioner ?? 0 : s.medicine;
    if (c.extraTank) meta = `${s.tanks.length} of ${MAX_TANKS} tanks`;
    const price = c.extraTank ? extraTankPrice(s.tanks.length) : c.price;
    // the tank sizes grow the tank you already have, so even the first one is an upgrade
    const upgrade = !!level && level.got < level.chain.length && (level.got > 0 || level.chain[0].id in TANK_UPGRADES);
    const el = this.card({
      key: level ? level.chain[0].id : c.id,
      level: level && { got: level.got, n: level.chain.length, upgrade },
      tone: c.kind,
      img: itemThumb(this.host.renderer, c.id),
      name: c.name,
      scientific: c.scientific,
      blurb: c.blurb,
      meta,
      have,
      price,
      block,
      ribbon,
      buy: () => this.host.buyItem(c.id),
    });
    // gear you already have: a slim row, so what's still for sale stays in view
    if (ribbon && c.kind === "gear") el.classList.add("compact");
    return el;
  }

  private card(o: {
    key: string;
    /** an upgrade chain: levels bought of n; `upgrade` = the button upgrades what you have */
    level?: { got: number; n: number; upgrade: boolean };
    /** tints the picture's backdrop by what kind of thing it is */
    tone: string;
    img: string;
    name: string;
    scientific?: string;
    blurb: string;
    meta?: string;
    /** how many you already have (food, care) */
    have?: number;
    price: number;
    /** why it can't be bought (the button shows this instead of the price) */
    block: string | null;
    /** a corner tag on the picture */
    ribbon?: string;
    /** a button label in place of the price (e.g. "Use" for a backdrop you own) */
    action?: string;
    buy: () => string | null;
  }) {
    const el = document.createElement("div");
    el.className = `card shop-card tone-${o.tone}`;
    el.dataset.key = o.key;
    const short = !o.block && !o.action && this.host.state.cents < o.price;
    el.innerHTML = `<div class="stage"><img class="thumb" alt="" src="${o.img}"></div><div class="info"><h3></h3><p></p></div><button class="buy"></button>`;
    const stage = el.querySelector(".stage")!, info = el.querySelector(".info")!;
    el.querySelector("h3")!.textContent = o.name;
    if (o.scientific) el.querySelector("h3")!.after(sciLabel(o.scientific));
    el.querySelector("p")!.textContent = o.blurb;
    if (o.ribbon) {
      const r = document.createElement("span");
      r.className = "ribbon";
      r.innerHTML = iconText("check", o.ribbon);
      stage.appendChild(r);
      el.classList.add("owned");
    }
    if (o.have !== undefined) {
      const h = document.createElement("span");
      h.className = "have" + (o.have ? "" : " none");
      h.textContent = o.have ? `You have ${o.have}` : "None left";
      stage.appendChild(h);
    }
    if (o.level) {
      // one pip per level: bought ones filled, the next one ringed
      const { got, n } = o.level;
      const lv = document.createElement("div");
      lv.className = "lv";
      for (let i = 0; i < n; i++) {
        const pip = document.createElement("i");
        if (i < got) pip.className = "on";
        else if (i === got) pip.className = "next";
        lv.appendChild(pip);
      }
      const t = document.createElement("span");
      t.textContent = got >= n ? "Max level" : got ? `Lv ${got} → ${got + 1}` : `Lv 1 of ${n}`;
      lv.appendChild(t);
      info.insertBefore(lv, info.querySelector("p"));
    }
    if (o.meta) {
      const m = document.createElement("div");
      m.className = "meta";
      m.textContent = o.meta;
      info.appendChild(m);
    }
    const b = el.querySelector("button")!;
    if (o.block) {
      b.disabled = true;
      b.classList.add("blocked");
      b.textContent = o.block;
      if (o.ribbon) b.innerHTML = iconText("check", o.block);
    } else if (o.action) {
      b.classList.add("use");
      b.textContent = o.action;
    } else {
      const up = !!o.level?.upgrade;
      b.innerHTML = up ? `${icon("up")}<span class="up-word">Upgrade</span><span></span>` : `${icon("shop")}<span></span>`;
      if (up) b.classList.add("upgrade");
      b.querySelector("span:last-child")!.textContent = "$" + fmtMoney(o.price);
      if (short) {
        b.disabled = true;
        el.classList.add("short");
        const need = document.createElement("small");
        need.className = "need";
        need.textContent = `Need $${fmtMoney(o.price - this.host.state.cents)} more`;
        info.appendChild(need);
      }
    }
    b.addEventListener("click", () => {
      const err = o.buy();
      if (!err) {
        this.justBought = o.key;
        this.host.onChange();
        this.renderShop();
        const pill = $("shopMoney").parentElement!;
        pill.classList.remove("spent");
        void pill.offsetWidth;
        pill.classList.add("spent");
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
    const body = document.createElement("div"); // this tab's page (swipes as one piece)
    body.className = "tank-page";
    const tab = TANK_TABS[this.tankTabs.index][0];
    $("tankName").textContent = s.tanks[s.active]?.name ?? "";
    const done = () => {
      if (tab !== "Water") this.gaugesEl.remove(); // only the Water tab shows the gauges
      // a re-render (a pet's More / Less, a switch) keeps the page where it was scrolled to
      const tb = $("tankBody"), y = tb.scrollTop;
      tb.replaceChildren(body);
      tb.scrollTop = y;
      this.tankTabs.sync();
    };

    /** where new rows go: the page itself, a group card, or the settings under a switch */
    let into: HTMLElement = body;
    const row = (html: string) => {
      const d = document.createElement("div");
      d.className = "row";
      d.innerHTML = html;
      into.appendChild(d);
      return d;
    };
    /** a titled card that the next rows go into */
    const group = (ic?: IconName, title?: string) => {
      const g = document.createElement("section");
      g.className = "tgroup";
      if (ic && title) g.innerHTML = `<h4>${iconText(ic, title)}</h4>`;
      body.appendChild(g);
      into = g;
      return g;
    };
    /** the settings that belong to a switch: the next rows go here, and they hide while the switch is off */
    const subOf = (on: boolean) => {
      const d = document.createElement("div");
      d.className = "tsub";
      d.hidden = !on;
      into.appendChild(d);
      into = d;
      return d;
    };
    const toggle = (ic: IconName, label: string, sub: string, on: boolean, owned: boolean, set: (v: boolean) => void) => {
      const r = row(`<div><label></label><small></small></div><button class="toggle"></button>`);
      r.querySelector("label")!.innerHTML = iconText(ic, label);
      r.querySelector("small")!.textContent = owned ? sub : "Buy it in Supplies → Gear";
      const t = r.querySelector("button")!;
      t.classList.toggle("on", on && owned);
      t.disabled = !owned;
      t.addEventListener("click", () => {
        set(!t.classList.contains("on"));
        t.classList.toggle("on");
        this.host.onChange();
      });
      return r;
    };

    if (tab === "Water") {
      // ---- Water: the six gauges, then the filter and conditioner
      body.appendChild(this.gaugesEl);
      group("swirl", "Water care");
      row(info.filter
        ? `<div><label>${icon("swirl")} Filter level ${info.filter}</label><small>Slows dirt buildup. Upgrade it in Supplies → Gear.</small></div>`
        : `<div><label>${icon("swirl")} No filter</label><small>The water gets dirty fast. Buy a filter in Supplies → Gear.</small></div>`);
      const cn = s.conditioner ?? 0;
      const cr = row(`<div style="flex:1;min-width:0"><label>${icon("bubbles")} Water conditioner: ${Math.trunc(Number(cn)) || 0}</label><small>${(e.conditionerT ?? 0) > 0 ? "Working: dirt builds up slowly" : "+20% clean and slower dirt for 3 minutes"}</small></div><button class="btn"></button>`);
      const cb = cr.querySelector("button")!;
      cb.textContent = cn ? "Add" : "Buy";
      cb.addEventListener("click", () => {
        if (cn) {
          this.host.useConditioner();
          this.renderTank();
        } else this.host.buyMedicine();
      });
      return done();
    }
    if (tab === "Equipment") {
      // ---- Equipment: cards for temperature, air, the feeder, the light and the tank's style.
      //      A switch's own settings fold away while it is off.
      group("temp", "Heat & air");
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
      const feederTier = has("feeder3") ? 3 : has("feeder2") ? 2 : has("feeder") ? 1 : 0;
      group("feed", "Feeding");
      let feederSub: HTMLElement | null = null;
      toggle("feed", `Auto feeder${feederTier ? ` Lv ${feederTier}` : ""}`, "Drops food on a timer (uses your stock)", e.feederOn !== false, feederTier > 0, (v) => {
        e.feederOn = v;
        if (feederSub) feederSub.hidden = !v;
      });
      if (feederTier >= 1) feederSub = subOf(e.feederOn !== false);
      if (feederTier >= 1) {
        // Lv 1: which food it drops
        const fo = row(`<div><label></label><small>What the feeder drops.</small></div><div class="seg" role="radiogroup" aria-label="Feeder food"></div>`);
        fo.classList.add("stack");
        fo.querySelector("label")!.innerHTML = iconText("feed", "Feeder food");
        const fseg = fo.querySelector(".seg")!;
        for (const [id, name] of [["flake", "Flakes"], ["pellet", "Treat pellets"]] as const) {
          const b = document.createElement("button");
          b.textContent = name;
          b.setAttribute("role", "radio");
          const on = (e.feederFood ?? "flake") === id;
          b.classList.toggle("on", on);
          b.setAttribute("aria-checked", String(on));
          b.addEventListener("click", () => {
            e.feederFood = id;
            fseg.querySelectorAll("button").forEach((x) => {
              x.classList.toggle("on", x === b);
              x.setAttribute("aria-checked", String(x === b));
            });
            this.host.onChange();
          });
          fseg.appendChild(b);
        }
      }
      if (feederTier >= 2) {
        // Lv 2: how many pinches each feeding
        const ar = row(`<div style="flex:1"><label>Amount: <b id="fa"></b></label><small>Pinches dropped each feeding. Auto adds a pinch for every 3 fish. More means more waste if it isn't eaten.</small><input id="far" type="range" min="0" max="8" step="1"></div>`);
        const fa = ar.querySelector<HTMLElement>("#fa")!;
        const far = ar.querySelector<HTMLInputElement>("#far")!;
        const amt = Math.min(8, Math.max(0, Math.round(e.feederAmount ?? 0)));
        const alabel = (n: number) => (n === 0 ? "Auto (by fish count)" : `${n} ${n === 1 ? "pinch" : "pinches"}`);
        far.value = String(amt);
        fillRange(far);
        fa.textContent = alabel(amt);
        far.addEventListener("input", () => {
          e.feederAmount = +far.value;
          fa.textContent = alabel(e.feederAmount);
        });
      }
      if (feederTier >= 3) {
        toggle("heart", "Hunger sensor", "Dispenses food straight away when a fish begs at the top of the tank", e.feederSensor !== false, true, (v) => (e.feederSensor = v));
      }
      if (has("feeder")) {
        const fr = row(`<div style="flex:1"><label>Feeds every: <b id="fh"></b></label><small>In-game hours. Waits for morning rather than feeding at night.</small><input id="fhr" type="range" min="1" max="8" step="1"></div>`);
        const fh = fr.querySelector<HTMLElement>("#fh")!;
        const fhr = fr.querySelector<HTMLInputElement>("#fhr")!;
        const hours = Math.min(8, Math.max(1, e.feederHours ?? 4));
        const label = (h: number) => `${h} ${h === 1 ? "hour" : "hours"}`;
        fhr.value = String(hours);
        fillRange(fhr);
        fh.textContent = label(hours);
        fhr.addEventListener("input", () => {
          e.feederHours = +fhr.value;
          fh.textContent = label(e.feederHours);
        });
      }
      const lightTier = has("light3") ? 3 : has("light2") ? 2 : has("light") ? 1 : 0;
      group("bulb", "Light");
      let lightSub: HTMLElement | null = null;
      toggle("bulb", `Tank light${lightTier ? ` Lv ${lightTier}` : ""}`, "Plants make more oxygen; glows at night", e.lightOn, lightTier > 0, (v) => {
        e.lightOn = v;
        if (lightSub) lightSub.hidden = !v;
      });
      if (lightTier >= 1) lightSub = subOf(e.lightOn);
      let lightNote: HTMLElement | null = null;
      const refreshLightNote = () => {
        if (!lightNote) return;
        const li = this.host.lightInfo();
        const use = li.spectrum >= 1.05 ? "very well" : li.spectrum >= 0.9 ? "well" : li.spectrum >= 0.7 ? "so-so" : "poorly";
        const algae = li.excess > 0.05
          ? `Too bright for ${li.plants ? `${li.plants} ${li.plants === 1 ? "plant" : "plants"}` : "a tank with no plants"}: green glass algae grows faster. Add plants or turn it down. (Overfeeding grows brown diatoms instead: feed less.)`
          : "Your plants can use all this light: no extra algae.";
        lightNote.textContent = (lightTier >= 2 ? `Plants use this colour ${use}. ` : "") + algae;
      };
      if (lightTier >= 1) {
        // brightness: Low / Medium / High
        const br = row(`<div><label></label><small>Brighter light means more oxygen from your plants.</small></div><div class="seg" role="radiogroup" aria-label="Light brightness"></div>`);
        br.classList.add("stack");
        br.querySelector("label")!.innerHTML = iconText("sun", "Brightness");
        const seg = br.querySelector(".seg")!;
        const cur = Math.min(2, Math.max(0, e.lightLevel ?? 1));
        LIGHT_LEVELS.forEach((lv, i) => {
          const b = document.createElement("button");
          b.textContent = lv.name;
          b.setAttribute("role", "radio");
          b.classList.toggle("on", i === cur);
          b.setAttribute("aria-checked", String(i === cur));
          b.addEventListener("click", () => {
            e.lightLevel = i;
            refreshLightNote();
            seg.querySelectorAll("button").forEach((x, j) => {
              x.classList.toggle("on", j === i);
              x.setAttribute("aria-checked", String(j === i));
            });
            this.host.onChange();
          });
          seg.appendChild(b);
        });
      }
      if (lightTier >= 2) {
        // Lv 2: RGB. Preset swatches plus a custom colour picker
        const cr = row(`<div><label></label><small>Pick a colour for the tank light.</small></div><div class="swatches"></div>`);
        cr.classList.add("stack");
        cr.querySelector("label")!.innerHTML = iconText("sparkle", "Colour");
        const box = cr.querySelector(".swatches")!;
        box.classList.add("light-swatches");
        const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
        const cur = e.lightColor ?? LIGHT_WHITE;
        const mark = (n: number) => box.querySelectorAll<HTMLElement>("button.sw").forEach((b) => b.classList.toggle("on", +b.dataset.c! === n));
        const setColor = (n: number) => {
          e.lightColor = n;
          refreshLightNote();
          mark(n);
          this.host.onChange();
        };
        for (const n of LIGHT_COLORS) {
          const b = document.createElement("button");
          b.className = "sw";
          b.dataset.c = String(n);
          b.style.background = hex(n);
          b.setAttribute("aria-label", "Light colour " + hex(n));
          b.addEventListener("click", () => setColor(n));
          box.appendChild(b);
        }
        // custom colour: a rainbow circle (a dot of your colour in the middle once picked) over the browser's own colour picker
        const pick = document.createElement("label");
        pick.className = "sw-pick";
        pick.innerHTML = '<i></i><input type="color" aria-label="Pick a custom light colour">';
        const input = pick.querySelector("input")!;
        const dot = pick.querySelector("i") as HTMLElement;
        const paintPick = () => {
          const c = e.lightColor ?? LIGHT_WHITE;
          const custom = !LIGHT_COLORS.includes(c as never);
          pick.classList.toggle("on", custom);
          dot.style.background = custom ? hex(c) : "";
          input.value = hex(c);
        };
        input.addEventListener("input", () => { setColor(parseInt(input.value.slice(1), 16)); paintPick(); });
        box.appendChild(pick);
        paintPick();
        mark(cur);
      }
      if (lightTier >= 2) {
        // Lv 2: move the lamp. A top-down map of the tank (back at the top): drag the dot to where the beam should start
        const pr = row(`<div class="row-head"><div><label></label><small>Drag to move where the beam shines from.</small></div><button class="btn">Centre</button></div><div class="lamp-pad" role="slider" tabindex="0" aria-label="Light position"><span class="lamp-pad-back">Back</span><span class="lamp-pad-front">Front</span><i class="lamp-pad-bar"></i><b class="lamp-pad-dot"></b></div>`);
        pr.classList.add("stack");
        pr.querySelector("label")!.innerHTML = iconText("move", "Position");
        const pad = pr.querySelector<HTMLElement>(".lamp-pad")!;
        const dot = pad.querySelector<HTMLElement>(".lamp-pad-dot")!;
        const bar = pad.querySelector<HTMLElement>(".lamp-pad-bar")!;
        pad.style.aspectRatio = `${TANK.w} / ${TANK.d}`;
        // the bar spans the lamp's real width; the dot slides along it, and the bar slides front/back with it
        bar.style.width = (Math.min(5.6, TANK.w - 0.6) / TANK.w) * 100 + "%";
        const clamp1 = (v: number) => Math.min(1, Math.max(-1, v));
        const place = () => {
          const sx = e.lightX ?? 0, sz = e.lightZ ?? 0;
          const z = sz < 0 ? sz * BEAM_RANGE.zBack : sz * BEAM_RANGE.zFront;
          const v = (z / TANK.d + 0.5) * 100;
          dot.style.left = ((sx * BEAM_RANGE.x) / TANK.w + 0.5) * 100 + "%";
          dot.style.top = bar.style.top = v + "%";
          pad.setAttribute("aria-valuetext", `${Math.round(sx * 100)}% right, ${Math.round(sz * 100)}% front`);
        };
        const setFrom = (cx: number, cy: number) => {
          const r = pad.getBoundingClientRect();
          const x = ((cx - r.left) / r.width - 0.5) * TANK.w, z = ((cy - r.top) / r.height - 0.5) * TANK.d;
          e.lightX = BEAM_RANGE.x ? clamp1(x / BEAM_RANGE.x) : 0;
          e.lightZ = z < 0 ? (BEAM_RANGE.zBack ? clamp1(z / BEAM_RANGE.zBack) : 0) : BEAM_RANGE.zFront ? clamp1(z / BEAM_RANGE.zFront) : 0;
          place();
        };
        pad.addEventListener("pointerdown", (ev) => {
          ev.preventDefault();
          pad.setPointerCapture(ev.pointerId);
          pad.classList.add("drag");
          setFrom(ev.clientX, ev.clientY);
        });
        pad.addEventListener("pointermove", (ev) => {
          if (pad.hasPointerCapture(ev.pointerId)) setFrom(ev.clientX, ev.clientY);
        });
        const end = (ev: PointerEvent) => {
          if (!pad.classList.contains("drag")) return;
          pad.classList.remove("drag");
          if (pad.hasPointerCapture(ev.pointerId)) pad.releasePointerCapture(ev.pointerId);
          this.host.onChange();
        };
        pad.addEventListener("pointerup", end);
        pad.addEventListener("pointercancel", end);
        // arrow keys nudge the lamp
        pad.addEventListener("keydown", (ev) => {
          const step = 0.1, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
          if (!d) return;
          ev.preventDefault();
          e.lightX = clamp1((e.lightX ?? 0) + d[0]);
          e.lightZ = clamp1((e.lightZ ?? 0) + d[1]);
          place();
          this.host.onChange();
        });
        pr.querySelector<HTMLButtonElement>(".btn")!.addEventListener("click", () => {
          e.lightX = 0;
          e.lightZ = 0;
          place();
          this.host.onChange();
        });
        place();
        // Lv 2: how wide the cone is. Wide reaches the top corners; narrow makes a focused spotlight
        const wr = row(`<div style="flex:1"><label></label><small>Wide reaches the corners; narrow makes a focused spotlight.</small><input type="range" min="0" max="1" step="0.05" aria-label="Beam width"></div>`);
        const wl = wr.querySelector("label")!;
        const wIn = wr.querySelector<HTMLInputElement>("input")!;
        const wName = (v: number) => (v < 0.3 ? "Narrow" : v < 0.7 ? "Medium" : "Wide");
        const showW = () => (wl.innerHTML = iconText("sun", "Beam width: ") + `<b>${wName(+wIn.value)}</b>`);
        wIn.value = String(Math.min(1, Math.max(0, e.lightWidth ?? 0.5)));
        fillRange(wIn);
        showW();
        wIn.addEventListener("input", () => {
          e.lightWidth = +wIn.value;
          showW();
        });
        wIn.addEventListener("change", () => this.host.onChange());
      }
      if (lightTier >= 3) {
        // Lv 3: auto mode switches the light by day or by night, and moonlight fills the time it's off
        const autoRows: HTMLElement[] = [], moonRows: HTMLElement[] = [];
        const sync = () => {
          const auto = !!e.lightAuto;
          autoRows.forEach((r) => (r.hidden = !auto));
          moonRows.forEach((r) => (r.hidden = !auto || !e.lightMoon));
        };
        const seg = (ic: IconName, label: string, sub: string, names: readonly string[], cur: number, pick: (i: number) => void) => {
          const r = row(`<div><label></label><small></small></div><div class="seg" role="radiogroup"></div>`);
          r.classList.add("stack");
          r.querySelector("label")!.innerHTML = iconText(ic, label);
          r.querySelector("small")!.textContent = sub;
          const box = r.querySelector(".seg")!;
          box.setAttribute("aria-label", label);
          names.forEach((n, i) => {
            const b = document.createElement("button");
            b.textContent = n;
            b.setAttribute("role", "radio");
            b.classList.toggle("on", i === cur);
            b.setAttribute("aria-checked", String(i === cur));
            b.addEventListener("click", () => {
              pick(i);
              box.querySelectorAll("button").forEach((x, j) => {
                x.classList.toggle("on", j === i);
                x.setAttribute("aria-checked", String(j === i));
              });
              sync();
              this.host.onChange();
            });
            box.appendChild(b);
          });
          return r;
        };
        toggle("clock", "Auto day / night", "Turns the light on and off by itself", !!e.lightAuto, true, (v) => {
          e.lightAuto = v;
          sync();
        });
        autoRows.push(seg("sun", "Shine during", "On by day and off at night, or the other way round. It fades over dusk and dawn.",
          ["Day", "Night"], e.lightSchedule === "night" ? 1 : 0, (i) => (e.lightSchedule = i ? "night" : "day")));
        toggle("moon", "Moonlight", "While auto mode has the light off, it glows a dim blue instead, fading in as the light fades out", !!e.lightMoon, true, (v) => {
          e.lightMoon = v;
          sync();
        });
        autoRows.push(into.lastElementChild as HTMLElement);
        moonRows.push(seg("moon", "Moonlight brightness", "Just for looks: moonlight doesn't feed plants or algae.",
          MOON_LEVELS.map((m) => m.name), Math.min(2, Math.max(0, e.lightMoonLevel ?? 1)), (i) => (e.lightMoonLevel = i)));
        sync();
      }
      if (lightTier >= 1) {
        const nr = row(`<small class="light-note"></small>`);
        lightNote = nr.querySelector<HTMLElement>(".light-note")!;
        refreshLightNote();
      }
      group();
      const fr = row(`<div><label></label><small>Dark trim around the glass, or a clean rimless look.</small></div><div class="seg" role="radiogroup" aria-label="Tank style"></div>`);
      fr.classList.add("stack");
      fr.querySelector("label")!.innerHTML = iconText("tankStyle", "Tank style");
      const fseg2 = fr.querySelector(".seg")!;
      const curFrame = s.look.frame ?? "framed";
      (["framed", "glass"] as const).forEach((st) => {
        const b = document.createElement("button");
        b.textContent = st === "framed" ? "Framed" : "Glass";
        b.setAttribute("role", "radio");
        b.classList.toggle("on", st === curFrame);
        b.setAttribute("aria-checked", String(st === curFrame));
        b.addEventListener("click", () => {
          this.host.setFrame(st);
          fseg2.querySelectorAll("button").forEach((x) => {
            const on = x === b;
            x.classList.toggle("on", on);
            x.setAttribute("aria-checked", String(on));
          });
        });
        fseg2.appendChild(b);
      });
      return done();
    }

    // ---- Pets: a summary, then one card per pet (the ones that need you first)
    const pets = this.host.fishList();
    const status = (f: (typeof pets)[number]): [rank: number, cls: string, ic: IconName, label: string] =>
      f.sick && !f.treated ? [0, "bad", "sick", "Sick"]
      : f.treated ? [1, "info", "pill", "Getting better"]
      : f.hunger < 30 ? [2, "warn", "feed", "Hungry"]
      : f.happiness < 35 ? [2, "warn", "worried", "Unhappy"]
      : [3, "good", "happy", "Happy"];
    const sorted = pets.map((f, i) => ({ f, st: status(f), i })).sort((a, b) => a.st[0] - b.st[0] || a.i - b.i);
    const needCare = sorted.filter((p) => p.st[0] < 3 && p.st[0] !== 1).length;

    const sum = document.createElement("div");
    sum.className = "pet-summary";
    const chip = (cls: string, ic: IconName, text: string) => {
      const c = document.createElement("span");
      c.className = "pchip " + cls;
      c.innerHTML = iconText(ic, text);
      sum.appendChild(c);
    };
    chip("", "fish", `${pets.length} ${pets.length === 1 ? "pet" : "pets"}`);
    if (needCare) chip("warn", "warning", `${needCare} ${needCare === 1 ? "needs" : "need"} care`);
    else if (pets.length) chip("good", "happy", "All doing well");
    chip(s.medicine ? "" : "muted", "pill", `Medicine: ${s.medicine}`);
    body.appendChild(sum);
    if (!pets.length) {
      const empty = document.createElement("p");
      empty.className = "pets-empty";
      empty.textContent = "No pets yet. Visit the Pet Store to bring one home!";
      body.appendChild(empty);
    }

    // a labelled stat bar with its value; green, amber below 45%, red below 25%
    const bar = (ic: IconName, label: string, v: number) => {
      const lvl = v < 25 ? "bad" : v < 45 ? "warn" : "good";
      return `<div class="pbar ${lvl}">${icon(ic)}<span class="pbar-l">${label}</span><div class="bar"><i style="width:${Math.round(v)}%"></i></div><span class="pbar-v">${Math.round(v)}%</span></div>`;
    };
    for (const { f, st } of sorted) {
      const sp = SPECIES[f.species];
      const open = this.openPets.has(f.id);
      const needsMed = f.sick && !f.treated;
      const card = document.createElement("div");
      card.className = "petcard" + (st[0] === 0 ? " alert" : "") + (open ? " open" : "");
      card.innerHTML = `
        <div class="pet-main">
          <img alt="">
          <div class="pet-id">
            <div class="pet-name"><button class="pet-rename" aria-label="Rename"><b></b>${icon("pencil")}</button></div>
            <small class="pet-sp"></small>
            <span class="pstatus ${st[1]}">${iconText(st[2], st[3])}</span>
          </div>
        </div>
        <div class="pet-stats">${bar("heart", "Health", f.health)}${bar("feed", "Fullness", f.hunger)}${bar("happy", "Happiness", f.happiness)}</div>
        <div class="pet-note" hidden></div>
        <div class="pet-care"></div>
        <div class="pet-actions"></div>
        <div class="pet-more"></div>`;
      (card.querySelector("img") as HTMLImageElement).src = fishThumb(this.host.renderer, f.species, f.variant, false, f.seed);
      card.querySelector("b")!.textContent = f.name;
      card.querySelector(".pet-sp")!.textContent = (f.grow !== undefined && f.grow < 1 ? "Baby " : "") + petTitle(f.species, f.variant);
      // what's bothering them, right on the card (so you know what to fix without opening the details)
      if (f.note && st[0] < 3) {
        const n = card.querySelector<HTMLElement>(".pet-note")!;
        n.hidden = false;
        n.innerHTML = iconText("worried", f.note);
      }
      const rename = () =>
        confirmPopup("Rename pet", `What should ${f.name} be called?`, "Save", (n) => {
          this.host.rename(f.id, n);
          this.renderTank();
        }, f.name, false);
      card.querySelector(".pet-rename")!.addEventListener("click", rename);

      // ---- care: medicine for a sick pet, or how far along the treatment is
      const care = card.querySelector<HTMLElement>(".pet-care")!;
      if (needsMed) {
        const b = document.createElement("button");
        b.className = "btn care-btn " + (s.medicine ? "medicine" : "buy-med");
        b.innerHTML = s.medicine
          ? `${icon("pill")}<span>Give medicine</span><small>${Math.trunc(Number(s.medicine)) || 0} left</small>`
          : `${icon("shop")}<span>Buy medicine</span><small>none left</small>`;
        b.addEventListener("click", () => {
          if (!s.medicine) return this.host.buyMedicine();
          this.host.treat(f.id);
          this.renderTank();
        });
        care.appendChild(b);
      } else if (f.treated) {
        const pct = Math.max(8, Math.round(100 - (Math.min(45, f.treatLeft) / 45) * 100));
        care.innerHTML = `<div class="healing">${iconText("pill", "Medicine working")}<div class="bar"><i style="width:${pct}%"></i></div><small></small></div>`;
        care.querySelector("small")!.textContent = `Keep the water clean while ${f.name} heals`;
      }
      if (!care.childElementCount) care.remove();

      // ---- main actions: swim (or control) and the details toggle
      const actions = card.querySelector(".pet-actions")!;
      if (sp.kind === "fish" || sp.rideable) {
        const swim = document.createElement("button");
        swim.className = "btn primary";
        swim.innerHTML = iconText(sp.kind === "fish" ? "look" : "move", sp.kind === "fish" ? "Swim as " + f.name : "Control " + f.name);
        swim.addEventListener("click", () => {
          this.close();
          this.host.swimAs(f.id);
        });
        actions.appendChild(swim);
      } else {
        const tiny = document.createElement("small");
        tiny.className = "pet-tiny";
        tiny.textContent = "Too tiny to control";
        actions.appendChild(tiny);
      }
      const more = document.createElement("button");
      more.className = "btn ghost more-btn";
      more.setAttribute("aria-label", open ? "Hide details" : "Details");
      more.setAttribute("aria-expanded", String(open));
      more.innerHTML = `${iconText("info", open ? "Less" : "More")}<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const toggle = () => {
        if (this.openPets.has(f.id)) this.openPets.delete(f.id);
        else this.openPets.add(f.id);
        this.renderTank();
      };
      more.addEventListener("click", toggle);
      actions.appendChild(more);

      // ---- details: who they are, what they need, and the rarely used actions
      const det = card.querySelector<HTMLElement>(".pet-more")!;
      det.hidden = !open;
      if (open) {
        det.innerHTML = `<small class="sci"></small><p class="lore"></p><p class="needs"></p><p class="temp-need"></p><p class="note"></p>
          <div class="pet-more-actions">${s.tanks.length > 1 ? `<button class="btn ghost move">${iconText("move", "Move tank")}</button>` : ""}<button class="btn danger give">${iconText("wave", "Give to a friend")}</button></div>`;
        det.querySelector(".sci")!.textContent = sp.scientific;
        det.querySelector(".lore")!.textContent = sp.lore;
        det.querySelector(".needs")!.textContent = "Needs: " + sp.needs;
        // the water this species likes, next to what the tank is now (red when it's outside that range)
        const w = s.env.temp, cold = w < sp.tempMin, hot = w > sp.tempMax;
        const tn = det.querySelector<HTMLElement>(".temp-need")!;
        tn.innerHTML = iconText("temp", `Likes ${sp.tempMin}–${sp.tempMax}°C · tank is ${w.toFixed(1)}°C${cold ? " (too cold)" : hot ? " (too warm)" : ""}`);
        tn.classList.toggle("bad", cold || hot);
        const noteEl = det.querySelector<HTMLElement>(".note")!;
        if (f.note && st[0] < 3) noteEl.remove(); // already shown on the card
        else noteEl.innerHTML = f.note ? iconText("worried", f.note) : iconText("happy", "Everything this pet needs is in the tank.");
        det.querySelector(".move")?.addEventListener("click", () => {
          const options = s.tanks.map((t, i) => {
            const pets = t.fish.filter((x) => !x.dead).length;
            const max = TANK_SIZES[t.tank].maxPets;
            return { i, label: t.name, sub: `${TANK_SIZES[t.tank].name} · ${pets}/${max} pets`, full: pets >= max };
          }).filter((o) => o.i !== s.active);
          choicePopup(`Move ${f.name}?`, `${f.name} will swim in the other tank from now on.`, options.map((o) => ({ label: o.label, sub: o.full ? "Full" : o.sub, disabled: o.full })), (k) => {
            const err = this.host.moveToTank(f.id, options[k].i);
            if (err) return this.host.toast(err);
            this.openPets.delete(f.id);
            this.renderTank();
          });
        });
        det.querySelector(".give")!.addEventListener("click", () => {
          confirmPopup(`Give ${f.name} away?`, `${f.name} will go live in a friend's tank. This frees up space.`, "Give away", () => {
            this.openPets.delete(f.id);
            this.host.rehome(f.id);
            this.renderTank();
          });
        });
      }
      // tapping the picture also opens the details
      card.querySelector("img")!.addEventListener("click", toggle);
      body.appendChild(card);
    }
  done();
  }
}

/**
 * In-game popup (instead of the browser's confirm/prompt boxes).
 * With `input`, it shows a text field (prefilled, max 16 chars) and passes the typed text to `onOk`.
 */
export function confirmPopup(title: string, text: string, okLabel: string, onOk: (value: string) => void, input?: string, danger = true) {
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

/** In-game popup with a list of choices (one button each) and Cancel (`cancel` renames it). */
export function choicePopup(title: string, text: string, options: { label: string; sub: string; disabled?: boolean }[], onPick: (index: number) => void, cancel = "Cancel") {
  const wrap = document.createElement("div");
  wrap.id = "confirmPopup";
  wrap.innerHTML = `<div class="pill"><h2></h2><p></p><div class="choices"></div><div class="actions"><button class="btn"></button></div></div>`;
  wrap.querySelector(".actions button")!.textContent = cancel;
  wrap.querySelector("h2")!.textContent = title;
  wrap.querySelector("p")!.textContent = text;
  const close = () => wrap.remove();
  const list = wrap.querySelector(".choices")!;
  options.forEach((o, k) => {
    const b = document.createElement("button");
    b.className = "btn choice";
    b.disabled = !!o.disabled;
    b.innerHTML = "<b></b><small></small>";
    b.querySelector("b")!.textContent = o.label;
    b.querySelector("small")!.textContent = o.sub;
    b.addEventListener("click", () => {
      close();
      onPick(k);
    });
    list.appendChild(b);
  });
  wrap.querySelector(".actions button")!.addEventListener("click", close);
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  document.getElementById("app")!.appendChild(wrap);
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
