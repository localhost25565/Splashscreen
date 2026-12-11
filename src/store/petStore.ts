// The pet store: real fish tanks on wooden shelves, browsed like in a shop. One shelf per section:
// fish on top, invertebrates (shrimp & snails) in the middle, rare and unique pets at the bottom. A shelf holds at most 8 tanks,
// shuffled every rotation; a section with more species shows them in turns (see shelfLineup in stock.ts).
// Swipe (or use the arrow keys) to move between tanks and shelves, tap a fish to look closer,
// then Buy it or go Back. Stock is limited, random, and sometimes sold out (see stock.ts).
import { BoxGeometry, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, Scene, Vector2, Vector3, WebGLRenderer } from "three";
import { bubbleWipe } from "../ui/bubbleWipe";
import { SPECIES, SPECIES_IDS, STORE, STORE_SECTIONS, MAX_FISH, lookFacts, petTitle, sectionOf, stockPrice, type SpeciesId } from "../config";
import { buildFish, releaseFish, type FishModel } from "../models/fish";
import { decorGeometry, plantGeometry } from "../models/items";
import { decorMat, plantMat } from "../scene/materials";
import type { GameState, StockFish } from "../save";
import { $, fmtMoney } from "../ui/hud";
import { sound } from "../audio";
import { lineupEpoch, refreshStock, shelfLineup, takeFromStock, type Shelf } from "./stock";

/** store tank interior (world units) */
const W = 4.4, H = 2.7, D = 2.0;
const GRAVEL = 0.22;
/** distance between neighbouring tanks on a shelf */
const SPACING = 5.6;
/** vertical distance between shelves */
const ROW_H = H + 1.7;
/** how many shelves there are (one per section that has any species); which species stand on them rotates, see stock.ts */
const ROWS = STORE_SECTIONS.filter((sec) => SPECIES_IDS.some((id) => sectionOf(id) === sec.id)).length;
/** tanks on the longest shelf */
const MAX_COLS = STORE.maxPerShelf;
const slotX = (col: number) => col * SPACING;
const slotY = (row: number) => -row * ROW_H;
/** store fish are shown a little smaller than at home so they fit the shop tanks */
const FISH_SCALE = 0.8;

export interface StoreHost {
  state: GameState;
  /** add a fish to the player's tank; returns an error message or null */
  buyFish(species: SpeciesId, variant: string, seed: number, price: number): string | null;
  /** fish currently in the player's tank */
  fishCount(): number;
  openSupplies(): void;
  onClose(): void;
  save(): void;
}

const _v = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _o = new Vector3();
const SIDE_Q = new Quaternion().setFromAxisAngle(_up, Math.PI / 2); // profile view, nose → +x

class StoreFish {
  readonly model: FishModel;
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  readonly target = new Vector3();
  timer = 0;
  phase = Math.random() * 10;
  speed: number;
  /** keep-out margins from the glass, gravel and surface */
  mx: number; mz: number; lo: number; hi: number;
  /** shrimp & snails crawl on the gravel */
  readonly crawler: boolean;
  /** how much bigger / smaller than at home this pet is shown */
  readonly k: number;

  constructor(readonly species: SpeciesId, readonly stock: StockFish, parent: Object3D) {
    this.model = buildFish(species, stock.variant, stock.seed);
    const sp = SPECIES[species];
    this.crawler = sp.kind !== "fish";
    // shrimp & snails are sized like the fish (a touch bigger in the shop so you can see them)
    this.k = this.crawler ? FISH_SCALE * 1.25 : FISH_SCALE;
    this.model.root.scale.multiplyScalar(this.k);
    const k = this.k;
    this.mx = Math.min(W / 2 - 0.3, this.model.radius * k + 0.05);
    this.mz = Math.min(D / 2 - 0.15, this.model.radius * k * 0.75);
    this.lo = this.crawler ? GRAVEL : GRAVEL + this.model.down * k + 0.08;
    this.hi = this.crawler ? GRAVEL : Math.max(this.lo + 0.2, H - this.model.up * k - 0.12);
    this.speed = this.crawler ? 0.12 + SPECIES[species].crawl!.speed * 1.6 : SPECIES[species].speed * 0.55;
    this.pos.set(MathUtils.randFloatSpread(W - 2 * this.mx), MathUtils.randFloat(this.lo, this.hi), MathUtils.randFloatSpread(D - 2 * this.mz));
    this.target.copy(this.pos);
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = Math.random() * Math.PI * 2;
    parent.add(this.model.root);
  }

  private wander(back: boolean) {
    const zr = D / 2 - this.mz;
    // mostly level swimming: small depth changes, like real fish cruising a tank
    const y = MathUtils.clamp(this.pos.y + MathUtils.randFloatSpread(0.9), this.lo, this.hi);
    this.target.set(MathUtils.randFloatSpread(W - 2 * this.mx), y, back ? MathUtils.randFloat(-zr, -zr * 0.2) : MathUtils.randFloat(-zr, zr));
    this.timer = 2 + Math.random() * 4;
  }

  /** shrimp & snails: walk about on the gravel, come to the front glass and turn side-on when picked */
  private crawl(dt: number, selected: boolean, back: boolean) {
    const zr = D / 2 - this.mz;
    if (selected) this.target.set(0, this.lo, zr);
    else if ((this.timer -= dt) <= 0 || this.pos.distanceToSquared(this.target) < 0.02 || (back && this.target.z > 0)) {
      this.target.set(MathUtils.randFloatSpread(W - 2 * this.mx), this.lo, back ? MathUtils.randFloat(-zr, -zr * 0.2) : MathUtils.randFloat(-zr, zr));
      this.timer = 2 + Math.random() * 4;
    }
    _v.subVectors(this.target, this.pos);
    _v.y = 0;
    const dist = _v.length();
    _v.setLength(dist < 0.03 ? 0 : Math.min(this.speed * (selected ? 1.8 : 1), dist * 1.5));
    this.vel.lerp(_v, Math.min(1, dt * 3));
    this.pos.addScaledVector(this.vel, dt);
    this.pos.x = MathUtils.clamp(this.pos.x, -W / 2 + this.mx, W / 2 - this.mx);
    this.pos.z = MathUtils.clamp(this.pos.z, -D / 2 + this.mz, D / 2 - this.mz);
    this.pos.y = this.lo;
    const r = this.model.root;
    r.position.copy(this.pos);
    const sp = this.vel.length();
    if (selected && dist < 0.25) r.quaternion.slerp(SIDE_Q, Math.min(1, dt * 3));
    else if (sp > 0.01) {
      _q.setFromAxisAngle(_up, Math.atan2(this.vel.x, this.vel.z));
      r.quaternion.slerp(_q, Math.min(1, dt * 4));
    }
    this.model.animate?.(dt, Math.min(1, sp / Math.max(0.05, this.speed)), 0);
  }

  /** `back`: another fish is being looked at, so keep out of its way */
  update(dt: number, selected: boolean, back: boolean) {
    if (this.crawler) return this.crawl(dt, selected, back);
    if (selected) {
      // swim up to the front glass, in the middle, and turn side-on for a good look
      this.target.set(0, MathUtils.clamp(H * 0.55, this.lo, this.hi), D / 2 - this.mz);
    } else if ((this.timer -= dt) <= 0 || this.pos.distanceToSquared(this.target) < 0.05 || (back && this.target.z > 0)) this.wander(back);
    _v.subVectors(this.target, this.pos);
    const dist = _v.length();
    const want = selected ? Math.min(this.speed * 1.6, dist * 1.5) : this.speed * (0.6 + 0.4 * Math.min(1, dist));
    _v.setLength(want || 0);
    this.vel.lerp(_v, Math.min(1, dt * (selected ? 3 : 1.5)));
    this.pos.addScaledVector(this.vel, dt);
    this.pos.x = MathUtils.clamp(this.pos.x, -W / 2 + this.mx, W / 2 - this.mx);
    this.pos.y = MathUtils.clamp(this.pos.y, this.lo, this.hi);
    this.pos.z = MathUtils.clamp(this.pos.z, -D / 2 + this.mz, D / 2 - this.mz);
    const r = this.model.root;
    r.position.copy(this.pos);
    const sp = this.vel.length();
    if (selected && dist < 0.25) {
      r.quaternion.slerp(SIDE_Q, Math.min(1, dt * 3));
    } else if (sp > 0.02) {
      _v.copy(this.vel);
      _v.y = MathUtils.clamp(_v.y, -sp * 0.25, sp * 0.25);
      _m.lookAt(_v, _o, _up);
      _q.setFromRotationMatrix(_m);
      r.quaternion.slerp(_q, Math.min(1, dt * 4));
    }
    const u = this.model.uniforms;
    this.phase += dt * ((SPECIES[this.species].finBeat ?? 4.5) + sp * 6);
    u.uPhase.value = this.phase;
    u.uAmp.value += (0.06 + Math.min(sp, 2) * 0.06 - u.uAmp.value) * Math.min(1, dt * 4);
    u.uPec.value = 1 - Math.min(1, sp * 0.5);
  }

  dispose() {
    this.model.root.removeFromParent();
    releaseFish(this.model);
  }
}

interface StoreTank {
  species: SpeciesId;
  group: Group;
  fish: StoreFish[];
  /** the OUT OF STOCK tag on the front glass (shown while the tank is empty) */
  soldOut: Mesh;
}

/** the big OUT OF STOCK tag stuck across an empty tank's glass (one shared texture) */
let soldOutTex: CanvasTexture | null = null;
function soldOutTag() {
  if (!soldOutTex) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 256;
    const g = c.getContext("2d")!;
    g.beginPath();
    g.roundRect(8, 8, 1008, 240, 48);
    g.fillStyle = "#fff4d6";
    g.fill();
    g.lineWidth = 16;
    g.strokeStyle = "#e0a23a";
    g.stroke();
    g.fillStyle = "#c2253c";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 116px ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif`;
    g.fillText("OUT OF STOCK", 512, 134);
    soldOutTex = new CanvasTexture(c);
    soldOutTex.colorSpace = SRGBColorSpace;
    soldOutTex.anisotropy = 4;
  }
  const m = new Mesh(new PlaneGeometry(3.2, 0.8), new MeshBasicMaterial({ map: soldOutTex, transparent: true, depthWrite: false }));
  m.renderOrder = 6;
  return m;
}

/** a shelf-edge tag with the pet's name, stuck on the plank's front lip under its tank (drawn on a canvas, no image files) */
function shelfTag(name: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 112;
  const g = c.getContext("2d")!;
  g.fillStyle = "#17323a";
  g.beginPath();
  g.roundRect(4, 4, 1016, 104, 28);
  g.fill();
  g.fillStyle = "#fff4d6";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const font = (px: number) => `800 ${px}px ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif`;
  let px = 64;
  g.font = font(px);
  while (g.measureText(name).width > 940 && px > 30) g.font = font((px -= 2)); // long names shrink to fit
  g.fillText(name, 512, 58);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return new Mesh(new PlaneGeometry(2.6, 2.6 * (112 / 1024)), new MeshBasicMaterial({ map: tex }));
}

/** free a store tank's (or tag's) own geometry, materials and textures; the shared plant / rock materials are kept */
function span(className: string, text: string) {
  const s = document.createElement("span");
  s.className = className;
  s.textContent = text;
  return s;
}

function disposeTank(o: Object3D) {
  o.traverse((x) => {
    const m = x as Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (mat === plantMat || mat === decorMat) continue;
      (mat as MeshBasicMaterial).map?.dispose();
      mat.dispose();
    }
  });
}

export class PetStore {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(32, 1, 0.1, 100);
  isOpen = false;
  private tanks: StoreTank[] = [];
  /** the shelves as they stand this rotation, and where each shown species' tank is */
  private shelves: Shelf[] = [];
  private slots = {} as Partial<Record<SpeciesId, { row: number; col: number }>>;
  /** which rotation the tanks were built for (-1: not yet) */
  private epoch = -1;
  /** the name tags along the shelf lips (rebuilt with the lineup) */
  private tags = new Group();
  private index = 0;
  private camX = 0;
  private camY = 0;
  private drag = 0;
  private dragY = 0;
  private selected: StoreFish | null = null;
  private uiTimer = 0;
  /** what the info card currently shows: it's only rebuilt when this changes */
  private cardKey = "";
  private dist = 10;
  private lookY = 1.2;
  /** zoom: 0 = look at one tank, 1 = a 2×2 block of four. `zoomK` eases toward it. */
  private zoomTarget: 0 | 1 = 0;
  private zoomK = 0;
  private distAll = 16;
  private lookAll = 0;
  private curDist = 10;
  private el = $("store");
  private card = $("storeCard");
  private marker = $("storeMarker");

  constructor(private host: StoreHost, private renderer: WebGLRenderer) {
    this.buildRoom();
    this.bindInput();
  }

  // ------------------------------------------------------------ scene
  private buildRoom() {
    const s = this.scene;
    s.background = new Color(0x2c4f58);
    s.add(new HemisphereLight(0xfff6e8, 0x4a6a70, 1.9));
    const sun = new DirectionalLight(0xffffff, 1.1);
    sun.position.set(2, 6, 6);
    s.add(sun);
    const rows = ROWS;
    s.add(this.tags);
    const len = (MAX_COLS - 1) * SPACING + W + 6;
    const cx = (MAX_COLS - 1) * SPACING * 0.5;
    const bottom = -(rows - 1) * ROW_H;
    // shop wall behind every shelf, with a soft stripe above each tank row
    const wallH = (rows - 1) * ROW_H + 40;
    const wall = new Mesh(new PlaneGeometry(len + 30, wallH), new MeshStandardMaterial({ color: 0x3b6670, roughness: 1 }));
    wall.position.set(cx, bottom + wallH / 2 - 8, -D / 2 - 0.6);
    s.add(wall);
    const plankMat = new MeshStandardMaterial({ color: 0x9a6a3e, roughness: 0.8 });
    const edgeMat = new MeshStandardMaterial({ color: 0x7c5230, roughness: 0.9 });
    const stripeMat = new MeshStandardMaterial({ color: 0x47767f, roughness: 1 });
    for (let r = 0; r < rows; r++) {
      const y = -r * ROW_H;
      const stripe = new Mesh(new PlaneGeometry(len + 30, 0.5), stripeMat);
      stripe.position.set(cx, y + H + 1.0, -D / 2 - 0.59);
      s.add(stripe);
      // the plank the tanks stand on, with a darker front lip, and brackets under it
      const plank = new Mesh(new BoxGeometry(len + 30, 0.35, D + 1.2), plankMat);
      plank.position.set(cx, y - 0.28, 0.1);
      s.add(plank);
      const lip = new Mesh(new BoxGeometry(len + 30, 0.3, 0.12), edgeMat);
      lip.position.set(cx, y - 0.5, D / 2 + 0.7);
      s.add(lip);
    }
    // the cabinet under the bottom shelf
    const cabinet = new Mesh(new BoxGeometry(len + 30, 3, D + 1.0), edgeMat);
    cabinet.position.set(cx, bottom - 2.0, 0.05);
    s.add(cabinet);
  }

  private buildTank(species: SpeciesId): StoreTank {
    const g = new Group();
    const { row, col } = this.slots[species]!;
    g.position.set(slotX(col), slotY(row), 0);
    const i = col; // alternates the water tint and plant along the shelf
    // water: a tinted back panel + light volume
    const water = new Mesh(
      new PlaneGeometry(W, H),
      new MeshBasicMaterial({ color: new Color(0x8fd3e3).offsetHSL((i % 2) * 0.02, 0, 0) }),
    );
    water.position.set(0, H / 2, -D / 2);
    g.add(water);
    const sideMat = new MeshBasicMaterial({ color: 0x6fbfd2 });
    for (const sx of [-1, 1]) {
      const side = new Mesh(new PlaneGeometry(D, H), sideMat);
      side.rotation.y = -sx * Math.PI / 2;
      side.position.set(sx * W / 2, H / 2, 0);
      g.add(side);
    }
    const gravel = new Mesh(new BoxGeometry(W, GRAVEL, D), new MeshStandardMaterial({ color: 0xd8c294, roughness: 1 }));
    gravel.position.y = GRAVEL / 2;
    g.add(gravel);
    // a plant and a few pebbles, from the same models as the home tank
    const plant = new Mesh(plantGeometry(i % 2 ? "fern" : "grass"), plantMat);
    plant.scale.setScalar(0.55);
    plant.position.set(i % 2 ? W / 2 - 0.5 : -W / 2 + 0.5, GRAVEL, -D / 2 + 0.4);
    g.add(plant);
    const rocks = new Mesh(decorGeometry("rocks"), decorMat);
    rocks.scale.setScalar(0.5);
    rocks.position.set(i % 2 ? -W / 2 + 0.6 : W / 2 - 0.6, GRAVEL, -D / 2 + 0.45);
    g.add(rocks);
    // frame: dark rims top & bottom, a lit hood
    const rimMat = new MeshStandardMaterial({ color: 0x1f2a2e, roughness: 0.6 });
    for (const y of [0.02, H + 0.04]) {
      const rim = new Mesh(new BoxGeometry(W + 0.16, 0.1, D + 0.16), rimMat);
      rim.position.y = y;
      g.add(rim);
    }
    const hood = new Mesh(new BoxGeometry(W + 0.2, 0.22, D + 0.2), rimMat);
    hood.position.y = H + 0.2;
    g.add(hood);
    const lamp = new Mesh(new PlaneGeometry(W - 0.4, 0.06), new MeshBasicMaterial({ color: 0xfff7d6 }));
    lamp.position.set(0, H + 0.2, D / 2 + 0.105);
    g.add(lamp);
    // front glass: faint sheen
    const glass = new Mesh(
      new PlaneGeometry(W, H),
      new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, depthWrite: false }),
    );
    glass.position.set(0, H / 2, D / 2);
    glass.renderOrder = 5;
    g.add(glass);
    // a big OUT OF STOCK tag stuck slightly crooked across the glass, shown while the tank is empty
    const soldOut = soldOutTag();
    soldOut.position.set(0, H * 0.55, D / 2 + 0.03);
    soldOut.rotation.z = 0.07;
    soldOut.visible = false;
    g.add(soldOut);
    this.scene.add(g);
    return { species, group: g, fish: [], soldOut };
  }

  /**
   * Match the 3D tanks to the saved stock: sold / replaced fish leave right away, new ones
   * are built a few at a time (patterned bettas take a moment to paint), nearest tank first.
   * `now`: build everything missing in the current tank immediately.
   */
  private sync(now = false) {
    for (const tank of this.tanks) {
      const t = this.stockOf(tank.species);
      tank.fish = tank.fish.filter((f) => {
        if (t?.fish.includes(f.stock)) return true;
        if (this.selected === f) this.select(null);
        f.dispose();
        return false;
      });
    }
    if (now) while (this.buildNext(true));
  }

  /** the saved stock of a species' store tank */
  private stockOf(species: SpeciesId) {
    return this.host.state.store?.find((t) => t.species === species);
  }

  /**
   * Stand the tanks for this rotation's lineup: when the rotation has moved on, the old tanks are cleared away and the
   * shelves restocked with the species now on show (in their new shuffled order). Returns true if the lineup changed.
   */
  private applyLineup(now = Date.now()) {
    const epoch = lineupEpoch(now);
    if (epoch === this.epoch) return false;
    this.epoch = epoch;
    const was = this.tanks[this.index]?.species;
    this.select(null);
    for (const tank of this.tanks) {
      for (const f of tank.fish) f.dispose();
      this.scene.remove(tank.group);
      disposeTank(tank.group);
    }
    for (const tag of [...this.tags.children]) {
      this.tags.remove(tag);
      disposeTank(tag);
    }
    this.shelves = shelfLineup(now);
    this.slots = {};
    this.tanks = [];
    this.shelves.forEach((shelf, row) =>
      shelf.species.forEach((id, col) => {
        this.slots[id] = { row, col };
        this.tanks.push(this.buildTank(id));
        const tag = shelfTag(SPECIES[id].name);
        tag.position.set(slotX(col), slotY(row) - 0.5, D / 2 + 0.77);
        this.tags.add(tag);
      }),
    );
    // stay on the species you were looking at if it's still out, else start at the first tank
    this.index = Math.max(0, this.tanks.findIndex((t) => t.species === was));
    return true;
  }

  /** build one missing fish in the current tank (or, unless `here`, a neighbouring one) */
  private buildNext(here = false) {
    const { row, col } = this.slot();
    const near = [this.indexAt(row, col + 1), this.indexAt(row, col - 1), this.indexAt(row + 1, col), this.indexAt(row - 1, col)];
    const list = here ? [this.index] : [this.index, ...this.tanks.map((_, i) => i).filter((i) => i !== this.index && this.tanks[i].group.visible), ...near];
    for (const i of list) {
      const tank = this.tanks[i], t = tank && this.stockOf(tank.species);
      if (!t || !tank) continue;
      const s = t.fish.find((x) => !tank.fish.some((f) => f.stock === x));
      if (s) {
        tank.fish.push(new StoreFish(t.species, s, tank.group));
        return true;
      }
    }
    return false;
  }

  // ------------------------------------------------------------ open / close
  /** a bubble wipe is running: ignore doors until it is done */
  private wiping = false;

  open() {
    if (this.isOpen || this.wiping) return;
    this.wiping = true;
    void bubbleWipe(() => this.openNow()).finally(() => (this.wiping = false));
  }

  private openNow() {
    this.isOpen = true;
    this.zoomTarget = 1; // setZoom(0) below resets everything the zoom touches
    this.setZoom(0);
    this.zoomK = 0;
    if (refreshStock(this.host.state)) this.host.save();
    this.applyLineup();
    this.sync(true);
    const { row, col } = this.slot();
    this.camX = slotX(col);
    this.camY = slotY(row);
    this.el.classList.remove("hidden");
    $("app").classList.add("in-store");
    this.select(null);
    this.resize();
    this.renderUi();
  }

  close() {
    if (!this.isOpen || this.wiping) return;
    this.wiping = true;
    void bubbleWipe(() => this.closeNow()).finally(() => (this.wiping = false));
  }

  /** leave at once, with no bubbles of its own (when something else is already covering the screen) */
  closeNow() {
    this.isOpen = false;
    this.select(null);
    this.el.classList.add("hidden");
    $("app").classList.remove("in-store");
    // the store fish stay built, so coming back is instant (sync() catches up on sales & deliveries)
    this.host.onClose();
  }

  /** jump straight to tank `i` */
  goTo(i: number) {
    if (i < 0) return;
    const next = MathUtils.clamp(i, 0, this.tanks.length - 1);
    if (next !== this.index) {
      this.index = next;
      this.select(null);
      this.renderUi();
    }
  }

  // ------------------------------------------------------------ shelf layout
  /** shelf row and place along it of tank `i` */
  private slot(i = this.index) {
    const t = this.tanks[i];
    return (t && this.slots[t.species]) || { row: 0, col: 0 };
  }

  /** the tank at a shelf row and place, or -1 when there is none */
  private indexAt(row: number, col: number) {
    const id = this.shelves[row]?.species[col];
    return id ? this.tanks.findIndex((t) => t.species === id) : -1;
  }

  /** move along the shelves: dc tanks across, dr shelves down (stays put if there's no tank there) */
  move(dc: number, dr: number) {
    const { row, col } = this.slot();
    if (this.zoomTarget === 1) {
      // zoomed out: jump a whole block of four at a time
      const { c0, r0 } = this.block();
      if (dr) {
        const r = dr > 0 ? r0 + 2 : r0 - 1;
        if (r < 0 || r >= this.shelves.length) return;
        this.goTo(this.indexAt(r, Math.min(col, this.shelves[r].species.length - 1)));
        return;
      }
      const c = dc > 0 ? c0 + 2 : c0 - 1;
      if (c < 0) return;
      // stay on this shelf if it reaches that far, else the other shelf of the block
      for (const r of [row, r0, r0 + 1]) {
        const i = this.indexAt(r, c);
        if (i >= 0) return this.goTo(i);
      }
      return;
    }
    if (dr) {
      const r = row + dr;
      if (r < 0 || r >= this.shelves.length) return;
      this.goTo(this.indexAt(r, Math.min(col, this.shelves[r].species.length - 1)));
      return;
    }
    const i = this.indexAt(row, col + dc);
    if (i >= 0) this.goTo(i);
  }

  // ------------------------------------------------------------ zoom: one tank, or four
  /** the 2×2 block of tanks that holds the current one (the last block shifts up so it always has two rows) */
  private block() {
    const { row, col } = this.slot();
    const c0 = Math.floor(col / 2) * 2;
    const r0 = Math.max(0, Math.min(Math.floor(row / 2) * 2, this.shelves.length - 2));
    return { c0, r0 };
  }

  setZoom(z: 0 | 1) {
    if (z === this.zoomTarget) return;
    this.zoomTarget = z;
    this.select(null);
    this.el.classList.toggle("overview", z === 1);
    this.cardKey = "";
    this.renderUi();
  }

  // ------------------------------------------------------------ camera
  resize() {
    const size = this.renderer.getSize(new Vector2());
    const aspect = size.x / Math.max(1, size.y);
    this.camera.aspect = aspect;
    const t = Math.tan(MathUtils.degToRad(this.camera.fov / 2));
    // portrait: the tank fills the width; landscape: neighbours peek in at the sides
    const wantW = aspect < 1 ? W + 0.5 : W + 2.6;
    const wantH = H + (aspect < 1 ? 3.6 : 2.4); // room for the header and the info card
    this.dist = Math.max(wantH / (2 * t), wantW / (2 * t * aspect));
    this.lookY = H / 2 - (aspect < 1 ? 0.9 : 0.45);
    // four tanks (2 across, 2 down) with a little room round them
    const allW = SPACING + W + (aspect < 1 ? 0.6 : 1.8);
    const allH = ROW_H + H + (aspect < 1 ? 3.4 : 2.2);
    this.distAll = Math.max(allH / (2 * t), allW / (2 * t * aspect));
    this.lookAll = H / 2 - (aspect < 1 ? 0.8 : 0.3);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number) {
    const k = Math.min(1, dt * (this.drag || this.dragY ? 20 : 7));
    this.zoomK += (this.zoomTarget - this.zoomK) * Math.min(1, dt * 6);
    if (Math.abs(this.zoomTarget - this.zoomK) < 0.002) this.zoomK = this.zoomTarget;
    const z = this.zoomK;
    const { c0, r0 } = this.block();
    // where the camera wants to look: the tank, or the middle of its block of four
    const { row, col } = this.slot();
    const tx = MathUtils.lerp(slotX(col), (c0 + 0.5) * SPACING, z);
    const ty = MathUtils.lerp(slotY(row), slotY(r0 + 0.5), z);
    this.camX += (tx + this.drag - this.camX) * k;
    this.camY += (ty + this.dragY - this.camY) * k;
    const zoom = this.selected ? 0.82 : 1;
    const look = MathUtils.lerp(this.lookY, this.lookAll, z);
    this.curDist = MathUtils.lerp(this.dist * zoom, this.distAll, z);
    this.camera.position.set(this.camX, this.camY + look + 0.35, this.curDist + D / 2);
    this.camera.lookAt(this.camX, this.camY + look, 0);
    // tanks off screen are skipped (fish meshes are never frustum-culled). Judged from where the camera actually is, so
    // nothing pops in or out while it glides between tanks or blocks
    const halfH = this.curDist * Math.tan(MathUtils.degToRad(this.camera.fov / 2)) * 1.1;
    const halfW = halfH * this.camera.aspect;
    const lookY = this.camY + look;
    this.tanks.forEach((t) => {
      t.group.visible = Math.abs(t.group.position.x - this.camX) < halfW + W / 2 + 0.4 && Math.abs(t.group.position.y + H / 2 - lookY) < halfH + H / 2 + 0.4;
    });
    this.buildNext();
    this.tanks.forEach((t) => {
      if (!t.group.visible) return;
      for (const f of t.fish) f.update(dt, f === this.selected, !!this.selected && f !== this.selected);
    });
    this.placeMarker();
    // deliveries can arrive while you browse (but not out from under a fish you're looking at)
    if ((this.uiTimer -= dt) <= 0) {
      this.uiTimer = 1;
      if (refreshStock(this.host.state, Date.now(), this.selected?.species)) {
        sound.delivery();
        this.sync();
        this.host.save();
      }
      this.renderUi();
    }
    this.updateSoldOut();
  }

  /** show the OUT OF STOCK tag on empty tanks */
  private updateSoldOut() {
    for (const t of this.tanks) {
      const st = this.stockOf(t.species);
      t.soldOut.visible = !!st && !st.fish.length;
    }
  }

  private placeMarker() {
    const f = this.selected;
    if (!f) return;
    _v.copy(f.pos).add(f.model.root.parent!.position);
    const dist = this.camera.position.distanceTo(_v);
    _v.project(this.camera);
    const size = this.renderer.getSize(new Vector2());
    // soft glow sized to the fish: world radius → pixels at the fish's depth
    const pxPerUnit = size.y / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2)) * dist);
    const d = Math.max(48, f.model.radius * f.k * 2.4 * pxPerUnit);
    this.marker.style.setProperty("--d", `${d}px`);
    this.marker.style.transform = `translate(${(_v.x * 0.5 + 0.5) * size.x}px, ${(-_v.y * 0.5 + 0.5) * size.y}px)`;
  }

  // ------------------------------------------------------------ input: swipe between tanks, tap a fish
  private bindInput() {
    const touch = $("storeTouch");
    let id = -1, x0 = 0, y0 = 0, t0 = 0, dragging = false;
    const worldPerPx = () => {
      const size = this.renderer.getSize(new Vector2());
      const t = Math.tan(MathUtils.degToRad(this.camera.fov / 2));
      return (2 * t * this.curDist) / size.y;
    };
    let axis: "" | "x" | "y" = "";
    const sheetOpen = () => !$("shop").classList.contains("hidden");
    // a tap anywhere in the store outside the Supplies sheet closes it (like the home screen)
    this.el.addEventListener("pointerdown", (e) => {
      if (!sheetOpen() || (e.target as HTMLElement).closest("#storeSupplies")) return;
      $("shop").classList.add("hidden");
      e.stopPropagation();
    }, true);
    // two fingers: pinch in to look at one tank, pinch out to see four
    const ptrs = new Map<number, { x: number; y: number }>();
    let pinch0 = 0, pinched = false;
    const spread = () => {
      const [a, b] = [...ptrs.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    touch.addEventListener("pointerdown", (e) => {
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {
        pinch0 = spread();
        pinched = true;
        dragging = false;
        this.drag = this.dragY = 0;
        return;
      }
      if (id !== -1) return;
      id = e.pointerId;
      x0 = e.clientX; y0 = e.clientY; t0 = performance.now();
      dragging = false;
      axis = "";
      touch.setPointerCapture(id);
    });
    touch.addEventListener("pointermove", (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) {
        if (pinch0 > 0) {
          const ratio = spread() / pinch0;
          if (ratio < 0.8) { this.setZoom(1); pinch0 = 0; }
          else if (ratio > 1.25) { this.setZoom(0); pinch0 = 0; }
        }
        return;
      }
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!dragging && Math.max(Math.abs(dx), Math.abs(dy)) > 12) {
        dragging = true;
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (dragging) {
        const { row, col } = this.slot();
        if (axis === "x") {
          // rubber-band where there's no tank next door
          const atEdge = (dx > 0 && col === 0) || (dx < 0 && this.indexAt(row, col + 1) < 0);
          this.drag = -dx * worldPerPx() * (atEdge ? 0.3 : 1);
          this.dragY = 0;
        } else {
          const atEdge = (dy > 0 && row === 0) || (dy < 0 && row === this.shelves.length - 1);
          this.dragY = dy * worldPerPx() * (atEdge ? 0.3 : 1);
          this.drag = 0;
        }
      }
    });
    const end = (e: PointerEvent) => {
      ptrs.delete(e.pointerId);
      if (ptrs.size === 0) pinched = false;
      if (e.pointerId !== id) return;
      id = -1;
      if (pinched) { dragging = false; this.drag = this.dragY = 0; return; } // a pinch is not a swipe or a tap
      const dx = e.clientX - x0, dy = e.clientY - y0;
      const d = axis === "x" ? dx : dy;
      const fast = Math.abs(d) / Math.max(1, performance.now() - t0) > 0.5;
      if (dragging) {
        if (Math.abs(d) > 60 || (fast && Math.abs(d) > 25)) {
          if (axis === "x") this.move(dx < 0 ? 1 : -1, 0);
          else this.move(0, dy < 0 ? 1 : -1); // swipe up: look at the shelf below
        }
        this.drag = 0;
        this.dragY = 0;
      } else if (e.type === "pointerup") {
        this.tap(e.clientX, e.clientY);
      }
      dragging = false;
    };
    touch.addEventListener("pointerup", end);
    touch.addEventListener("pointercancel", end);
    let wheelAt = 0;
    touch.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (performance.now() - wheelAt < 350 || Math.abs(e.deltaY) < 4) return;
      wheelAt = performance.now();
      this.setZoom(e.deltaY > 0 ? 1 : 0);
    }, { passive: false });
    $("storeClose").addEventListener("click", () => this.close());
    $("storeSupplies").addEventListener("click", () => this.host.openSupplies());
    window.addEventListener("keydown", (e) => {
      if (!this.isOpen) return;
      if (sheetOpen()) {
        if (e.code === "Escape") $("shop").classList.add("hidden");
        return;
      }
      if (e.key === "+" || e.key === "=") this.setZoom(0);
      if (e.key === "-" || e.key === "_") this.setZoom(1);
      if (e.code === "ArrowLeft") this.move(-1, 0);
      if (e.code === "ArrowRight") this.move(1, 0);
      if (e.code === "ArrowUp") this.move(0, -1);
      if (e.code === "ArrowDown") this.move(0, 1);
      if (e.code === "Escape") {
        if (this.selected) this.select(null);
        else this.close();
      }
    });
  }

  /** pick the fish nearest the tap (generous radius: fish are small on phones) */
  private tap(cx: number, cy: number) {
    const size = this.renderer.getSize(new Vector2());
    if (this.zoomTarget === 1) {
      // zoomed out: a tap picks the tank under it and zooms in on it
      let bi = -1, bd = Infinity;
      this.tanks.forEach((t, i) => {
        if (!t.group.visible) return;
        _v.copy(t.group.position);
        _v.y += H / 2;
        _v.project(this.camera);
        const d = ((_v.x * 0.5 + 0.5) * size.x - cx) ** 2 + ((-_v.y * 0.5 + 0.5) * size.y - cy) ** 2;
        if (d < bd) { bd = d; bi = i; }
      });
      if (bi >= 0) {
        this.index = bi;
        this.setZoom(0);
      }
      return;
    }
    const tank = this.tanks[this.index];
    let best: StoreFish | null = null, bestD = 70 * 70;
    for (const f of tank?.fish ?? []) {
      _v.copy(f.pos).add(tank.group.position);
      if (f.crawler) _v.y += f.model.up * f.k * 0.5; // their origin is on the gravel
      _v.project(this.camera);
      const sx = (_v.x * 0.5 + 0.5) * size.x, sy = (-_v.y * 0.5 + 0.5) * size.y;
      const d = (sx - cx) ** 2 + (sy - cy) ** 2;
      if (d < bestD) { bestD = d; best = f; }
    }
    this.select(best);
  }

  private select(f: StoreFish | null) {
    if (f !== this.selected) this.cardKey = "";
    this.selected = f;
    this.marker.classList.toggle("hidden", !f);
    this.renderUi();
  }

  private buy() {
    const f = this.selected;
    if (!f) return;
    const price = stockPrice(f.species, f.stock.variant);
    const err = this.host.buyFish(f.species, f.stock.variant, f.stock.seed, price);
    if (err) return;
    takeFromStock(this.host.state, f.species, f.stock.seed);
    this.select(null);
    this.sync();
    this.host.save();
  }

  // ------------------------------------------------------------ overlay UI
  private renderUi() {
    if (!this.isOpen) return;
    const s = this.host.state;
    $("storeMoney").textContent = fmtMoney(s.cents);
    const tank = this.tanks[this.index];
    // which shelf you're on, and what to do here
    const shelf = tank ? this.shelves[this.slots[tank.species]?.row ?? 0]?.name ?? "" : "";
    const storeHint = $("storeHint");
    if (this.zoomTarget === 1) storeHint.textContent = "Tap a tank to zoom in";
    else {
      // shelf name, then the hint: side by side, or on two lines on a narrow phone (where "the shelves" is dropped)
      storeHint.replaceChildren(span("hint-shelf", shelf), span("hint-swipe", "swipe to browse"), span("hint-more", " the shelves"));
    }
    const saved = s.store?.find((t) => t.species === tank?.species);
    if (!tank || !saved) return;
    const sp = SPECIES[tank.species];
    const f = this.selected;
    if (f) {
      // rebuild only when something on it changes, so a Buy tap is never lost to a re-render
      const key = `fish:${f.stock.seed}:${s.cents}:${this.host.fishCount()}`;
      if (key !== this.cardKey) {
        this.cardKey = key;
        this.renderFishCard(f);
      }
      return;
    }
    // tank label (an empty tank has an OUT OF STOCK tag on its glass)
    const left = saved.fish.length;
    const hint = left ? "Tap a fish to look closer" : "Check the other tanks, or come back soon!";
    const key = `tank:${this.index}:${saved.fish.map((x) => x.seed).join(",")}`;
    if (key === this.cardKey) {
      this.card.querySelector(".sc-hint")!.textContent = hint;
      return;
    }
    this.cardKey = key;
    const prices = saved.fish.map((x) => stockPrice(tank.species, x.variant));
    const from = prices.length ? Math.min(...prices) : sp.price;
    const varied = prices.some((p) => p !== from);
    this.card.className = "store-card";
    this.card.innerHTML = `
      <div class="sc-head"><div><h3></h3><i class="sci"></i></div><span class="sc-price"></span></div>
      <p class="sc-blurb"></p>
      <div class="sc-meta"><span class="sc-stock"></span><span class="sc-temp"></span></div>
      <div class="sc-hint"></div>`;
    this.card.querySelector("h3")!.textContent = sp.name;
    this.card.querySelector(".sci")!.textContent = sp.scientific;
    this.card.querySelector(".sc-price")!.textContent = (varied ? "from $" : "$") + fmtMoney(from);
    this.card.querySelector(".sc-blurb")!.textContent = sp.blurb;
    const stock = this.card.querySelector<HTMLElement>(".sc-stock")!;
    stock.textContent = left ? `${left} in stock` : "Out of stock";
    stock.classList.toggle("none", !left);
    this.card.querySelector(".sc-temp")!.textContent = `Likes ${sp.tempMin}–${sp.tempMax}°C · size ${sp.bioload}`;
    this.card.querySelector(".sc-hint")!.textContent = hint;
  }

  private renderFishCard(f: StoreFish) {
    const s = this.host.state;
    const sp = SPECIES[f.species];
    const price = stockPrice(f.species, f.stock.variant);
    const full = this.host.fishCount() >= MAX_FISH;
    const short = s.cents < price;
    const title = petTitle(f.species, f.stock.variant);
    // a few facts about this individual
    const facts: string[] = [...lookFacts(f.species, f.stock.variant)];
    facts.push(`Likes ${sp.tempMin}–${sp.tempMax}°C`);
    facts.push(`Needs: ${sp.needs}`);
    this.card.className = "store-card picked";
    this.card.innerHTML = `
      <div class="sc-head"><div><h3></h3><i class="sci"></i></div><span class="sc-price"></span></div>
      <ul class="sc-facts"></ul>
      <div class="sc-actions"><button class="btn sc-back">← Back</button><button class="buy sc-buy"></button></div>`;
    this.card.querySelector("h3")!.textContent = title;
    this.card.querySelector(".sci")!.textContent = sp.scientific;
    this.card.querySelector(".sc-price")!.textContent = "$" + fmtMoney(price);
    const ul = this.card.querySelector("ul")!;
    for (const t of facts) {
      const li = document.createElement("li");
      li.textContent = t;
      ul.appendChild(li);
    }
    const buy = this.card.querySelector<HTMLButtonElement>(".sc-buy")!;
    buy.textContent = full ? "Your tank is full" : short ? `Need $${fmtMoney(price - s.cents)} more` : `Buy $${fmtMoney(price)}`;
    buy.disabled = full || short;
    buy.addEventListener("click", () => this.buy());
    this.card.querySelector(".sc-back")!.addEventListener("click", () => this.select(null));
  }
}
