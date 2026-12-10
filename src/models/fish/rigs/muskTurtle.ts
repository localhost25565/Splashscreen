// Musk turtle (Sternotherus), built from how the real animal looks:
//  · a small, high-domed, oval shell (the razorback's is keeled, with a ridge down the middle)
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
  keel: boolean;
  /** head size multiplier */
  head: number;
  /** shell blotches 0..1 */
  blotch: number;
  /** pale neck stripes, bolder */
  neckStripes: boolean;
}

const LOOKS: Record<string, Look> = {
  common: { shell: 0x5a5236, mark: 0x2c2a1a, skin: 0x6e6a58, belly: 0xd8c690, stripe: 0xe8e2c8, keel: false, head: 1, blotch: 0.5, neckStripes: false },
  razorback: { shell: 0x6a5a3a, mark: 0x35301e, skin: 0x77705a, belly: 0xe0cf9a, stripe: 0xe6dfc0, keel: true, head: 1, blotch: 0.35, neckStripes: false },
  loggerhead: { shell: 0x4a4a38, mark: 0x1e1e16, skin: 0x5a5a4a, belly: 0xc9b98a, stripe: 0xd8d2b6, keel: true, head: 1.3, blotch: 0.8, neckStripes: false },
  striped: { shell: 0x5c5438, mark: 0x2a2818, skin: 0x625e4c, belly: 0xd8c690, stripe: 0xf4efd2, keel: false, head: 1.05, blotch: 0.4, neckStripes: true },
};

const SHELL_LEN = 0.6;

export function buildMuskTurtle(seed?: number, variant?: string): FishModel {
  const sd = (seed ?? 0) % 997;
  const look = LOOKS[variant ?? ""] ?? LOOKS.common;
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

  // ---- shell: a high dome with darker blotches and growth-ring streaks, and a pale narrow plastron under it
  const shell = blob([0, 0.085, -0.01], [0.2, 0.13, 0.3], (x, y, z, o) => {
    o.setHex(look.shell);
    const n = hash3(Math.floor((x + 1) * 5) + sd, Math.floor((z + 1) * 6), Math.floor((y + 1) * 3));
    o.lerp(_c.setHex(look.mark), look.blotch * sm(n, 0.45, 0.9) * sm(y, 0.1, 0.5));
    o.lerp(_c.setHex(look.mark), 0.25 * sm(Math.abs(Math.sin(z * 18 + x * 3)), 0.8, 1) * sm(y, 0, 0.6)); // scute seams
    o.lerp(_c.setHex(look.belly), sm(-y, 0.1, 0.45) * 0.9); // the rim and underside blend to the plastron
  }, [0, 0, 0], [18, 12]);
  const plastron = blob([0, 0.012, 0], [0.12, 0.022, 0.2], look.belly, [0, 0, 0], [12, 6]);
  const parts: BufferGeometry[] = [shell, plastron];
  if (look.keel) {
    // razorback: a ridge down the middle of the shell
    for (let i = 0; i < 7; i++) {
      const z = -0.2 + i * 0.065;
      const top = 0.085 + 0.13 * Math.sqrt(Math.max(0, 1 - ((z + 0.01) / 0.3) ** 2));
      parts.push(blob([0, top - 0.006, z], [0.02, 0.026, 0.05], look.mark, [0, 0, 0], [6, 5]));
    }
  }
  put(parts, body);

  // ---- head and neck on one pivot, so it can sway and poke out
  const head = new Group();
  head.position.set(0, 0.07, 0.27);
  const hs = look.head;
  const face: BufferGeometry[] = [
    limb([0, -0.005, 0], [0, 0.005, 0.1], 0.04, 0.036, look.skin, 7), // neck
    blob([0, 0.01, 0.14], [0.05 * hs, 0.04 * hs, 0.07 * hs], look.skin, [0, 0, 0], [12, 9]), // head
    blob([0, -0.004, 0.2], [0.026, 0.02, 0.04], look.skin, [0, 0, 0], [8, 6]), // beaky snout
    blob([0, 0.033, 0.2], [0.008, 0.008, 0.01], look.mark, [0, 0, 0], [4, 3]), // nostril
  ];
  for (const s of [1, -1] as const) {
    face.push(blob([s * 0.039 * hs, 0.026 * hs, 0.165], [0.011, 0.011, 0.011], 0x14110a, [0, 0, 0], [6, 5]));
    face.push(blob([s * 0.0405 * hs, 0.029 * hs, 0.168], [0.003, 0.003, 0.003], 0xffffff, [0, 0, 0], [3, 3]));
    // two pale stripes down each side of the face: one above the eye, one below it
    face.push(limb([s * 0.041 * hs, 0.03 * hs, 0.17], [s * 0.046 * hs, 0.026 * hs, 0.09], 0.005, 0.008, look.stripe, 4));
    face.push(limb([s * 0.03, -0.012, 0.18], [s * 0.042 * hs, -0.006, 0.09], 0.004, 0.007, look.stripe, 4));
    if (look.neckStripes) {
      face.push(limb([s * 0.038 * hs, 0.02 * hs, 0.09], [s * 0.036, 0.008, 0.01], 0.006, 0.008, look.stripe, 4));
      face.push(limb([s * 0.032, -0.008, 0.09], [s * 0.033, -0.01, 0.01], 0.005, 0.007, look.stripe, 4));
    }
    // chin barbels
    face.push(limb([s * 0.012, -0.022, 0.17], [s * 0.014, -0.036, 0.168], 0.004, 0.003, look.stripe, 3));
  }
  put(face, head);
  body.add(head);

  // ---- four legs on pivots at the shell rim, each a thick limb ending in a webbed, clawed foot
  const legs: { g: Group; s: 1 | -1; front: boolean }[] = [];
  for (const front of [true, false]) {
    for (const s of [1, -1] as const) {
      const g = new Group();
      g.position.set(s * 0.13, 0.04, front ? 0.15 : -0.17);
      const reach: V3 = [s * 0.05, -0.04, front ? 0.04 : -0.035];
      const parts: BufferGeometry[] = [
        limb([0, 0, 0], reach, 0.04, 0.03, look.skin, 6),
        blob([reach[0] + s * 0.005, reach[1] - 0.012, reach[2] + (front ? 0.02 : -0.005)], [0.04, 0.012, 0.05], look.skin, [0, s * 0.3, 0], [8, 5]), // webbed foot
      ];
      for (let k = -1; k <= 1; k++) parts.push(blob([reach[0] + s * 0.012 + k * 0.012 * s, reach[1] - 0.014, reach[2] + (front ? 0.065 : 0.035)], [0.006, 0.006, 0.014], look.stripe, [0, 0, 0], [4, 3]));
      put(parts, g);
      body.add(g);
      legs.push({ g, s, front });
    }
  }

  // ---- short stubby tail
  const tail = new Group();
  tail.position.set(0, 0.035, -0.28);
  put([limb([0, 0, 0], [0, -0.005, -0.09], 0.028, 0.008, look.skin, 5)], tail);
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
