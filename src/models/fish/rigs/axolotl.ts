// Axolotl, proportioned after a reference model: a slightly flattened round head with small black dot eyes and a thin
// smiling mouth; three thin, pointed leaf gills fanned back each side (pale at the root, coloured at the tip); a slim
// body with short stubby legs (the front pair right behind the head); and a long tadpole tail, over half the length,
// a tall narrow blade tapering to a point along the belly line.
// Body and tail are ONE smooth loft, so there is no seam: the tail swims by bending that mesh with a wave that
// travels down it (see `animate`). Legs paddle when it potters about and tuck back along the body when it swims fast.
import { BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Object3D } from "three";
import { BASE_FISH_SCALE, SPECIES, sizeFromSeed } from "../../../config";
import { blob, hash3, limb, type V3 } from "../../critters/kit";
import { paint } from "../../geo";
import type { FishModel } from "..";
import { bodyGeometry, sample, type Profile } from "../kit";
import type { FishUniforms } from "../swimMaterial";

const sm = MathUtils.smoothstep;
const _c = new Color();
const _q = new Quaternion();
const _v = new Vector3();
const FWD = new Vector3(0, 0, 1);

interface Look {
  body: number;
  belly: number;
  /** gills fade from `gill` at the root to `gillTip` at the edge */
  gill: number;
  gillTip: number;
  /** dark mottling on the back (0 none .. 1 strong) and its colour */
  spots: number;
  spot: number;
}

const LOOKS: Record<string, Look> = {
  wild: { body: 0x6b6444, belly: 0xa59c78, gill: 0x8a5a55, gillTip: 0xb86a66, spots: 0.75, spot: 0x2b2a1c },
  leucistic: { body: 0xffffff, belly: 0xffe9ec, gill: 0xffffff, gillTip: 0xf2677f, spots: 0, spot: 0 },
  golden: { body: 0xf6d675, belly: 0xfff3c4, gill: 0xfff0dc, gillTip: 0xee8468, spots: 0.12, spot: 0xdcae4a },
  melanoid: { body: 0x23242c, belly: 0x383a46, gill: 0x4a3a52, gillTip: 0x7a5a80, spots: 0.2, spot: 0x121218 },
  copper: { body: 0xc07a50, belly: 0xe8b48c, gill: 0xf0c8a8, gillTip: 0xd45a44, spots: 0.5, spot: 0x7a4a2c },
};

/**
 * Body + tail cross-sections, front to back, after the reference (slimmed a little): [z, half-width, half-height, centre y].
 * Nose is at z 0.37 (in the head), tail tip at -0.9. The belly runs nearly flat; the tail is taller than it is wide.
 */
const TRUNK: [number, number, number, number][] = [
  [0.14, 0.092, 0.105, -0.035],
  [0.02, 0.1, 0.115, -0.062],
  [-0.09, 0.104, 0.108, -0.08],
  [-0.19, 0.08, 0.094, -0.095],
  [-0.3, 0.054, 0.09, -0.104],
  [-0.46, 0.044, 0.09, -0.116],
  [-0.63, 0.033, 0.075, -0.138],
  [-0.77, 0.017, 0.04, -0.164],
  [-0.9, 0.003, 0.005, -0.182],
];
const FRONT = 0.16, BACK = -0.9;
/** where the tail starts to bend, and how long the bending part is */
const TAIL_Z0 = -0.12, TAIL_LEN = TAIL_Z0 - BACK;

/** cross-section at z, linearly between the measured ones */
function trunkAt(z: number): [number, number, number] {
  for (let i = 0; i < TRUNK.length - 1; i++) {
    const [z0, w0, h0, y0] = TRUNK[i], [z1, w1, h1, y1] = TRUNK[i + 1];
    if (z <= z0 && z >= z1) {
      const t = (z0 - z) / (z0 - z1);
      return [w0 + (w1 - w0) * t, h0 + (h1 - h0) * t, y0 + (y1 - y0) * t];
    }
  }
  const e = z > TRUNK[0][0] ? TRUNK[0] : TRUNK[TRUNK.length - 1];
  return [e[1], e[2], e[3]];
}

/** the whole trunk (neck → tail tip) as one smooth loft */
function trunkLoft(skin: (vy: number, x: number, y: number, z: number, o: Color) => void) {
  const K = 12;
  const t: number[] = [], h: number[] = [], w: number[] = [], y: number[] = [];
  for (let i = 0; i < K; i++) {
    const u = i / (K - 1); // 0 = tail tip → 1 = neck
    const [hw, hh, yc] = trunkAt(BACK + (FRONT - BACK) * u);
    t.push(u); w.push(hw); h.push(hh); y.push(yc);
  }
  const len = FRONT - BACK;
  const P: Profile = { len, t, h, w, y };
  const g = bodyGeometry(P, 72, 24);
  g.translate(0, 0, (FRONT + BACK) / 2);
  return paint(
    g,
    (x, yy, z, o) => {
      const u = MathUtils.clamp((z - BACK) / len, 0, 1);
      const hh = sample(P.h, P.t, u) || 0.01;
      skin(MathUtils.clamp((yy - sample(P.y!, P.t, u)) / hh, -1, 1), x, yy, z, o);
    },
    true,
  );
}

/**
 * A smooth arm / leg from a (round, radius r0) to b, where it flattens into a wide, thin wrist (half-width wristW,
 * half-height wristH) the same size as the palm, so the flat star hand placed at b carries straight on from it.
 * Coloured c0 → c1 along its length. The limbs run mostly sideways, so the flattening ends up horizontal, like the hand.
 */
function armLoft(a: V3, b: V3, r0: number, wristW: number, wristH: number, c0: number, c1: number) {
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _v.length();
  const P: Profile = {
    len,
    t: [0, 0.35, 0.7, 1],
    w: [r0, r0 * 0.8, wristW * 1.1, wristW],
    h: [r0, r0 * 0.72, wristH * 1.5, wristH],
  };
  const g = bodyGeometry(P, 16, 14);
  g.translate(0, 0, len / 2); // root at the origin, tip along +z
  const out = paint(g, (_x, _y, z, o) => o.setHex(c0).lerp(_c.setHex(c1), sm(z / len, 0.3, 1)), true);
  out.applyQuaternion(_q.setFromUnitVectors(FWD, _v.normalize()));
  out.translate(a[0], a[1], a[2]);
  return out;
}

/** a thin, pointed leaf along +z (length len, widest `w` a third of the way out, thickness `th`), pale root → coloured tip */
function leafGeometry(len: number, w: number, th: number, c0: number, c1: number) {
  const N = 14, M = 8; // along × across
  const shape = (u: number) => Math.pow(u, 0.55) * Math.pow(1 - u, 0.85);
  let peak = 0;
  for (let i = 0; i <= 40; i++) peak = Math.max(peak, shape(i / 40));
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const half = (w * shape(u)) / peak;
      _c.setHex(c0).lerp(new Color(c1), sm(u, 0.3, 0.95));
      for (let j = 0; j <= M; j++) {
        const v = (j / M) * 2 - 1;
        const bulge = th * (1 - v * v) * (half / w); // thickest down the middle, sharp at the edges
        pos.push(side * bulge, v * half, u * len);
        col.push(_c.r, _c.g, _c.b);
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = base + i * (M + 1) + j, b = a + M + 1;
        if (side > 0) idx.push(a, b, a + 1, a + 1, b, b + 1);
        else idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A flat star-shaped hand: `toes` pointed triangular fingers fanned out in front of a small round palm, lying in the
 * XZ plane with the fingers pointing toward +z. Slightly domed on top so it catches the light, thin at the edges.
 */
function starHand(toes: number, ro: number, ri: number, spread: number, th: number, color: number) {
  // outline, going round: finger tip, valley, finger tip, ... then an arc round the back of the palm
  const ring: [number, number][] = [];
  const step = spread / (toes - 1);
  for (let i = 0; i < toes; i++) {
    const a = -spread / 2 + i * step;
    ring.push([Math.sin(a) * ro, Math.cos(a) * ro]);
    if (i < toes - 1) {
      const m = a + step / 2;
      ring.push([Math.sin(m) * ri, Math.cos(m) * ri]);
    }
  }
  const back = 7;
  for (let i = 1; i < back; i++) {
    const a = spread / 2 + step * 0.35 + ((Math.PI * 2 - spread - step * 0.7) * i) / back;
    ring.push([Math.sin(a) * ri * 0.95, Math.cos(a) * ri * 0.95]);
  }
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  _c.setHex(color);
  const n = ring.length;
  // top face: centre raised, rim at 0; bottom face: a flatter dome underneath
  for (const [side, h] of [[1, th], [-1, th * 0.5]] as const) {
    const base = pos.length / 3;
    pos.push(0, side * h, 0);
    col.push(_c.r, _c.g, _c.b);
    for (const [x, z] of ring) {
      pos.push(x, 0, z);
      col.push(_c.r, _c.g, _c.b);
    }
    for (let i = 0; i < n; i++) {
      const a = base + 1 + i, b = base + 1 + ((i + 1) % n);
      // ring runs clockwise seen from above, so (centre, a, b) faces up
      if (side > 0) idx.push(base, a, b);
      else idx.push(base, b, a);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const mesh = (g: BufferGeometry[], mat: MeshStandardMaterial, parent: Object3D) => {
  const out: Mesh[] = [];
  for (const x of g) {
    const m = new Mesh(x.index ? x.toNonIndexed() : x, mat);
    m.frustumCulled = false;
    parent.add(m);
    out.push(m);
  }
  return out;
};

export function buildAxolotl(seed?: number, variant?: string): FishModel {
  const L = LOOKS[variant ?? ""] ?? LOOKS.wild;
  const sd = (seed ?? 0) % 997;
  const def = SPECIES.axolotl;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  // the leaves are thin sheets: draw both faces
  const gillMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, side: 2 });
  const root = new Group();
  const body = new Group();
  body.position.z = 0.265; // centre the model on its middle (nose 0.37 → tail tip -0.9) so it turns around it
  root.add(body);

  /** skin colour from vy (-1 belly .. 1 back) and the world position (for the mottling) */
  const skinAt = (vy: number, x: number, y: number, z: number, o: Color) => {
    o.setHex(L.body);
    if (L.spots > 0) {
      const cell = hash3(Math.floor(x * 22 + 50), Math.floor(y * 22 + 50) + sd, Math.floor(z * 22 + 50));
      o.lerp(_c.setHex(L.spot), sm(cell, 0.55, 0.8) * sm(vy, -0.2, 0.5) * L.spots);
    }
    o.lerp(_c.setHex(L.belly), sm(-vy, 0.0, 0.8) * 0.8);
  };
  /** the same for blobs, whose paint gets the unit-sphere position (y is already -1..1) */
  const skin = (x: number, y: number, z: number, o: Color) => skinAt(y, x * 0.15, y * 0.15, z * 0.15, o);

  // ---- head: round and a little flattened, a touch wider than the body
  const HC: V3 = [0, -0.005, 0.215], HR: V3 = [0.17, 0.122, 0.155];
  /** a point on the head's surface in direction n (unit-ish), pushed out by `out` */
  const onHead = (nx: number, ny: number, nz: number, out = 1): V3 => {
    const l = Math.hypot(nx, ny, nz);
    return [HC[0] + (HR[0] * nx * out) / l, HC[1] + (HR[1] * ny * out) / l, HC[2] + (HR[2] * nz * out) / l];
  };
  mesh([blob(HC, HR, skin, [0, 0, 0], [40, 26])], mat, body);

  // ---- body + tail: one seamless loft. Keep its rest shape so the tail can be bent each frame.
  const [trunk] = mesh([trunkLoft(skinAt)], mat, body);
  const tPos = trunk.geometry.getAttribute("position") as Float32BufferAttribute;
  const tNor = trunk.geometry.getAttribute("normal") as Float32BufferAttribute;
  const restPos = Float32Array.from(tPos.array as Float32Array);
  const restNor = Float32Array.from(tNor.array as Float32Array);

  // ---- eyes: small black dots on the sides of the head, set high and forward
  for (const s of [1, -1] as const) {
    mesh([blob(onHead(s * 0.8, 0.38, 0.5, 0.995), [0.009, 0.019, 0.019], 0x1c1c20, [0, 0, 0], [12, 10])], mat, body);
  }

  // ---- mouth: a thin dark line set into the face, curving up at the corners (flush, so it reads as a mouth)
  const mouth: BufferGeometry[] = [];
  let prev: V3 | null = null;
  for (let k = -10; k <= 10; k++) {
    const a = (k / 10) * 0.85; // swing round the head
    const e = -0.28 + 0.18 * (k / 10) ** 2; // corners lift
    const p = onHead(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), 0.993);
    const r = 0.0032 + 0.0032 * (1 - Math.abs(k / 10));
    if (prev) mouth.push(limb(prev, p, r, r, 0x6e2a32, 6));
    mouth.push(blob(p, [r, r, r], 0x6e2a32, [0, 0, 0], [6, 5])); // round joints, no gaps
    prev = p;
  }
  mesh(mouth, mat, body);

  // ---- gills: three thin pointed leaves per side, rooted just inside the head, fanned up / out / down-out and back
  const gills: { sw: Group; s: 1 | -1; k: number }[] = [];
  /** direction (out, up, back), roll (flat side faces the fan) and length per leaf: top, middle, bottom */
  const FAN: { d: V3; roll: number; len: number }[] = [
    { d: [0.45, 1.0, -0.55], roll: 1.25, len: 0.2 },
    { d: [1.0, 0.35, -0.5], roll: 0.6, len: 0.22 },
    { d: [1.0, -0.25, -0.45], roll: 0.1, len: 0.19 },
  ];
  for (const s of [1, -1] as const) {
    FAN.forEach(({ d: [dx, dy, dz], roll, len }, k) => {
      const g = new Group();
      const at = onHead(s * 0.9, 0.42 - k * 0.3, -0.3, 0.9);
      g.position.set(at[0], at[1], at[2]);
      g.rotation.order = "YXZ";
      g.rotation.set(-Math.asin(dy / Math.hypot(dx, dy, dz)), Math.atan2(s * dx, dz), s * roll);
      const sw = new Group();
      g.add(sw);
      const leaf = new Mesh(leafGeometry(len, 0.032, 0.006, L.gill, L.gillTip), gillMat);
      leaf.frustumCulled = false;
      sw.add(leaf);
      body.add(g);
      gills.push({ sw, s, k });
    });
  }

  // ---- short stubby legs at belly level, rooted inside the body: front pair right behind the head, hind pair mid-body.
  // Each is one smooth tapered capsule with a soft flat hand and four small pointed fingers.
  const legs: { g: Group; s: 1 | -1; hind: boolean }[] = [];
  for (const s of [1, -1] as const) {
    for (const hind of [false, true]) {
      const g = new Group();
      g.position.set(s * (hind ? 0.07 : 0.065), hind ? -0.12 : -0.1, hind ? -0.09 : 0.12);
      const end: V3 = hind ? [s * 0.1, -0.045, -0.03] : [s * 0.1, -0.055, 0.03];
      // the arm slims into a flat wrist thinner than the palm and ends just under the palm's centre, so its rounded
      // end is hidden inside the palm: no pinch, the hand just flares out of the wrist
      const r0: V3 = [-s * 0.02, 0.01, 0];
      const dl = Math.hypot(end[0] - r0[0], end[1] - r0[1], end[2] - r0[2]);
      const wristEnd: V3 = [end[0] + ((end[0] - r0[0]) / dl) * 0.006, end[1] - 0.004, end[2] + ((end[2] - r0[2]) / dl) * 0.006];
      const parts: BufferGeometry[] = [armLoft(r0, wristEnd, 0.03, 0.014, 0.0055, L.body, L.belly)];
      // a flat star hand: four fingers in front, five toes behind, fanned out and forward (front) / back (hind)
      const hand = starHand(hind ? 5 : 4, 0.05, 0.024, hind ? 2.5 : 2.3, 0.011, L.belly);
      hand.rotateX(0.18); // tip the fingers down a touch, onto the gravel
      hand.rotateY(Math.atan2(s * 0.1, hind ? -0.07 : 0.07));
      hand.translate(end[0], end[1] - 0.002, end[2]);
      parts.push(hand);
      mesh(parts, mat, g);
      body.add(g);
      legs.push({ g, s, hind });
    }
  }

  // ---- animation ------------------------------------------------------------------------------------------------
  // `move` is the swim speed. A wave travels from the hips to the tail tip, bigger and quicker the faster it goes; the
  // head counter-sways a little; legs paddle while pottering and fold back against the body when swimming fast.
  let t = Math.random() * 10, phase = Math.random() * 6;
  let swim = 0; // eased 0..1 swim amount
  let flick = 0;
  const wave = (z: number, amp: number) => {
    if (z >= TAIL_Z0) return 0;
    const d = TAIL_Z0 - z, u = d / TAIL_LEN;
    return amp * Math.pow(u, 1.5) * Math.sin(phase - d * 7);
  };
  const animate = (dt: number, move: number) => {
    t += dt;
    const sp = Math.min(1.5, Math.max(0, move));
    swim += (sm(sp, 0.15, 0.7) - swim) * Math.min(1, dt * 3);
    phase += dt * (2.2 + sp * 6);
    const amp = 0.035 + 0.075 * swim + 0.02 * Math.min(1, sp);

    // bend the tail: shift each vertex sideways by the wave and turn its normal to match the slope
    const p = tPos.array as Float32Array, n = tNor.array as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      const z = restPos[i + 2];
      if (z >= TAIL_Z0) continue;
      const off = wave(z, amp);
      const slope = (wave(z + 0.004, amp) - wave(z - 0.004, amp)) / 0.008;
      const c = 1 / Math.sqrt(1 + slope * slope), s = slope * c; // cos / sin of the bend angle
      p[i] = restPos[i] + off;
      const nx = restNor[i], nz = restNor[i + 2];
      n[i] = nx * c + nz * s;
      n[i + 2] = -nx * s + nz * c;
    }
    tPos.needsUpdate = true;
    tNor.needsUpdate = true;
    body.rotation.y = -Math.sin(phase) * (0.02 + 0.03 * swim); // the head counters the tail a touch

    // mood: stressed or sick, the gills curl forward and barely move; excited, they flick quickly
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    flick += dt * 11 * hi;
    // the gills have their own material: keep their health and stress tint in step with the skin
    gillMat.color.copy(mat.color);
    gillMat.emissive.copy(mat.emissive);
    for (const { sw, s, k } of gills) {
      sw.rotation.x = Math.sin(t * 2.4 + k * 0.9 + (s > 0 ? 0 : 1.7)) * (0.1 + 0.05 * swim) * (1 - 0.7 * low) + Math.sin(flick + k) * 0.22 * hi;
      sw.rotation.y = Math.sin(t * 1.9 + k * 1.3 + s) * 0.08 - s * 0.7 * low;
    }
    for (const { g, s, hind } of legs) {
      const paddle = Math.sin(t * (2.2 + sp * 2) + (hind ? Math.PI : 0) + (s > 0 ? 0 : Math.PI * 0.5)) * 0.35 * (1 - swim);
      g.rotation.y = s * (swim * (hind ? 1.0 : 1.15) + paddle); // fold back along the body when swimming
      g.rotation.z = s * swim * 0.25;
    }
  };

  const sc = def.size * BASE_FISH_SCALE * sizeFromSeed(seed ?? 0);
  root.scale.setScalar(sc);
  const u = (v = 0) => ({ value: v });
  const uniforms: FishUniforms = { uPhase: u(), uAmp: u(), uPec: u(), uZ0: u(), uZ1: u(), uK: u(), uEA: u(), uWave: u(), uBend: u(), uClamp: u(), uFlare: u() };
  animate(0, 0);
  return {
    root,
    body,
    material: mat,
    uniforms,
    length: 0.6 * sc,
    total: 1.27 * sc,
    noseZ: 0.635 * sc,
    radius: 0.42 * sc,
    up: 0.3 * sc,
    down: 0.2 * sc,
    animate,
  };
}
