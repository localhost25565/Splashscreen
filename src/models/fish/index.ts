// Fish model registry + assembly. Each species' look lives in its own file:
//   designs/  one FishDesign per species (betta, guppy, neonTetra, glofish, tigerBarb, fancyGoldfish, kuhliLoach, silverDollar)
//   rigs/     hand-built models with their own animation (dwarfFrog, axolotl)
// This file turns a FishDesign into one merged, swimming mesh.
import { Box3, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, TorusGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BASE_FISH_SCALE, SPECIES, normalizeVariant, sizeFromSeed, type SpeciesId } from "../../config";
import { paint } from "../geo";
import { betta, bettaDesign } from "./designs/betta";
import { fancyGoldfish } from "./designs/fancyGoldfish";
import { bodyGeometry, eye, fin, pectoral, sample, type FinKit, type FinShade, type FishDesign, type P2 } from "./kit";
import { buildCritter } from "../critters";
import { guppy, guppyDesign } from "./designs/guppy";
import { silverDollar } from "./designs/silverDollar";
import { angelDesign } from "./designs/angelfish";
import { arowanaDesign } from "./designs/arowana";
import { piranha } from "./designs/piranha";
import { balaShark } from "./designs/balaShark";
import { flowerhornDesign } from "./designs/flowerhorn";
import { buildDwarfFrog } from "./rigs/dwarfFrog";
import { buildAxolotl } from "./rigs/axolotl";
import { buildMuskTurtle } from "./rigs/muskTurtle";
import { kuhliLoach } from "./designs/kuhliLoach";
import { neonTetra } from "./designs/neonTetra";
import { tigerBarb } from "./designs/tigerBarb";
import { glofishDesign } from "./designs/glofish";
import { swimMaterial, type FishUniforms } from "./swimMaterial";

export type { FishUniforms } from "./swimMaterial";
export type { FishDesign } from "./kit";

export const FISH_DESIGNS: Partial<Record<SpeciesId, FishDesign>> = {
  betta,
  guppy,
  tetra: neonTetra,
  goldfish: fancyGoldfish,
  kuhli: kuhliLoach,
  silver: silverDollar,
  barb: tigerBarb,
  piranha,
  bala: balaShark,
};

/** species with a hand-built rig instead of a FishDesign (own parts and animation; see dwarfFrog.ts) */
const CUSTOM_MODELS: Partial<Record<SpeciesId, (seed?: number, variant?: string) => FishModel>> = {
  dwarf: buildDwarfFrog,
  axolotl: buildAxolotl,
  musk: buildMuskTurtle,
};

export interface FishModel {
  root: Group;
  /** the merged mesh (rolled when sick); a group of parts for shrimp & snails */
  body: Object3D;
  material: MeshStandardMaterial;
  uniforms: FishUniforms;
  /** body length (nose to tail base), world units */
  length: number;
  /** overall length including the tail fin, world units */
  total: number;
  /** nose distance in front of the origin (world units) */
  noseZ: number;
  /** horizontal reach from the origin in any yaw (world units) */
  radius: number;
  /** fin reach above / below the origin (world units) */
  up: number;
  down: number;
  /** shrimp & snails: legs, feelers and head (dt, how busy walking 0..1, how much swimming 0..1) */
  /** `tuck` 0..1: a snail withdrawing into its shell */
  animate?: (dt: number, move: number, swim: number, tuck?: number) => void;
}

interface Built {
  geo: BufferGeometry;
  len: number;
  z0: number;
  z1: number;
  nose: number;
  box: Box3;
  /** has see-through parts (clear fin band) */
  seeThrough: boolean;
  /** how many live models use this geometry (one-of-a-kind looks are freed at 0) */
  refs: number;
}
const geoCache = new Map<string, Built>();
/** models from CUSTOM_MODELS: nothing in them is shared, so releaseFish frees every part */
const ownsParts = new WeakSet<FishModel>();

/**
 * A betta's flare: the gill covers swing out and the dark membrane under them (the "beard") drops below the chin.
 * Folded, every vertex sits on one point inside the head; aGill carries each one out to its flared place.
 */
function gillCovers(d: FishDesign): BufferGeometry[] {
  const p = d.profile;
  const half = p.len / 2;
  const at = (t: number) => ({
    z: -half + t * p.len,
    h: sample(p.h, p.t, t),
    w: sample(p.w, p.t, t),
    y: p.y ? sample(p.y, p.t, t) : 0,
  });
  const edge = new Color();
  const base = new Color();
  d.bodyColor({ t: 0.75, vy: 0, x: 0, y: 0, z: at(0.75).z }, base);
  edge.copy(base).lerp(new Color(0x14040a), 0.75);
  base.lerp(edge, 0.25);
  return [1, -1].map((side) => {
    const hinge = at(0.8);
    const anchor = [side * hinge.w * 0.3, hinge.y - hinge.h * 0.2, hinge.z];
    // [t along the body, sideways in body half-widths, height in body half-heights]
    const rim = [[0.8, 1.0, 0.55], [0.73, 1.9, 0.2], [0.72, 2.2, -0.6], [0.76, 1.8, -1.5], [0.84, 0.6, -1.7], [0.9, 0.15, -0.9]].map(([t, x, y]) => {
      const s = at(t);
      return [side * s.w * x, s.y + s.h * y, s.z];
    });
    const root = [side * hinge.w * 0.9, hinge.y, hinge.z + 0.01];
    const pos: number[] = [], off: number[] = [], col: number[] = [];
    const push = (v: number[], c: Color) => {
      pos.push(anchor[0], anchor[1], anchor[2]);
      off.push(v[0] - anchor[0], v[1] - anchor[1], v[2] - anchor[2]);
      col.push(c.r, c.g, c.b);
    };
    // both windings, so it shows from either side
    for (let i = 0; i < rim.length - 1; i++) {
      push(root, base); push(rim[i], edge); push(rim[i + 1], edge);
      push(root, base); push(rim[i + 1], edge); push(rim[i], edge);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(col, 3));
    g.setAttribute("aGill", new Float32BufferAttribute(off, 3));
    const nrm = new Float32Array(pos.length);
    for (let i = 0; i < nrm.length; i += 3) { nrm[i] = side * 0.5; nrm[i + 1] = 0.7; nrm[i + 2] = 0.5; }
    g.setAttribute("normal", new BufferAttribute(nrm, 3));
    return g;
  });
}

/** Build (once, cached) the merged geometry for a species design. */
function buildGeometry(d: FishDesign): Built {
  const key = d.key ?? d.id;
  const hit = geoCache.get(key);
  if (hit) return hit;
  const p = d.profile;
  const half = p.len / 2;
  const parts: BufferGeometry[] = [];

  // ---------- body ----------
  const bodyColorAt = (x: number, y: number, z: number, o: Color) => {
    const t = MathUtils.clamp((z + half) / p.len, 0, 1);
    const hh = sample(p.h, p.t, t) || 0.05;
    const yc = p.y ? sample(p.y, p.t, t) : 0;
    d.bodyColor({ t, vy: MathUtils.clamp((y - yc) / hh, -1, 1), x, y, z }, o);
  };
  const bodyGeo = bodyGeometry(p, ...(d.bodyRes ?? [22, 16]));
  if (d.sculpt) {
    // colour from the unsculpted shape, then move the welded vertices and shade smooth, so the reshaped parts
    // (a jutting jaw) stay one seamless surface with the body
    const pos = bodyGeo.getAttribute("position") as BufferAttribute;
    const col = new Float32Array(pos.count * 3);
    const v = new Vector3(), c = new Color();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      bodyColorAt(v.x, v.y, v.z, c);
      col.set([c.r, c.g, c.b], i * 3);
      const t = MathUtils.clamp((v.z + half) / p.len, 0, 1);
      const cap = t > 0.5 ? Math.min(1, Math.sqrt(Math.max(0, 1 - t) / 0.03)) : 1;
      const hh = sample(p.h, p.t, t) * cap;
      const yc = p.y ? sample(p.y, p.t, t) : 0;
      d.sculpt(v, t, hh > 1e-4 ? MathUtils.clamp((v.y - yc) / hh, -1, 1) : 0);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    bodyGeo.setAttribute("color", new BufferAttribute(col, 3));
    bodyGeo.computeVertexNormals();
    parts.push(bodyGeo.toNonIndexed());
  } else {
    parts.push(paint(bodyGeo, (x, y, z, o) => bodyColorAt(x, y, z, o), true));
  }

  // ---------- eyes ----------
  const er = d.eye.r;
  const et = 0.85;
  const ez = -half + et * p.len;
  const ew = sample(p.w, p.t, et);
  const ey = sample(p.h, p.t, et) * 0.28 + (p.y ? sample(p.y, p.t, et) : 0);
  parts.push(...eye(ew * 0.8, ey, ez, er), ...eye(-ew * 0.8, ey, ez, er));
  if (d.eye.ring !== undefined) {
    const ring = paint(new TorusGeometry(er * 1.02, er * 0.22, 8, 16), (_x, _y, _z, o) => o.setHex(d.eye.ring!), true);
    ring.rotateY(Math.PI / 2);
    const r2 = ring.clone();
    ring.translate(ew * 0.86, ey, ez);
    r2.translate(-ew * 0.86, ey, ez);
    parts.push(ring, r2);
  }

  // ---------- species fins ----------
  const yAt = (t: number) => (p.y ? sample(p.y, p.t, t) : 0);
  const tz = -half + 0.07; // tail root, safely inside the peduncle
  let tailEnd = -half;
  const kit: FinKit = {
    palette: d.palette,
    top: (t) => sample(p.h, p.t, t) + yAt(t),
    bot: (t) => -sample(p.h, p.t, t) + yAt(t),
    z: (t) => -half + t * p.len,
    tz,
    tail(outline: P2[], c0 = d.palette.fin[0], c1 = d.palette.fin[1], shade?: FinShade, segs = 56) {
      for (const q of outline) tailEnd = Math.min(tailEnd, q[1]);
      return fin([0, tz], outline, c0, c1, segs, 0.85, shade);
    },
    DX: 0.004,
  };
  parts.push(...d.fins(kit));

  // ---------- pectoral fins: rooted inside the body, angled out & back ----------
  const pecParts: BufferGeometry[] = [];
  const pt = 0.68;
  const px = sample(p.w, p.t, pt) * 0.55;
  const py = kit.bot(pt) * 0.4 + yAt(pt) * 0.6;
  for (const side of [1, -1]) {
    const g = pectoral(d.pectoral.scale, d.pectoral.c0 ?? d.palette.fin[0], d.pectoral.c1 ?? d.palette.fin[1], d.pectoral.shade);
    g.rotateX(0.35);
    g.rotateY(side * 0.6);
    g.translate(side * px, py, kit.z(pt));
    const a = g.getAttribute("aPec") as BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * side);
    pecParts.push(g);
  }

  if (d.id === "betta") parts.push(...gillCovers(d));

  // everything except pectorals gets aPec = 0, then merge into one geometry
  for (const g of parts) {
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "color" && k !== "aAlpha" && k !== "aMem" && k !== "aGill") g.deleteAttribute(k);
    g.setAttribute("aPec", new BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  }
  for (const g of [...parts, ...pecParts]) {
    if (!g.getAttribute("aMem")) g.setAttribute("aMem", new BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
  }
  // aAlpha: per-vertex opacity (clear Butterfly fin edges); everything else is opaque
  for (const g of [...parts, ...pecParts]) {
    if (!g.getAttribute("aAlpha")) g.setAttribute("aAlpha", new BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(1), 1));
  }
  // aGill: offset of the erected gill covers (zero everywhere else)
  for (const g of [...parts, ...pecParts]) {
    if (!g.getAttribute("aGill")) g.setAttribute("aGill", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3));
  }
  // aFin: how far a vertex sticks out past the body outline (0 on the body → 1 at long fin tips).
  // The shader lets fin tissue trail and ripple behind the body for a soft, flowing look.
  for (const g of [...parts, ...pecParts]) {
    const pos = g.getAttribute("position");
    const fa = new Float32Array(pos.count);
    // aFold: the same overhang above / below the body only, signed, so the shader can clamp or flare the fins
    const fold = new Float32Array(pos.count);
    const mem = g.getAttribute("aMem");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const t = MathUtils.clamp((z + half) / p.len, 0, 1);
      const dy = Math.max(0, Math.abs(y - yAt(t)) - sample(p.h, p.t, t));
      const dx = Math.max(0, Math.abs(x) - sample(p.w, p.t, t));
      const dz = Math.max(0, -half - z);
      fa[i] = MathUtils.clamp(Math.hypot(dx, dy, dz) / (p.len * 0.55), 0, 1);
      if (mem.getX(i) > 0.5) fold[i] = Math.sign(y - yAt(t)) * dy;
    }
    g.setAttribute("aFin", new BufferAttribute(fa, 1));
    g.setAttribute("aFold", new BufferAttribute(fold, 1));
  }
  const geo = mergeGeometries([...parts, ...pecParts], false)!;
  // center the model on its full length (nose → tail fin tip) so it turns around its middle
  geo.computeBoundingBox();
  const dz = -(geo.boundingBox!.max.z + geo.boundingBox!.min.z) / 2;
  geo.translate(0, 0, dz);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const alpha = geo.getAttribute("aAlpha");
  // fin rims fade with a dither inside the opaque pass, so no fish needs sorting
  const seeThrough = alpha.count > 0;
  const built = { refs: 0, seeThrough, geo, len: half - tailEnd, z0: half * (d.wave?.start ?? 0.35) + dz, z1: tailEnd + dz, nose: half + dz, box: geo.boundingBox!.clone() };
  geoCache.set(key, built);
  return built;
}

/** The design for a species look. Bettas come in tail × pattern combinations; others have one fixed design. */
export function designFor(species: SpeciesId, variant?: string, seed?: number): FishDesign {
  if (species === "betta") return bettaDesign(variant, seed);
  if (species === "guppy") return guppyDesign(variant, seed);
  if (species === "glofish") return glofishDesign(variant);
  if (species === "flowerhorn") return flowerhornDesign(variant);
  if (species === "angel") return angelDesign(variant);
  if (species === "arowana") return arowanaDesign(variant);
  return FISH_DESIGNS[species]!;
}

/** Create a swimming fish model for a species look. */
export function buildFish(species: SpeciesId, variant?: string, seed?: number): FishModel {
  // whatever the caller has (a saved or imported value included) becomes a look the models know
  variant = normalizeVariant(species, variant);
  if (SPECIES[species].kind !== "fish") return buildCritter(species, variant);
  const custom = CUSTOM_MODELS[species];
  if (custom) {
    const m = custom(seed, variant);
    ownsParts.add(m);
    return m;
  }
  const d = designFor(species, variant, seed);
  const b = buildGeometry(d);
  const uniforms: FishUniforms = {
    uPhase: { value: 0 },
    uAmp: { value: 0.06 },
    uPec: { value: 1 },
    uZ0: { value: b.z0 },
    uZ1: { value: b.z1 },
    uK: { value: d.wave?.k ?? 3.6 },
    uEA: { value: d.wave?.front ?? 0.2 },
    uWave: { value: d.wave?.amp ?? 1 },
    uBend: { value: 0 },
    uHead: { value: 0 },
    uClamp: { value: 0 },
    uFlare: { value: 0 },
    uGill: { value: 0 },
  };
  const material = swimMaterial(uniforms, b.seeThrough, d.glow ?? 0, d.shine ?? 0);
  b.refs++;
  const root = new Group();
  const body = new Mesh(b.geo, material);
  // the wave displaces vertices a little beyond the static bounds
  body.frustumCulled = false;
  root.add(body);
  const s = SPECIES[species].size * BASE_FISH_SCALE * sizeFromSeed(seed ?? 0);
  root.scale.setScalar(s);
  const bx = b.box;
  return {
    root,
    body,
    material,
    uniforms,
    length: d.profile.len * s,
    total: b.len * s,
    noseZ: b.nose * s,
    radius: Math.max(bx.max.z, -bx.min.z, bx.max.x, -bx.min.x) * s,
    up: bx.max.y * s,
    down: -bx.min.y * s,
  };
}

/**
 * Release a model made by buildFish. Shared looks stay cached; one-of-a-kind looks
 * (seeded Koi / Marble, e.g. store fish nobody bought) free their geometry when unused.
 */
export function releaseFish(m: FishModel) {
  m.material.dispose();
  if (ownsParts.delete(m)) {
    // hand-built rigs (frog, axolotl, turtle) make fresh geometry and materials for every model: free them all
    m.root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) mat.dispose();
    });
    return;
  }
  for (const [key, b] of geoCache) {
    if (b.geo !== (m.body as Mesh).geometry) continue;
    b.refs = Math.max(0, b.refs - 1);
    if (b.refs === 0 && key.includes("#")) {
      b.geo.dispose();
      geoCache.delete(key);
    }
    break;
  }
}
