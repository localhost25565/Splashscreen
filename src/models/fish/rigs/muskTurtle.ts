// Musk turtle (Sternotherus odoratus), modelled from photographs of an adult:
//  · a high, smooth, dark brown dome, highest toward the back, with grooved plates and a rim of small marginal scutes
//  · a long neck and a big wedge head carried up, with a pointed snout
//  · two thin yellow stripes down each side of the face (above and below a yellow-ringed eye) and chin barbels
//  · sturdy, elbowed legs with broad feet and long curved claws, a small pale plastron and a stubby tail
// The head and legs are separate pivots that animate() poses: legs walk in diagonal pairs and the head sways.
import { BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, Mesh, MeshStandardMaterial, TorusGeometry } from "three";
import { BASE_FISH_SCALE, SPECIES, sizeFromSeed } from "../../../config";
import { blob, combine, hash3, limb, tube, type V3 } from "../../critters/kit";
import { paint } from "../../geo";
import type { FishModel } from "..";
import { bodyGeometry, sample, type Profile } from "../kit";
import type { FishUniforms } from "../swimMaterial";

const sm = MathUtils.smoothstep;
const _c = new Color();

const LOOK = {
  shell: 0x41342a,
  /** warm rubbed patches and the dark grooves between the plates */
  warm: 0x59402f,
  seam: 0x1b130e,
  skin: 0x39322b,
  skinDark: 0x211c18,
  stripe: 0xd9cf72,
  belly: 0x6e5a38,
  claw: 0x9a765c,
};

const SHELL_LEN = 0.6;
/** shell half-width, half-length, dome height, rim height and centre along z */
const HW = 0.205, HL = 0.31, HIGH = 0.182, RIM = 0.058, CZ = -0.02;
/** height of the flat underside */
const BELLY_Y = 0.012;

/** value noise, for soft mottling */
function noise(x: number, y: number, z: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - ix), v = f(y - iy), w = f(z - iz);
  const at = (a: number, b: number, c: number) => hash3(ix + a, iy + b, iz + c);
  const l = MathUtils.lerp;
  return l(l(l(at(0, 0, 0), at(1, 0, 0), u), l(at(0, 1, 0), at(1, 1, 0), u), v), l(l(at(0, 0, 1), at(1, 0, 1), u), l(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

/** how close a point of the shell (seen from above, -1..1) is to a groove between two plates, 0..1 */
function groove(px: number, pz: number, rho: number, angle: number) {
  const line = (d: number, width = 0.028) => 1 - sm(Math.abs(d), width * 0.35, width);
  // the ring of small marginal scutes round the edge
  if (rho > 0.84) {
    const step = (Math.PI * 2) / 22;
    const a = ((angle % step) + step) % step;
    return Math.max(line(rho - 0.85), line(Math.min(a, step - a) * rho, 0.022));
  }
  // five plates down the back (hexagons) with four on each side
  const ax = Math.abs(px);
  const column = 0.3 + 0.07 * Math.cos((pz / 0.4) * Math.PI * 2);
  let g = line(ax - column);
  const cross = ax < column ? [0.56, 0.18, -0.2, -0.58] : [0.4, 0.0, -0.42];
  for (const at of cross) g = Math.max(g, line(pz - at - (ax < column ? 0 : (ax - column) * 0.18)));
  return Math.max(g, line(rho - 0.85));
}

/**
 * The whole shell as one closed surface: the dome with its plates pressed in, round the rim, and back underneath to
 * the pale belly plate. Closed, so there is nothing to see through from any angle.
 */
function carapace(sd: number) {
  const around = 120, over = 46, under = 20;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let r = 0; r <= over + under; r++) {
    for (let a = 0; a < around; a++) {
      const angle = (a / around) * Math.PI * 2;
      const down = r > over ? (r - over) / under : 0;
      const rho = r > over ? Math.max(0.002, 1 - down) : Math.max(0.002, Math.sin((r / over) * (Math.PI / 2)));
      const px = Math.sin(angle) * rho, pz = Math.cos(angle) * rho;
      const g = down ? 0 : groove(px, pz, rho, angle);
      const dome = Math.pow(Math.max(0, 1 - Math.pow(rho, 2.3)), 0.6) * (1 - 0.14 * pz);
      // the front of the rim lifts to let the neck out, and the edge flares a touch behind
      const edge = RIM + 0.028 * Math.pow(Math.max(0, Math.cos(angle)), 6);
      const flare = 1 + 0.035 * sm(rho, 0.86, 1) * (down ? 0 : 1);
      const top = edge * sm(rho, 0.4, 1) + RIM * (1 - sm(rho, 0.4, 1)) + HIGH * dome - 0.006 * g;
      const y = down ? MathUtils.lerp(edge, BELLY_Y, sm(down, 0, 0.35)) : top;
      // a little narrower at the front than at the back
      const x = px * HW * (down ? 1 + 0.035 * (1 - sm(down, 0, 0.12)) : flare) * (1 - 0.1 * Math.max(0, pz));
      const z = CZ + pz * HL * (down ? 1 + 0.035 * (1 - sm(down, 0, 0.12)) : flare);
      pos.push(x, y, z);
      _c.setHex(LOOK.shell).lerp(new Color(LOOK.warm), sm(noise(x * 13 + sd, y * 13, z * 13), 0.45, 0.8) * 0.75);
      _c.multiplyScalar(0.86 + 0.28 * noise(x * 55, y * 55 + sd, z * 55));
      _c.lerp(new Color(LOOK.seam), g * 0.7);
      if (down) {
        // underneath: the rim, then dark skin, then the plastron with a seam down its middle and across
        _c.lerp(new Color(LOOK.skinDark), sm(down, 0.06, 0.16));
        const plate = 1 - sm(Math.hypot(px / 0.56, pz / 0.76), 0.88, 1);
        const seam = Math.max(1 - sm(Math.abs(px), 0.008, 0.022), 1 - sm(Math.abs(Math.abs(pz) - 0.3), 0.008, 0.022));
        _c.lerp(new Color(LOOK.belly).multiplyScalar(0.85 + 0.3 * noise(x * 40 + sd, 0, z * 40)).lerp(new Color(LOOK.seam), seam * 0.7), plate);
      }
      col.push(_c.r, _c.g, _c.b);
    }
  }
  for (let r = 0; r < over + under; r++)
    for (let a = 0; a < around; a++) {
      const i = r * around + a, j = r * around + ((a + 1) % around);
      idx.push(i, i + around, j + around, i, j + around, j);
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Neck and head in one loft, from a narrow root deep inside the shell (so no end of it ever shows) to the snout.
 * `u` below measures along the part that shows: 0 where the neck leaves the shell, 1 at the snout tip.
 */
const NECK: Profile = {
  len: 0.42,
  t: [0, 0.19, 0.381, 0.483, 0.631, 0.75, 0.852, 0.926, 1],
  w: [0.025, 0.055, 0.07, 0.062, 0.063, 0.06, 0.044, 0.027, 0.013],
  h: [0.02, 0.036, 0.052, 0.055, 0.058, 0.056, 0.043, 0.029, 0.015],
  y: [0.002, -0.002, -0.006, -0.002, 0.019, 0.034, 0.037, 0.041, 0.047],
};
/** the loft's z range inside the head pivot */
const NECK_Z0 = -0.2;
/** z of a point `u` along the showing part, and where that is on the loft (0..1) */
const neckZ = (u: number) => -0.09 + u * 0.31;
const neckT = (z: number) => MathUtils.clamp((z - NECK_Z0) / NECK.len, 0, 1);

function neckAndHead(sd: number) {
  const g = bodyGeometry(NECK, 150, 90);
  g.translate(0, 0, NECK.len / 2 + NECK_Z0);
  return paint(
    g,
    (x, y, z, o) => {
      const k = neckT(z);
      const t = MathUtils.clamp((z - neckZ(0)) / 0.31, 0, 1);
      const hh = sample(NECK.h, NECK.t, k) || 0.01;
      const vy = MathUtils.clamp((y - sample(NECK.y!, NECK.t, k)) / hh, -1, 1);
      o.setHex(LOOK.skin).lerp(_c.setHex(LOOK.skinDark), sm(vy, 0.2, 0.9) * 0.8);
      o.multiplyScalar(0.85 + 0.3 * noise(x * 120 + sd, y * 120, z * 120));
      const side = sm(Math.abs(x) / (sample(NECK.w, NECK.t, k) || 0.01), 0.3, 0.6);
      // upper stripe: snout, over the eye, back along the neck
      const upper = 0.66 - 0.34 * sm(0.74 - t, 0, 0.4);
      // lower stripe: snout, under the eye, along the jaw and down the neck
      const lower = 0.04 - 0.4 * sm(0.78 - t, 0, 0.35);
      const stripe = (at: number, w: number) => 1 - sm(Math.abs(vy - at), w * 0.5, w);
      o.lerp(_c.setHex(LOOK.stripe), side * Math.max(stripe(upper, 0.085), stripe(lower, 0.075)) * sm(t, 0.12, 0.5));
      // freckles on the throat
      if (vy < -0.3 && hash3(Math.floor(x * 170), Math.floor(y * 170), Math.floor(z * 170) + sd) > 0.95) o.lerp(_c.setHex(0xa8a488), 0.4);
      // the mouth: a dark line that turns down at the back
      const mouth = -0.34 - 0.22 * sm(0.74 - t, 0, 0.1);
      if (t > 0.66) o.lerp(_c.setHex(0x0e0b09), (1 - sm(Math.abs(vy - mouth), 0.035, 0.09)) * 0.9);
    },
    true,
  );
}

export function buildMuskTurtle(seed?: number): FishModel {
  const sd = (seed ?? 0) % 997;
  const def = SPECIES.musk;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0 });
  const root = new Group();
  const body = new Group();
  root.add(body);
  const put = (parts: BufferGeometry[], parent: Group) => {
    const m = new Mesh(combine(parts), mat);
    m.frustumCulled = false;
    parent.add(m);
  };
  /** mottled dark skin for blobs and legs */
  const skin = (x: number, y: number, z: number, o: Color) => {
    o.setHex(LOOK.skin).lerp(_c.setHex(LOOK.skinDark), noise(x * 6 + sd, y * 6, z * 6));
  };

  // ---- shell and belly, one closed shape
  put([carapace(sd)], body);

  // ---- head and neck on one pivot, so it can sway and poke out
  const head = new Group();
  head.position.set(0, 0.07, 0.27);
  const face: BufferGeometry[] = [neckAndHead(sd)];
  const at = (u: number) => {
    const z = neckZ(u), k = neckT(z);
    return { z, y: sample(NECK.y!, NECK.t, k), w: sample(NECK.w, NECK.t, k), h: sample(NECK.h, NECK.t, k) };
  };
  const eye = at(0.76);
  for (const s of [1, -1] as const) {
    const c: V3 = [s * eye.w * 0.82, eye.y + eye.h * 0.34, eye.z];
    face.push(blob(c, [0.0135, 0.0155, 0.0155], LOOK.stripe, [0, 0, 0], [9, 7]));
    face.push(blob([c[0] + s * 0.0085, c[1], c[2] + 0.001], [0.0065, 0.0085, 0.0085], 0x0c0a07, [0, 0, 0], [7, 5]));
    face.push(blob([c[0] + s * 0.0145, c[1] + 0.004, c[2] + 0.004], [0.0023, 0.0023, 0.0023], 0xffffff, [0, 0, 0], [4, 3]));
    // the heavy lid round the eye
    const lid = paint(new TorusGeometry(0.0158, 0.0045, 8, 20), (_x, _y, _z, o) => o.setHex(LOOK.skinDark), true);
    lid.rotateY(Math.PI / 2 + s * 0.22);
    lid.translate(c[0] + s * 0.005, c[1], c[2]);
    face.push(lid);
    // nostrils at the tip of the snout, barbels under the chin
    const tip = at(0.99);
    face.push(blob([s * 0.0055, tip.y + 0.005, tip.z + 0.004], [0.0035, 0.0035, 0.003], 0x050403, [0, 0, 0], [5, 4]));
    const chin = at(0.8);
    face.push(blob([s * 0.009, chin.y - chin.h * 0.96, chin.z], [0.0035, 0.005, 0.0035], 0x8a8266, [0, 0, 0], [5, 4]));
  }
  put(face, head);
  body.add(head);

  // ---- four legs on pivots under the rim: out to the elbow, down to a broad foot with long curved claws
  const legs: { g: Group; s: 1 | -1; front: boolean }[] = [];
  for (const front of [true, false]) {
    for (const s of [1, -1] as const) {
      const g = new Group();
      g.position.set(s * 0.115, 0.056, front ? 0.15 : -0.17);
      const dir = front ? 1 : -1;
      const elbow: V3 = [s * 0.082, -0.023, 0.022 * dir + (front ? -0.008 : 0.004)];
      const wrist: V3 = [s * 0.092, -0.083, 0.05 * dir];
      const parts: BufferGeometry[] = [
        // each leg starts exactly on its pivot (as the shrimp's do), so the root stays put however it swings and
        // can never poke out through the belly
        ...tube([[0, 0, 0], [s * 0.042, -0.006, 0.006 * dir], elbow], 0.031, 0.032, LOOK.skin, 8),
        blob([0, 0, 0], [0.031, 0.031, 0.031], skin, [0, 0, 0], [12, 9]),
        ...tube([elbow, [s * 0.096, -0.056, 0.04 * dir], wrist], 0.033, 0.025, LOOK.skin, 8),
      ];
      // toes fan forward and out, resting on the ground
      const heading = s * (front ? 0.45 : 0.85);
      const foot: V3 = [wrist[0] + Math.sin(heading) * 0.016, -0.09, wrist[2] + Math.cos(heading) * 0.016];
      parts.push(blob(foot, [0.034, 0.014, 0.036], skin, [0, heading, 0], [12, 8]));
      for (let k = -2; k <= 2; k++) {
        const a = heading + k * 0.36;
        const dx = Math.sin(a), dz = Math.cos(a);
        const knuckle: V3 = [foot[0] + dx * 0.042, -0.092, foot[2] + dz * 0.042];
        const bend: V3 = [foot[0] + dx * 0.056, -0.092, foot[2] + dz * 0.056];
        const claw: V3 = [foot[0] + dx * 0.067, -0.101, foot[2] + dz * 0.067];
        parts.push(...tube([foot, knuckle], 0.011, 0.007, LOOK.skin, 5));
        parts.push(limb(knuckle, bend, 0.005, 0.0036, LOOK.claw, 5), limb(bend, claw, 0.0036, 0.0006, LOOK.claw, 5));
      }
      put(parts, g);
      body.add(g);
      legs.push({ g, s, front });
    }
  }

  // ---- short stubby tail
  const tail = new Group();
  tail.position.set(0, 0.042, -0.3);
  put(tube([[0, 0.004, 0.03], [0, -0.002, -0.035], [0, -0.012, -0.075]], 0.022, 0.005, LOOK.skin, 6), tail);
  body.add(tail);

  // ---- animation: `move` is how fast it goes (0 = still). Legs walk in diagonal pairs, the head sways and pokes out.
  let t = Math.random() * 10;
  let phase = 0;
  let afloat = 0; // eased 0..1: off the bottom and paddling
  const animate = (dt: number, move: number, swim = 0) => {
    t += dt;
    const sp = Math.min(1, Math.max(0, move));
    afloat += (swim - afloat) * Math.min(1, dt * 2.5);
    // paddle strokes in open water are quicker than steps, and it keeps sculling gently while it floats
    phase += dt * MathUtils.lerp(1.2 + sp * 5, 2.2 + sp * 6, afloat);
    // mood: stressed or sick, head, legs and tail draw into the shell; excited, it stretches its neck out
    const low = uniforms.uClamp.value, hi = uniforms.uFlare.value;
    const amt = sm(sp, 0.02, 0.35);
    for (const { g, s, front } of legs) {
      g.scale.setScalar(1 - 0.4 * low);
      g.position.x = s * (0.115 - 0.035 * low);
      const diag = (front ? 0 : Math.PI) + (s > 0 ? 0 : Math.PI);
      const w = Math.sin(phase + diag);
      const idle = Math.sin(t * 1.3 + diag) * 0.07; // resting paddling
      // swimming: each webbed foot pushes right back, then comes forward lifted and tucked
      const power = 0.25 + 0.75 * sp;
      const sweep = 0.25 + w * 0.8 * power;
      const lift = 0.2 + Math.max(0, -Math.cos(phase + diag)) * 0.55 * power;
      g.rotation.y = s * MathUtils.lerp(-(0.1 + (w * 0.5 * amt + idle)), sweep, afloat);
      g.rotation.z = s * MathUtils.lerp(0.05 + Math.max(0, Math.cos(phase + diag)) * 0.3 * amt, lift, afloat);
    }
    head.rotation.y = Math.sin(t * 0.8) * 0.14 + Math.sin(phase * 0.5) * 0.12 * amt;
    head.rotation.x = -0.05 + Math.sin(t * 0.55) * 0.03 - 0.07 * amt - 0.08 * hi;
    head.position.z = 0.27 + (0.03 + Math.sin(t * 0.55) * 0.012) * (0.5 + amt * 0.5) * (1 - low) - 0.16 * low + 0.04 * hi + 0.025 * afloat * (1 - low);
    tail.scale.setScalar(1 - 0.5 * low);
    tail.rotation.y = Math.sin(phase * 0.5) * 0.3 * Math.max(amt, afloat);
  };

  const s = def.size * BASE_FISH_SCALE * sizeFromSeed(seed ?? 0);
  root.scale.setScalar(s);
  const u = (v = 0) => ({ value: v });
  const uniforms: FishUniforms = { uPhase: u(), uAmp: u(), uPec: u(), uZ0: u(), uZ1: u(), uK: u(), uEA: u(), uWave: u(), uBend: u(), uClamp: u(), uFlare: u() };
  animate(0, 0);
  return {
    root,
    body,
    material: mat,
    uniforms,
    length: SHELL_LEN * s,
    total: (SHELL_LEN + 0.2) * s,
    noseZ: 0.46 * s,
    radius: 0.3 * s,
    up: 0.24 * s,
    down: 0.09 * s,
    animate,
  };
}
