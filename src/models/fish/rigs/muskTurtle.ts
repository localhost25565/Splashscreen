// Musk turtle (Sternotherus), built from how the real animal looks:
//  · a small, high-domed, oval shell 
//  · a pointed head with a beaky snout, small eyes and two pale stripes on each side of the face
//  · a long-ish neck and sturdy legs with webbed, clawed feet: it walks the bottom more than it swims
//  · a short, stubby tail and a small, narrow, pale plastron (belly shell)
// The head and legs are separate pivots that animate() poses: legs walk in diagonal pairs and the head sways.
import { Color, Group, MathUtils, MeshStandardMaterial, Mesh, type BufferGeometry } from "three";
import { BASE_FISH_SCALE, SPECIES, sizeFromSeed } from "../../../config";
import { blob, combine, hash3, limb, type V3 } from "../../critters/kit";
import type { FishModel } from "..";
import type { FishUniforms } from "../swimMaterial";

const sm = MathUtils.smoothstep;
const _c = new Color();

interface Look {
  shell: number;
  /** darker streaks and blotches on the shell */
  mark: number;
  skin: number;
  belly: number;
  /** the pale stripes on the face and neck */
  stripe: number;
  /** head size multiplier */
  head: number;
  /** shell blotches 0..1 */
  blotch: number;
}

const LOOKS: Record<string, Look> = {
  common: { shell: 0x5a5236, mark: 0x2c2a1a, skin: 0x6e6a58, belly: 0xd8c690, stripe: 0xe8e2c8, head: 1, blotch: 0.5 },
};

const SHELL_LEN = 0.6;

export function buildMuskTurtle(seed?: number): FishModel {
  const sd = (seed ?? 0) % 997;
  const look = LOOKS.common;
  const def = SPECIES.musk;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 });
  const root = new Group();
  const body = new Group();
  root.add(body);
  const put = (parts: BufferGeometry[], parent: Group) => {
    const m = new Mesh(combine(parts), mat);
    m.frustumCulled = false;
    parent.add(m);
  };

  // ---- shell: a smooth oval dome (musk turtles have no keel) with a scute grid of dark seams, algae-dark blotches,
  // a pale marginal rim and a pale narrow plastron under it
  const seam = (v: number, w: number) => 1 - sm(Math.abs(v), 0, w);
  const shell = blob([0, 0.08, -0.01], [0.155, 0.125, 0.31], (x, y, z, o) => {
    o.setHex(look.shell);
    const n = hash3(Math.floor((x + 1) * 5) + sd, Math.floor((z + 1) * 6), Math.floor((y + 1) * 3));
    o.lerp(_c.setHex(look.mark), look.blotch * sm(n, 0.4, 0.9) * sm(y, 0.05, 0.5));
    // vertebral and pleural scutes: seams across the shell every ~0.4 of its length, and along its sides
    const across = Math.max(seam(z + 0.62, 0.09), seam(z + 0.21, 0.09), seam(z - 0.21, 0.09), seam(z - 0.62, 0.09));
    const along = Math.max(seam(Math.abs(x) - 0.4, 0.09));
    o.lerp(_c.setHex(look.mark), 0.8 * Math.max(across, along) * sm(y, 0.12, 0.45));
    o.lerp(_c.setHex(look.mark), 0.35 * sm(Math.abs(Math.sin(z * 14 + x * 4)), 0.9, 1) * sm(y, 0.1, 0.7)); // growth rings
    o.lerp(_c.setHex(look.belly), sm(-y, 0.0, 0.3) * 0.55); // pale marginal scutes along the rim
    o.lerp(_c.setHex(look.belly), sm(-y, 0.25, 0.5) * 0.4);
  }, [0, 0, 0], [24, 16]);
  const plastron = blob([0, 0.012, 0], [0.11, 0.02, 0.21], look.belly, [0, 0, 0], [12, 6]);
  const parts: BufferGeometry[] = [shell, plastron];
  put(parts, body);

  // ---- head and neck on one pivot, so it can sway and poke out
  const head = new Group();
  head.position.set(0, 0.07, 0.27);
  const hs = look.head;
  const face: BufferGeometry[] = [
    limb([0, -0.008, -0.02], [0, 0.0, 0.1], 0.046, 0.04, look.skin, 8), // thick neck
    blob([0, 0.0, 0.02], [0.047, 0.04, 0.05], look.skin, [0, 0, 0], [10, 8]), // soft skin where the neck meets the shell
    blob([0, 0.012, 0.14], [0.052 * hs, 0.042 * hs, 0.075 * hs], (x, y, z, o) => {
      o.setHex(look.skin);
      // two pale stripes down each side of the face: one above the eye, one below it, fading toward the neck
      const side = sm(Math.abs(x), 0.35, 0.7);
      const fade = sm(z, -0.7, 0.2);
      o.lerp(_c.setHex(look.stripe), side * fade * Math.max(1 - sm(Math.abs(y - 0.42), 0, 0.17), 1 - sm(Math.abs(y + 0.18), 0, 0.14)));
      o.lerp(_c.setHex(look.belly), sm(-y, 0.45, 0.85) * 0.8);
    }, [0, 0, 0], [20, 14]), // head
    blob([0, 0.0, 0.205], [0.03, 0.022, 0.042], look.skin, [0, 0, 0], [10, 7]), // beaky snout
    blob([0, -0.016, 0.172], [0.03, 0.01, 0.045], look.belly, [0, 0, 0], [8, 5]), // pale chin / jaw
    blob([0, 0.019, 0.238], [0.0075, 0.0075, 0.007], look.mark, [0, 0, 0], [4, 3]), // nostril
  ];
  for (const s of [1, -1] as const) {
    face.push(blob([s * 0.044 * hs, 0.026 * hs, 0.17], [0.013, 0.013, 0.013], 0x14110a, [0, 0, 0], [7, 6])); // eye
    face.push(blob([s * 0.0475 * hs, 0.031 * hs, 0.175], [0.0035, 0.0035, 0.0035], 0xffffff, [0, 0, 0], [3, 3])); // glint
    // barbels under the chin
    face.push(limb([s * 0.01, -0.024, 0.19], [s * 0.012, -0.04, 0.186], 0.0035, 0.0025, look.stripe, 3));
  }
  put(face, head);
  body.add(head);

  // ---- four legs on pivots at the shell rim, each a thick limb ending in a webbed, clawed foot
  const legs: { g: Group; s: 1 | -1; front: boolean }[] = [];
  for (const front of [true, false]) {
    for (const s of [1, -1] as const) {
      const g = new Group();
      g.position.set(s * 0.115, 0.045, front ? 0.15 : -0.17);
      const reach: V3 = [s * 0.055, -0.045, front ? 0.045 : -0.04];
      const fz = reach[2] + (front ? 0.02 : -0.008);
      const parts: BufferGeometry[] = [
        blob([s * 0.02, -0.008, 0], [0.045, 0.034, 0.05], look.skin, [0, 0, 0], [10, 7]), // meaty thigh
        limb([s * 0.012, -0.004, 0], reach, 0.036, 0.026, look.skin, 7),
        blob([reach[0] + s * 0.004, reach[1] - 0.01, fz], [0.034, 0.011, 0.045], look.skin, [0, s * 0.35, 0], [9, 6]), // webbed foot
      ];
      for (let k = -1; k <= 1; k++) parts.push(blob([reach[0] + s * 0.01 + k * 0.011 * s, reach[1] - 0.013, reach[2] + (front ? 0.062 : 0.032)], [0.0055, 0.0055, 0.013], look.stripe, [0, 0, 0], [4, 3])); // claws
      put(parts, g);
      body.add(g);
      legs.push({ g, s, front });
    }
  }

  // ---- short stubby tail
  const tail = new Group();
  tail.position.set(0, 0.035, -0.28);
  put([blob([0, 0, -0.03], [0.024, 0.02, 0.045], look.skin, [0, 0, 0], [8, 6]), limb([0, 0, -0.04], [0, -0.008, -0.1], 0.02, 0.005, look.skin, 5)], tail);
  body.add(tail);

  // ---- animation: `move` is how fast it goes (0 = still). Legs walk in diagonal pairs, the head sways and pokes out.
  let t = Math.random() * 10;
  let phase = 0;
  const animate = (dt: number, move: number) => {
    t += dt;
    const sp = Math.min(1, Math.max(0, move));
    phase += dt * (1.2 + sp * 5);
    const amt = sm(sp, 0.02, 0.35);
    for (const { g, s, front } of legs) {
      const diag = (front ? 0 : Math.PI) + (s > 0 ? 0 : Math.PI);
      const w = Math.sin(phase + diag);
      const idle = Math.sin(t * 1.3 + diag) * 0.07; // resting paddling
      g.rotation.y = s * -(0.1 + (w * 0.5 * amt + idle));
      g.rotation.z = s * (0.05 + Math.max(0, Math.cos(phase + diag)) * 0.3 * amt);
    }
    head.rotation.y = Math.sin(t * 0.8) * 0.14 + Math.sin(phase * 0.5) * 0.12 * amt;
    head.rotation.x = -0.05 + Math.sin(t * 0.55) * 0.05 - 0.12 * amt;
    head.position.z = 0.27 + (0.03 + Math.sin(t * 0.55) * 0.012) * (0.5 + amt * 0.5);
    tail.rotation.y = Math.sin(phase * 0.5) * 0.3 * amt;
  };

  const s = def.size * BASE_FISH_SCALE * sizeFromSeed(seed ?? 0);
  root.scale.setScalar(s);
  const u = (v = 0) => ({ value: v });
  const uniforms: FishUniforms = { uPhase: u(), uAmp: u(), uPec: u(), uZ0: u(), uZ1: u(), uK: u(), uEA: u(), uWave: u(), uBend: u() };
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
    up: 0.2 * s,
    down: 0.09 * s,
    animate,
  };
}
