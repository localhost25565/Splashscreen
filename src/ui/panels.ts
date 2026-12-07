// Supplies sheet (plants, decor, gear, food) + Tank Controls sheet.
// Fish are bought by browsing the pet store tanks (store/petStore.ts).
import type * as THREE from "three";
import {
  CATALOG,
  MAX_ITEMS,
  SPECIES,
  catalogById,
  variantName,
  type CatalogItem,
  type SpeciesId,
} from "../config";
import type { GameState } from "../save";
import { $, fmtMoney } from "./hud";
import { BACKGROUNDS, SUBSTRATES } from "../scene/look";
import { fishThumb, itemThumb } from "./thumbs";

export interface PanelHost {
  state: GameState;
  renderer: THREE.WebGLRenderer;
  buyItem(id: string): string | null;
  fishList(): { id: number; name: string; species: SpeciesId; variant: string; seed: number; hunger: number; happiness: number; sick: boolean }[];
  swimAs(id: number): void;
  rehome(id: number): void;
  envInfo(): { capacity: number; bioload: number; filter: number; plants: number };
  resetGame(): void;
  setLook(kind: "background" | "substrate", id: string): void;
  onChange(): void;
}

type Tab = "plant" | "decor" | "gear" | "food";
const TABS: [Tab, string][] = [
  ["plant", "🌿 Plants"],
  ["decor", "🏰 Decor"],
  ["gear", "🔧 Gear"],
  ["food", "🍤 Food"],
];

export class Panels {
  private tab: Tab = "plant";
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

  /** the Supplies sheet (plants, decor, gear, food); fish are bought in the pet store */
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
    {
      for (const c of CATALOG.filter((x) => x.kind === this.tab)) {
        grid.appendChild(this.itemCard(c));
      }
    }
    const body = $("shopGrid");
    body.replaceChildren(grid);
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

    const picker = (title: string, kind: "background" | "substrate", cur: string, opts: { id: string; name: string; css: string }[]) => {
      const r = row(`<div style="flex:1"><label></label><div class="swatches"></div></div>`);
      body.prepend(r); // looks first, so they are easy to find
      r.querySelector("label")!.textContent = title;
      const box = r.querySelector(".swatches")!;
      for (const o of opts) {
        const b = document.createElement("button");
        b.className = "swatch" + (o.id === cur ? " active" : "");
        b.innerHTML = `<i></i><span></span>`;
        b.querySelector("i")!.setAttribute("style", `background:${o.css}`);
        b.querySelector("span")!.textContent = o.name;
        b.addEventListener("click", () => {
          this.host.setLook(kind, o.id);
          box.querySelectorAll(".swatch").forEach((x) => x.classList.remove("active"));
          b.classList.add("active");
        });
        box.appendChild(b);
      }
    };
    const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
    picker("🏖️ Substrate", "substrate", s.look.substrate, SUBSTRATES.map((u) => ({
      id: u.id,
      name: u.name,
      css: u.speck ? `linear-gradient(135deg,${hex(u.speck[0])} 0 25%,${hex(u.a)} 25% 50%,${hex(u.speck[1 % u.speck.length])} 50% 75%,${hex(u.b)} 75%)` : `linear-gradient(${hex(u.a)},${hex(u.b)})`,
    })));

    picker("🖼️ Background", "background", s.look.background, BACKGROUNDS.map((b) => ({ id: b.id, name: b.name, css: `linear-gradient(${b.swatch[0]},${b.swatch[1]})` })));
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
