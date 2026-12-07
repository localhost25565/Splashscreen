// The pet store: real fish tanks on wooden shelves, browsed like in a shop.
// Swipe (or use the arrow keys) to move between tanks and shelves, tap a fish to look closer,
// then Buy it or go Back. Stock is limited, random, and sometimes sold out (see stock.ts).
import * as THREE from "three";
import { SPECIES, MAX_FISH, BETTA_PATTERNS, BETTA_TAILS, parseBetta, petTitle, stockPrice, type SpeciesId } from "../config";
import { buildFish, releaseFish, type FishModel } from "../models/fish";
import { decorGeometry, plantGeometry } from "../models/items";
import { decorMat, plantMat } from "../scene/materials";
import type { GameState, StockFish } from "../save";
import { $, fmtMoney } from "../ui/hud";
import { sound } from "../audio";
import { refreshStock, takeFromStock } from "./stock";

/** store tank interior (world units) */
const W = 4.4, H = 2.7, D = 2.0;
const GRAVEL = 0.22;
/** distance between neighbouring tanks on a shelf */
const SPACING = 5.6;
/** tanks per shelf, and the vertical distance between shelves */
const COLS = 4;
const ROW_H = H + 1.7;
const tankX = (i: number) => (i % COLS) * SPACING;
const tankY = (i: number) => -Math.floor(i / COLS) * ROW_H;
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

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _o = new THREE.Vector3();
const SIDE_Q = new THREE.Quaternion().setFromAxisAngle(_up, Math.PI / 2); // profile view, nose → +x

class StoreFish {
  readonly model: FishModel;
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  timer = 0;
  phase = Math.random() * 10;
  speed: number;
  /** keep-out margins from the glass, gravel and surface */
  mx: number; mz: number; lo: number; hi: number;
  /** shrimp & snails crawl on the gravel */
  readonly crawler: boolean;
  /** how much bigger / smaller than at home this pet is shown */
  readonly k: number;

  constructor(readonly species: SpeciesId, readonly stock: StockFish, parent: THREE.Object3D) {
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
    this.pos.set(THREE.MathUtils.randFloatSpread(W - 2 * this.mx), THREE.MathUtils.randFloat(this.lo, this.hi), THREE.MathUtils.randFloatSpread(D - 2 * this.mz));
    this.target.copy(this.pos);
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = Math.random() * Math.PI * 2;
    parent.add(this.model.root);
  }

  private wander(back: boolean) {
    const zr = D / 2 - this.mz;
    // mostly level swimming: small depth changes, like real fish cruising a tank
    const y = THREE.MathUtils.clamp(this.pos.y + THREE.MathUtils.randFloatSpread(0.9), this.lo, this.hi);
    this.target.set(THREE.MathUtils.randFloatSpread(W - 2 * this.mx), y, back ? THREE.MathUtils.randFloat(-zr, -zr * 0.2) : THREE.MathUtils.randFloat(-zr, zr));
    this.timer = 2 + Math.random() * 4;
  }

  /** shrimp & snails: walk about on the gravel, come to the front glass and turn side-on when picked */
  private crawl(dt: number, selected: boolean, back: boolean) {
    const zr = D / 2 - this.mz;
    if (selected) this.target.set(0, this.lo, zr);
    else if ((this.timer -= dt) <= 0 || this.pos.distanceToSquared(this.target) < 0.02 || (back && this.target.z > 0)) {
      this.target.set(THREE.MathUtils.randFloatSpread(W - 2 * this.mx), this.lo, back ? THREE.MathUtils.randFloat(-zr, -zr * 0.2) : THREE.MathUtils.randFloat(-zr, zr));
      this.timer = 2 + Math.random() * 4;
    }
    _v.subVectors(this.target, this.pos);
    _v.y = 0;
    const dist = _v.length();
    _v.setLength(dist < 0.03 ? 0 : Math.min(this.speed * (selected ? 1.8 : 1), dist * 1.5));
    this.vel.lerp(_v, Math.min(1, dt * 3));
    this.pos.addScaledVector(this.vel, dt);
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -W / 2 + this.mx, W / 2 - this.mx);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -D / 2 + this.mz, D / 2 - this.mz);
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
      this.target.set(0, THREE.MathUtils.clamp(H * 0.55, this.lo, this.hi), D / 2 - this.mz);
    } else if ((this.timer -= dt) <= 0 || this.pos.distanceToSquared(this.target) < 0.05 || (back && this.target.z > 0)) this.wander(back);
    _v.subVectors(this.target, this.pos);
    const dist = _v.length();
    const want = selected ? Math.min(this.speed * 1.6, dist * 1.5) : this.speed * (0.6 + 0.4 * Math.min(1, dist));
    _v.setLength(want || 0);
    this.vel.lerp(_v, Math.min(1, dt * (selected ? 3 : 1.5)));
    this.pos.addScaledVector(this.vel, dt);
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -W / 2 + this.mx, W / 2 - this.mx);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, this.lo, this.hi);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -D / 2 + this.mz, D / 2 - this.mz);
    const r = this.model.root;
    r.position.copy(this.pos);
    const sp = this.vel.length();
    if (selected && dist < 0.25) {
      r.quaternion.slerp(SIDE_Q, Math.min(1, dt * 3));
    } else if (sp > 0.02) {
      _v.copy(this.vel);
      _v.y = THREE.MathUtils.clamp(_v.y, -sp * 0.25, sp * 0.25);
      _m.lookAt(_v, _o, _up);
      _q.setFromRotationMatrix(_m);
      r.quaternion.slerp(_q, Math.min(1, dt * 4));
    }
    const u = this.model.uniforms;
    this.phase += dt * ((this.species === "tetra" || this.species === "guppy" ? 8 : 4.5) + sp * 6);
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
  group: THREE.Group;
  fish: StoreFish[];
}

/** a hanging wooden-look plaque with the tank's name, drawn on a canvas (no image files) */
function namePlate(name: string, sci: string) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 176;
  const g = c.getContext("2d")!;
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  round(6, 6, 628, 164, 36);
  g.fillStyle = "#fff4d6";
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = "#c98f3a";
  g.stroke();
  g.fillStyle = "#17323a";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const font = (px: number, style = "800") => `${style} ${px}px ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif`;
  let px = 76;
  g.font = font(px);
  while (g.measureText(name).width > 540 && px > 36) g.font = font((px -= 4));
  g.fillText(name, 320, 74);
  g.fillStyle = "#6a7f86";
  g.font = font(34, "italic 600");
  g.fillText(sci, 320, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8 * (176 / 640)), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  return m;
}

export class PetStore {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  isOpen = false;
  private tanks: StoreTank[] = [];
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
  private el = $("store");
  private card = $("storeCard");
  private marker = $("storeMarker");

  constructor(private host: StoreHost, private renderer: THREE.WebGLRenderer) {
    this.buildRoom();
    this.bindInput();
  }

  // ------------------------------------------------------------ scene
  private buildRoom() {
    const s = this.scene;
    s.background = new THREE.Color(0x2c4f58);
    s.add(new THREE.HemisphereLight(0xfff6e8, 0x4a6a70, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(2, 6, 6);
    s.add(sun);
    const n = Object.keys(SPECIES).length;
    const rows = Math.ceil(n / COLS);
    const len = (COLS - 1) * SPACING + W + 6;
    const cx = (COLS - 1) * SPACING * 0.5;
    const bottom = -(rows - 1) * ROW_H;
    // shop wall behind every shelf, with a soft stripe above each tank row
    const wallH = (rows - 1) * ROW_H + 40;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(len + 30, wallH), new THREE.MeshStandardMaterial({ color: 0x3b6670, roughness: 1 }));
    wall.position.set(cx, bottom + wallH / 2 - 8, -D / 2 - 0.6);
    s.add(wall);
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x9a6a3e, roughness: 0.8 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x7c5230, roughness: 0.9 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x47767f, roughness: 1 });
    for (let r = 0; r < rows; r++) {
      const y = -r * ROW_H;
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(len + 30, 0.5), stripeMat);
      stripe.position.set(cx, y + H + 1.0, -D / 2 - 0.59);
      s.add(stripe);
      // the plank the tanks stand on, with a darker front lip, and brackets under it
      const plank = new THREE.Mesh(new THREE.BoxGeometry(len + 30, 0.35, D + 1.2), plankMat);
      plank.position.set(cx, y - 0.28, 0.1);
      s.add(plank);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(len + 30, 0.3, 0.12), edgeMat);
      lip.position.set(cx, y - 0.5, D / 2 + 0.7);
      s.add(lip);
    }
    // the cabinet under the bottom shelf
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(len + 30, 3, D + 1.0), edgeMat);
    cabinet.position.set(cx, bottom - 2.0, 0.05);
    s.add(cabinet);
  }

  private buildTank(species: SpeciesId, i: number): StoreTank {
    const g = new THREE.Group();
    g.position.set(tankX(i), tankY(i), 0);
    // water: a tinted back panel + light volume
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fd3e3).offsetHSL((i % 2) * 0.02, 0, 0) }),
    );
    water.position.set(0, H / 2, -D / 2);
    g.add(water);
    const sideMat = new THREE.MeshBasicMaterial({ color: 0x6fbfd2 });
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), sideMat);
      side.rotation.y = -sx * Math.PI / 2;
      side.position.set(sx * W / 2, H / 2, 0);
      g.add(side);
    }
    const gravel = new THREE.Mesh(new THREE.BoxGeometry(W, GRAVEL, D), new THREE.MeshStandardMaterial({ color: 0xd8c294, roughness: 1 }));
    gravel.position.y = GRAVEL / 2;
    g.add(gravel);
    // a plant and a few pebbles, from the same models as the home tank
    const plant = new THREE.Mesh(plantGeometry(i % 2 ? "fern" : "grass"), plantMat);
    plant.scale.setScalar(0.55);
    plant.position.set(i % 2 ? W / 2 - 0.5 : -W / 2 + 0.5, GRAVEL, -D / 2 + 0.4);
    g.add(plant);
    const rocks = new THREE.Mesh(decorGeometry("rocks"), decorMat);
    rocks.scale.setScalar(0.5);
    rocks.position.set(i % 2 ? -W / 2 + 0.6 : W / 2 - 0.6, GRAVEL, -D / 2 + 0.45);
    g.add(rocks);
    // frame: dark rims top & bottom, a lit hood
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x1f2a2e, roughness: 0.6 });
    for (const y of [0.02, H + 0.04]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.1, D + 0.16), rimMat);
      rim.position.y = y;
      g.add(rim);
    }
    const hood = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.22, D + 0.2), rimMat);
    hood.position.y = H + 0.2;
    g.add(hood);
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.4, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff7d6 }));
    lamp.position.set(0, H + 0.2, D / 2 + 0.105);
    g.add(lamp);
    // front glass: faint sheen
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, depthWrite: false }),
    );
    glass.position.set(0, H / 2, D / 2);
    glass.renderOrder = 5;
    g.add(glass);
    // the tank's name: a label stuck on the front glass
    const sp = SPECIES[species];
    const plate = namePlate(sp.name, sp.scientific);
    plate.position.set(-W / 2 + 1.05, H - 0.34, D / 2 + 0.03); // top-left of the glass: clear of pets crawling on the gravel
    plate.renderOrder = 6;
    (plate.material as THREE.MeshBasicMaterial).depthWrite = false;
    g.add(plate);
    this.scene.add(g);
    return { species, group: g, fish: [] };
  }

  /**
   * Match the 3D tanks to the saved stock: sold / replaced fish leave right away, new ones
   * are built a few at a time (patterned bettas take a moment to paint), nearest tank first.
   * `now`: build everything missing in the current tank immediately.
   */
  private sync(now = false) {
    const stock = this.host.state.store ?? [];
    stock.forEach((t, i) => {
      let tank = this.tanks[i];
      if (!tank) tank = this.tanks[i] = this.buildTank(t.species, i);
      tank.fish = tank.fish.filter((f) => {
        if (t.fish.includes(f.stock)) return true;
        if (this.selected === f) this.select(null);
        f.dispose();
        return false;
      });
    });
    if (now) while (this.buildNext(true));
  }

  /** build one missing fish in the current tank (or, unless `here`, a neighbouring one) */
  private buildNext(here = false) {
    const stock = this.host.state.store ?? [];
    for (const i of here ? [this.index] : [this.index, this.index + 1, this.index - 1, this.index + COLS, this.index - COLS]) {
      const t = stock[i], tank = this.tanks[i];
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
  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    if (refreshStock(this.host.state)) this.host.save();
    this.sync(true);
    this.camX = tankX(this.index);
    this.camY = tankY(this.index);
    this.el.classList.remove("hidden");
    $("app").classList.add("in-store");
    this.select(null);
    this.resize();
    this.renderUi();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.select(null);
    this.el.classList.add("hidden");
    $("app").classList.remove("in-store");
    // the store fish stay built, so coming back is instant (sync() catches up on sales & deliveries)
    this.host.onClose();
  }

  /** jump straight to tank `i` */
  goTo(i: number) {
    const next = THREE.MathUtils.clamp(i, 0, this.tanks.length - 1);
    if (next !== this.index) {
      this.index = next;
      this.select(null);
      this.renderUi();
    }
  }

  /** move along the shelves: dc columns across, dr shelves down (stays put if there's no tank there) */
  move(dc: number, dr: number) {
    const col = (this.index % COLS) + dc;
    const row = Math.floor(this.index / COLS) + dr;
    if (col < 0 || col >= COLS || row < 0) return;
    const i = row * COLS + col;
    if (i < this.tanks.length) this.goTo(i);
  }

  // ------------------------------------------------------------ camera
  resize() {
    const size = this.renderer.getSize(new THREE.Vector2());
    const aspect = size.x / Math.max(1, size.y);
    this.camera.aspect = aspect;
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // portrait: the tank fills the width; landscape: neighbours peek in at the sides
    const wantW = aspect < 1 ? W + 0.5 : W + 2.6;
    const wantH = H + (aspect < 1 ? 3.6 : 2.4); // room for the header and the info card
    this.dist = Math.max(wantH / (2 * t), wantW / (2 * t * aspect));
    this.lookY = H / 2 - (aspect < 1 ? 0.9 : 0.45);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number) {
    const k = Math.min(1, dt * (this.drag || this.dragY ? 20 : 7));
    this.camX += (tankX(this.index) + this.drag - this.camX) * k;
    this.camY += (tankY(this.index) + this.dragY - this.camY) * k;
    const zoom = this.selected ? 0.82 : 1;
    this.camera.position.set(this.camX, this.camY + this.lookY + 0.35, this.dist * zoom + D / 2);
    this.camera.lookAt(this.camX, this.camY + this.lookY, 0);
    this.buildNext();
    this.tanks.forEach((t, i) => {
      // tanks more than one shelf-slot away are off screen: skip drawing them (fish meshes are never frustum-culled)
      const near = Math.abs((i % COLS) - (this.index % COLS)) <= 1 && Math.abs(Math.floor(i / COLS) - Math.floor(this.index / COLS)) <= 1;
      t.group.visible = near;
      if (!near) return; // out of view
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
  }

  private placeMarker() {
    const f = this.selected;
    if (!f) return;
    _v.copy(f.pos).add(f.model.root.parent!.position);
    const dist = this.camera.position.distanceTo(_v);
    _v.project(this.camera);
    const size = this.renderer.getSize(new THREE.Vector2());
    // soft glow sized to the fish: world radius → pixels at the fish's depth
    const pxPerUnit = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * dist);
    const d = Math.max(48, f.model.radius * f.k * 2.4 * pxPerUnit);
    this.marker.style.setProperty("--d", `${d}px`);
    this.marker.style.transform = `translate(${(_v.x * 0.5 + 0.5) * size.x}px, ${(-_v.y * 0.5 + 0.5) * size.y}px)`;
  }

  // ------------------------------------------------------------ input: swipe between tanks, tap a fish
  private bindInput() {
    const touch = $("storeTouch");
    let id = -1, x0 = 0, y0 = 0, t0 = 0, dragging = false;
    const worldPerPx = () => {
      const size = this.renderer.getSize(new THREE.Vector2());
      const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      return (2 * t * this.dist) / size.y;
    };
    let axis: "" | "x" | "y" = "";
    const sheetOpen = () => !$("shop").classList.contains("hidden");
    // a tap anywhere in the store outside the Supplies sheet closes it (like the home screen)
    this.el.addEventListener("pointerdown", (e) => {
      if (!sheetOpen() || (e.target as HTMLElement).closest("#storeSupplies")) return;
      $("shop").classList.add("hidden");
      e.stopPropagation();
    }, true);
    touch.addEventListener("pointerdown", (e) => {
      if (id !== -1) return;
      id = e.pointerId;
      x0 = e.clientX; y0 = e.clientY; t0 = performance.now();
      dragging = false;
      axis = "";
      touch.setPointerCapture(id);
    });
    touch.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!dragging && Math.max(Math.abs(dx), Math.abs(dy)) > 12) {
        dragging = true;
        axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      }
      if (dragging) {
        const col = this.index % COLS, row = Math.floor(this.index / COLS);
        if (axis === "x") {
          // rubber-band where there's no tank next door
          const atEdge = (dx > 0 && col === 0) || (dx < 0 && (col === COLS - 1 || this.index + 1 >= this.tanks.length));
          this.drag = -dx * worldPerPx() * (atEdge ? 0.3 : 1);
          this.dragY = 0;
        } else {
          const atEdge = (dy > 0 && row === 0) || (dy < 0 && this.index + COLS >= this.tanks.length);
          this.dragY = dy * worldPerPx() * (atEdge ? 0.3 : 1);
          this.drag = 0;
        }
      }
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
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
    $("storeClose").addEventListener("click", () => this.close());
    $("storeSupplies").addEventListener("click", () => this.host.openSupplies());
    window.addEventListener("keydown", (e) => {
      if (!this.isOpen) return;
      if (sheetOpen()) {
        if (e.code === "Escape") $("shop").classList.add("hidden");
        return;
      }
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
    const tank = this.tanks[this.index];
    const size = this.renderer.getSize(new THREE.Vector2());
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
    const saved = s.store?.find((t) => t.species === tank?.species);
    if (!tank || !saved) return;
    const sp = SPECIES[tank.species];
    const sign = $("storeSign");
    const f = this.selected;
    if (f) {
      sign.classList.add("hidden");
      // rebuild only when something on it changes, so a Buy tap is never lost to a re-render
      const key = `fish:${f.stock.seed}:${s.cents}:${this.host.fishCount()}`;
      if (key !== this.cardKey) {
        this.cardKey = key;
        this.renderFishCard(f);
      }
      return;
    }
    // tank label
    const left = saved.fish.length;
    const secs = Math.max(0, Math.ceil((saved.restockAt - Date.now()) / 1000));
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    sign.classList.toggle("hidden", left > 0);
    sign.innerHTML = `<b>OUT OF STOCK</b><span></span>`;
    sign.querySelector("span")!.textContent = `New fish arrive in ${clock}`;
    const hint = left ? `Tap a fish to look closer · restock in ${clock}` : "Check the other tanks, or come back soon!";
    const key = `tank:${this.index}:${saved.fish.map((x) => x.seed).join(",")}`;
    if (key === this.cardKey) {
      // just tick the countdown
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
    const facts: string[] = [];
    if (f.species === "betta") {
      const l = parseBetta(f.stock.variant);
      facts.push(`${BETTA_TAILS.find((t) => t.id === l.tail)!.name}: ${BETTA_TAILS.find((t) => t.id === l.tail)!.note}`);
      const pat = BETTA_PATTERNS.find((p) => p.id === l.pattern)!;
      facts.push(`${pat.name}: ${pat.note}`);
    } else facts.push(...(sp.facts ?? [sp.blurb]));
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
