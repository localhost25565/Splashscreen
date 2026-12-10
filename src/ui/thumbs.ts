// Shop/fish-list thumbnails rendered from the real procedural models (no image files).
import { Box3, BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry, MathUtils, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, Sphere, SphereGeometry, Vector2, WebGLRenderer } from "three";
import { SPECIES, catalogById, type SpeciesId } from "../config";
import { buildFish, releaseFish } from "../models/fish";
import { meshFor } from "../systems/items";
import { bubbler } from "../models/gear/bubbler";
import { decorMat } from "../scene/materials";

const cache = new Map<string, string>();
/** most pictures kept: store fish are one of a kind, so a long visit would otherwise fill the cache without end */
const CACHE_MAX = 300;
function remember(key: string, url: string) {
  cache.set(key, url);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!); // oldest first
}
let W = 160, H = 120;

let scene: Scene | null = null;
let cam: PerspectiveCamera;
let canvas2d: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;

function setup() {
  scene = new Scene();
  scene.background = new Color(WATER_BG);
  scene.add(new HemisphereLight(0xffffff, 0x7a9aa8, 2.3));
  const d = new DirectionalLight(0xffffff, 0.9);
  d.position.set(2, 4, 5);
  scene.add(d);
  cam = new PerspectiveCamera(30, W / H, 0.05, 50);
  canvas2d = document.createElement("canvas");
  ctx = canvas2d.getContext("2d")!;
}

/** the backdrop behind each kind of shop item (fish and tanks keep the water blue) */
const KIND_BG: Partial<Record<string, number>> = { food: 0xffe0bd, care: 0xc8f0de, plant: 0xd3efc0, decor: 0xe0d6f7, gear: 0xd2e1ec };
const WATER_BG = 0xa8dceb;

function snap(renderer: WebGLRenderer, obj: Object3D, side: boolean, scale = 1, bg = WATER_BG) {
  if (!scene) setup();
  (scene!.background as Color).setHex(bg);
  W = 160 * scale;
  H = 120 * scale;
  canvas2d.width = W;
  canvas2d.height = H;
  scene!.add(obj);
  const box = new Box3().setFromObject(obj);
  const sphere = box.getBoundingSphere(new Sphere());
  const dist = sphere.radius / Math.sin(MathUtils.degToRad(15)) * 0.95;
  if (side) cam.position.set(sphere.center.x + dist * 0.25, sphere.center.y + dist * 0.12, sphere.center.z + dist);
  else cam.position.set(sphere.center.x + dist * 0.35, sphere.center.y + dist * 0.35, sphere.center.z + dist * 0.9);
  cam.lookAt(sphere.center);
  const pr = renderer.getPixelRatio();
  const size = renderer.getSize(new Vector2());
  const fog = scene!.fog;
  renderer.setScissorTest(true);
  renderer.setScissor(0, 0, W / pr, H / pr);
  renderer.setViewport(0, 0, W / pr, H / pr);
  renderer.render(scene!, cam);
  const glc = renderer.domElement;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glc, 0, glc.height - H, W, H, 0, 0, W, H);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, size.x, size.y);
  scene!.fog = fog;
  scene!.remove(obj);
  return canvas2d.toDataURL("image/png");
}

export function fishThumb(renderer: WebGLRenderer, species: SpeciesId, variant?: string, big = false, seed?: number) {
  const key = "fish:" + species + ":" + (variant ?? "") + ":" + (seed ?? "") + (big ? ":big" : "");
  let url = cache.get(key);
  if (!url) {
    const m = buildFish(species, variant, seed);
    m.root.rotation.y = Math.PI / 2;
    m.uniforms.uPhase.value = 1.2;
    m.uniforms.uAmp.value = 0.04;
    url = snap(renderer, m.root, true, big ? 2 : 1);
    releaseFish(m);
    remember(key, url);
  }
  return url;
}

export function itemThumb(renderer: WebGLRenderer, id: string) {
  const key = "item:" + id;
  let url = cache.get(key);
  if (!url) {
    const c = catalogById(id);
    let obj: Object3D;
    if (c.kind === "food") {
      obj = new Group();
      const isFlake = id === "flakes";
      const geo = isFlake ? new CircleGeometry(0.12, 6) : new IcosahedronGeometry(0.1, 1);
      const mat = new MeshStandardMaterial({ color: isFlake ? 0xe8873a : 0x9b4d2c, side: DoubleSide });
      // a little jar of food
      const jar = new Mesh(new CylinderGeometry(0.5, 0.5, 0.9, 18), new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
      const lid = new Mesh(new CylinderGeometry(0.52, 0.52, 0.18, 18), new MeshStandardMaterial({ color: isFlake ? 0xff6a9a : 0x3fa9ff }));
      lid.position.y = 0.54;
      obj.add(jar, lid);
      for (let i = 0; i < 26; i++) {
        const p = new Mesh(geo, mat);
        const a = i * 2.4, r = 0.12 + (i % 5) * 0.07;
        p.position.set(Math.cos(a) * r, -0.35 + (i / 26) * 0.6, Math.sin(a) * r);
        p.rotation.set(i, i * 2, 0);
        obj.add(p);
      }
    } else if (c.kind === "care") {
      // a little medicine bottle (green with a cross), or a blue water-conditioner bottle (with a drop)
      const cond = c.care?.type === "conditioner";
      const tint = cond ? 0x48a8ff : 0x3fcf8e;
      obj = new Group();
      const bottle = new Mesh(new CylinderGeometry(0.34, 0.38, 0.8, 18), new MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.75 }));
      const neck = new Mesh(new CylinderGeometry(0.16, 0.2, 0.2, 14), new MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.75 }));
      neck.position.y = 0.5;
      const cap = new Mesh(new CylinderGeometry(0.2, 0.2, 0.14, 14), new MeshStandardMaterial({ color: 0xffffff }));
      cap.position.y = 0.67;
      const label = new Mesh(new CylinderGeometry(0.385, 0.385, 0.3, 18, 1, true), new MeshStandardMaterial({ color: 0xffffff, side: DoubleSide }));
      label.position.y = -0.02;
      const crossH = new Mesh(new BoxGeometry(0.16, 0.05, 0.02), new MeshStandardMaterial({ color: 0xff4d5e }));
      const crossV = new Mesh(new BoxGeometry(0.05, 0.16, 0.02), new MeshStandardMaterial({ color: 0xff4d5e }));
      crossH.position.set(0, -0.02, 0.4); crossV.position.copy(crossH.position);
      if (cond) {
        const drop = new Mesh(new SphereGeometry(0.1, 12, 10), new MeshStandardMaterial({ color: 0x2f8fe8 }));
        drop.position.set(0, -0.04, 0.4);
        drop.scale.set(1, 1.3, 0.3);
        obj.add(bottle, neck, cap, label, drop);
      } else obj.add(bottle, neck, cap, label, crossH, crossV);
    } else {
      // the bubbler's air line runs the full tank height, which shrinks the stone to a speck: show a short one
      obj = id === "bubbler" ? new Mesh(bubbler(0.75), decorMat) : meshFor(id);
    }
    url = snap(renderer, obj, c.kind === "gear", 1, id.startsWith("tank") ? WATER_BG : KIND_BG[c.kind]);
    remember(key, url);
  }
  return url;
}
