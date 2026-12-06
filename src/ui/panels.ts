// Shop modal + Tank Controls sheet.
import type * as THREE from "three";
import {
  BETTA_BANDS,
  BETTA_PATTERNS,
  BETTA_TAILS,
  CATALOG,
  MAX_FISH,
  MAX_ITEMS,
  SPECIES,
  bettaVariant,
  catalogById,
  colorsFor,
  parseBetta,
  randomSeed,
  variantName,
  type BettaLook,
  type CatalogItem,
  type SpeciesId,
} from "../config";
import type { GameState } from "../save";
import { $, fmtMoney } from "./hud";
import { fishThumb, itemThumb } from "./thumbs";

export interface PanelHost {
  state: GameState;
  renderer: THREE.WebGLRenderer;
  buyFish(species: SpeciesId, variant?: string, seed?: number): string | null; // returns error text or null
  buyItem(id: string): string | null;
  fishList(): { id: number; name: string; species: SpeciesId; variant: string; seed: number; hunger: number; happiness: number; sick: boolean }[];
  swimAs(id: number): void;
  rehome(id: number): void;
  envInfo(): { capacity: number; bioload: number; filter: number; plants: number };
  resetGame(): void;
  onChange(): void;
}

type Tab = "fish" | "plant" | "decor" | "gear" | "food";
const TABS: [Tab, string][] = [
  ["fish", "🐠 Fish"],
  ["plant", "🌿 Plants"],
  ["decor", "🏰 Decor"],
  ["gear", "🔧 Gear"],
  ["food", "🍤 Food"],
];

export class Panels {
  private tab: Tab = "fish";
  /** current choice in the betta designer */
  private betta: BettaLook = { tail: "halfmoon", pattern: "solid", color: "red" };
  /** random seed of the koi shown in the designer; the one you buy is exactly this one */
  private bettaSeed = randomSeed();
  constructor(private host: PanelHost) {
    document.querySelectorAll<HTMLButtonElement>("[data-close]").forEach((b) =>
      b.addEventListener("click", () => this.close(b.dataset.close!)),
    );
    const tabs = $("shopTabs");
    for (const [id, label] of TABS) {
      const b = document.createElement("button");
      b.className = "tab";
      b.dataset.tab = id;
      b.textContent = label;
      b.addEventListener("click", () => {
        this.tab = id;
        this.renderShop();
      });
      tabs.appendChild(b);
    }
  }

  isOpen() {
    return !$("shop").classList.contains("hidden") || !$("tankPanel").classList.contains("hidden");
  }

  close(id?: string) {
    if (!id || id === "shop") $("shop").classList.add("hidden");
    if (!id || id === "tankPanel") $("tankPanel").classList.add("hidden");
  }

  openShop() {
    this.close("tankPanel");
    $("shop").classList.remove("hidden");
    this.renderShop();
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
    const grid = document.createElement("div");
    grid.className = "grid";
    if (this.tab === "fish") {
      grid.appendChild(this.bettaDesigner());
      for (const sp of Object.values(SPECIES)) {
        if (sp.id === "betta") continue;
        const full = s.fish.length >= MAX_FISH;
        const c = this.card(
          fishThumb(this.host.renderer, sp.id),
          sp.name,
          sp.blurb,
          `Likes ${sp.tempMin}–${sp.tempMax}°C · size ${sp.bioload}`,
          sp.price,
          full ? "Tank full" : null,
          () => this.host.buyFish(sp.id),
        );
        c.querySelector("h3")!.after(sciLabel(sp.scientific));
        grid.appendChild(c);
      }
    } else {
      for (const c of CATALOG.filter((x) => x.kind === this.tab)) {
        grid.appendChild(this.itemCard(c));
      }
    }
    const body = $("shopGrid");
    body.replaceChildren(grid);
  }

  /** Betta card with tail-type / pattern / color pickers and a live preview. */
  private bettaDesigner() {
    const sp = SPECIES.betta;
    const look = this.betta;
    const variant = bettaVariant(look);
    const full = this.host.state.fish.length >= MAX_FISH;
    const el = this.card(
      // preview with the seed the fish will get, so a koi looks exactly like the one you'll buy
      fishThumb(this.host.renderer, "betta", variant, true, this.bettaSeed),
      `${variantName("betta", variant)} Betta`,
      sp.blurb,
      `Likes ${sp.tempMin}–${sp.tempMax}°C · size ${sp.bioload}`,
      sp.price,
      full ? "Tank full" : null,
      () => {
        const err = this.host.buyFish("betta", variant, this.bettaSeed);
        if (!err) this.bettaSeed = randomSeed(); // next koi gets a new pattern
        return err;
      },
    );
    el.classList.add("designer");
    el.querySelector("h3")!.after(sciLabel(sp.scientific));

    const opts = document.createElement("div");
    opts.className = "designer-opts";
    const group = <T extends string>(title: string, items: { id: T; name: string; note?: string; hex?: number; group?: string; swatch?: number[]; css?: string }[], current: T, set: (v: T) => void, swatches = false) => {
      const g = document.createElement("div");
      g.className = "pick-group";
      const h = document.createElement("div");
      h.className = "pick-title";
      const cur = items.find((i) => i.id === current)!;
      h.innerHTML = `<b></b> <span></span>`;
      h.querySelector("b")!.textContent = title;
      h.querySelector("span")!.textContent = cur.note ? `${cur.name} · ${cur.note}` : cur.name;
      const row = document.createElement("div");
      row.className = "pick-row";
      let lastGroup = "";
      for (const it of items) {
        if (it.group && it.group !== lastGroup) {
          lastGroup = it.group;
          const gl = document.createElement("span");
          gl.className = "swatch-group";
          gl.textContent = it.group;
          row.appendChild(gl);
        }
        const b = document.createElement("button");
        b.className = swatches ? "swatch" : "pick";
        b.classList.toggle("on", it.id === current);
        b.title = it.name;
        b.setAttribute("aria-label", it.name);
        if (swatches) b.style.background = it.css ?? swatchCss(it.swatch ?? [it.hex!]);
        else b.textContent = it.name;
        b.addEventListener("click", () => {
          set(it.id);
          // keep the combination valid (most colors are Solid-only)
          this.betta = parseBetta(bettaVariant(this.betta));
          this.renderShop();
        });
        row.appendChild(b);
      }
      g.append(h, row);
      opts.appendChild(g);
    };
    group("Tail", BETTA_TAILS, look.tail, (v) => (look.tail = v));
    group("Pattern", BETTA_PATTERNS, look.pattern, (v) => (look.pattern = v));
    if (BETTA_PATTERNS.find((p) => p.id === look.pattern)!.colored) {
      // Solid: every color line (grouped) · Butterfly: classic & fancy bodies · Marble: color combinations
      const colors = colorsFor(look.pattern).map((c) => ({ ...c, group: look.pattern === "solid" ? c.group : look.pattern === "butterfly" ? c.bfGroup : undefined }));
      if (look.pattern === "butterfly") colors.sort((a, b) => (a.group === b.group ? 0 : a.group === "Classic" ? -1 : 1)); // Classic, then Fancy
      group(look.pattern === "butterfly" ? "Body" : "Color", colors, look.color, (v) => (look.color = v), true);
      if (look.pattern === "butterfly") {
        // clear band shown as a checkerboard (see-through)
        const bands = BETTA_BANDS.map((b) => (b.id === "clear" ? { ...b, css: "repeating-conic-gradient(#cfe3e8 0 25%, #ffffff 0 50%) 0 0 / 10px 10px" } : b));
        group("Band", bands, look.band ?? "white", (v) => (look.band = v), true);
      }
    }
    if (look.pattern === "koi" || look.pattern === "marble") {
      // every koi is one of a kind: reroll until you like the patches
      const reroll = document.createElement("button");
      reroll.className = "pick reroll";
      reroll.textContent = "🎲 New patches";
      reroll.addEventListener("click", () => {
        this.bettaSeed = randomSeed();
        this.renderShop();
      });
      opts.appendChild(reroll);
    }
    el.querySelector(".meta")!.after(opts);
    return el;
  }

  private itemCard(c: CatalogItem) {
    const s = this.host.state;
    let block: string | null = null;
    if (c.unique && s.gear.includes(c.id)) block = "Owned ✓";
    else if (c.requires && !s.gear.includes(c.requires)) block = "Needs " + catalogById(c.requires).name;
    else if ((c.kind === "plant" || c.kind === "decor") && s.items.length >= MAX_ITEMS) block = "No room";
    let meta = "";
    if (c.kind === "plant") meta = `+${(c.o2! * 60).toFixed(0)} O₂/min`;
    if (c.kind === "food") meta = `You have ${c.food!.type === "flake" ? s.food.flake : s.food.pellet}`;
    return this.card(itemThumb(this.host.renderer, c.id), c.name, c.blurb, meta, c.price, block, () => this.host.buyItem(c.id));
  }

  private card(img: string, name: string, blurb: string, meta: string, price: number, block: string | null, buy: () => string | null) {
    const el = document.createElement("div");
    el.className = "card";
    const afford = this.host.state.cents >= price;
    el.innerHTML = `<img class="thumb" alt="" src="${img}"><h3></h3><p></p><div class="meta"></div><button class="buy"></button>`;
    el.querySelector("h3")!.textContent = name;
    el.querySelector("p")!.textContent = blurb;
    el.querySelector(".meta")!.textContent = meta;
    const b = el.querySelector("button")!;
    if (block) {
      b.textContent = block;
      b.disabled = true;
      if (block.startsWith("Owned")) b.classList.add("owned");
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
    const toggle = (label: string, sub: string, on: boolean, owned: boolean, set: (v: boolean) => void) => {
      const r = row(`<div><label></label><small></small></div><button class="toggle"></button>`);
      r.querySelector("label")!.textContent = label;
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
    tt.textContent = e.targetTemp.toFixed(1) + "°C";
    ttr.addEventListener("input", () => {
      e.targetTemp = +ttr.value;
      tt.textContent = e.targetTemp.toFixed(1) + "°C";
    });
    toggle("🔥 Heater", "Warms the water", e.heaterOn, has("heater"), (v) => (e.heaterOn = v));
    toggle("❄️ Chiller", "Cools the water", e.chillerOn, has("chiller"), (v) => (e.chillerOn = v));
    toggle("🫧 Air bubbler", "Adds lots of oxygen", e.bubblerOn, has("bubbler"), (v) => (e.bubblerOn = v));
    row(`<div><label>🌀 Filter level ${info.filter}</label><small>Slows dirt buildup. Upgrade in the Shop.</small></div>`);
    row(`<div><label>🐟 Population ${info.bioload.toFixed(1)} / ${info.capacity.toFixed(1)}</label><small>More plants & a better filter make room for more fish.</small></div>`);

    const h = document.createElement("h3");
    h.textContent = "Your fish (tap to swim as them!)";
    h.style.margin = "14px 0 4px";
    body.appendChild(h);
    for (const f of this.host.fishList()) {
      const r = document.createElement("div");
      r.className = "fishrow";
      r.innerHTML = `<img alt=""><div class="grow"><b></b> <small></small>
        <div class="mini"><span>🍤</span><div class="bar"><i style="width:${f.hunger}%"></i></div><span>💖</span><div class="bar"><i style="width:${f.happiness}%"></i></div></div></div>
        <button class="btn primary">Swim</button><button class="btn danger" title="Give to a friend">👋</button>`;
      (r.querySelector("img") as HTMLImageElement).src = fishThumb(this.host.renderer, f.species, f.variant, false, f.seed);
      r.querySelector("b")!.textContent = f.name;
      r.querySelector("small")!.textContent =
        (f.species === "betta" ? variantName("betta", f.variant) + " " : "") + SPECIES[f.species].name + (f.sick ? " · 🤒 sick" : "");
      r.querySelector("small")!.after(sciLabel(SPECIES[f.species].scientific));
      const [swim, give] = r.querySelectorAll("button");
      swim.addEventListener("click", () => {
        this.close();
        this.host.swimAs(f.id);
      });
      give.addEventListener("click", () => {
        if (confirm(`Give ${f.name} to a friend's tank? (frees up space)`)) {
          this.host.rehome(f.id);
          this.renderTank();
        }
      });
      body.appendChild(r);
    }
    const reset = document.createElement("button");
    reset.className = "btn danger";
    reset.style.marginTop = "18px";
    reset.textContent = "Start over (reset save)";
    reset.addEventListener("click", () => {
      if (confirm("Reset everything and start a brand new tank?")) this.host.resetGame();
    });
    body.appendChild(reset);
  }
}

/** italic scientific-name label */
function sciLabel(name: string) {
  const e = document.createElement("i");
  e.className = "sci";
  e.textContent = name;
  return e;
}

/** swatch fill: one color, or several split into diagonal bands (for color combinations) */
function swatchCss(colors: number[]) {
  const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
  if (colors.length === 1) return hex(colors[0]);
  const step = 100 / colors.length;
  return `linear-gradient(135deg, ${colors.map((c, i) => `${hex(c)} ${i * step}% ${(i + 1) * step}%`).join(", ")})`;
}
