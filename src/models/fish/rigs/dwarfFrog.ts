// African Dwarf Frog (Hymenochirus), built from how the real animal looks:
//  · a flat, streamlined body with a triangular head ending in a pointed snout
//  · tiny eyes that sit on TOP of the head (they hunt by smell and touch, not sight)
//  · four slim front fingers (their "hands" feel for food) and long, fully webbed back feet
//  · olive-brown back with dark blotches, cream belly, pale pinkish hands and feet
// The trunk is rigid. The back legs, knees and arms are separate parts posed from a
// kick-and-glide cycle (see `animate`), so it moves like a frog and not like a fish.
import { BufferGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D } from "three";
import { BASE_FISH_SCALE, SPECIES, sizeFromSeed } from "../../../config";
import { blob, hash3, limb, type V3 } from "../../critters/kit";
import { paint } from "../../geo";
import type { FishModel } from "..";
import { bodyGeometry, sample, tmpColor, type Profile } from "../kit";
import type { FishUniforms } from "../swimMaterial";

const SKIN = 0x7b6f3e;
const BLOTCH = 0x33301a;
const BELLY = 0xefe3bf;
const HAND = 0xd9b8a0;
const EYE = 0x1a1a14;
const sm = MathUtils.smoothstep;

const P: Profile = {
  len: 0.8,
  // tail end → snout: round rump, widest at the hips, tapering to a pointed head
  t: [0, 0.1, 0.35, 0.58, 0.78, 0.92, 1],
  h: [0.05, 0.08, 0.092, 0.085, 0.062, 0.042, 0.026],
  w: [0.07, 0.13, 0.165, 0.15, 0.115, 0.065, 0.022],
};
const HALF = P.len / 2;

const flat = (g: BufferGeometry) => (g.index ? g.toNonIndexed() : g);
const mesh = (g: BufferGeometry[], mat: MeshStandardMaterial, parent: Object3D) => {
  for (const x of g) {
    const m = new Mesh(flat(x), mat);
    m.frustumCulled = false;
    parent.add(m);
  }
};

/** a pose, 0..1 of how folded the hind legs are; p in 0..1 is the kick cycle, p < 0 is resting */
function fold(p: number) {
  if (p < 0) return 0.7;
  if (p < 0.22) return 1 - sm(p, 0, 0.22); // the kick: legs snap straight
  if (p < 0.5) return 0; // glide, legs trailing
  return sm(p, 0.5, 1); // draw the feet back up for the next kick
}

export function buildDwarfFrog(seed?: number): FishModel {
  const def = SPECIES.dwarf;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
  const root = new Group();
  const body = new Group();
  root.add(body);

  // ---- torso + head
  const torso = paint(
    bodyGeometry(P, 26, 14),
    (x, y, z, o) => {
      const t = MathUtils.clamp((z + HALF) / P.len, 0, 1);
      const hh = sample(P.h, P.t, t) || 0.05;
      const vy = MathUtils.clamp(y / hh, -1, 1);
      o.setHex(SKIN);
      // big soft blotches (not fine speckle): a coarse hash makes patches
      const b = hash3(Math.round(x * 14), Math.round(y * 14), Math.round(z * 14));
      if (b > 0.7 && vy > -0.2) o.lerp(tmpColor.setHex(BLOTCH), 0.8);
      // darker head and a pale belly / throat
      o.lerp(tmpColor.setHex(BLOTCH), sm(t, 0.78, 0.95) * 0.3 * sm(vy, -0.2, 0.4));
      o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.15, 0.55));
    },
    true,
  );
  mesh([torso], mat, body);

  // ---- tiny eyes perched on top of the head, looking up and out
  for (const s of [1, -1] as const) {
    const eyeAt: V3 = [s * 0.05, 0.045, 0.27];
    mesh([blob(eyeAt, [0.03, 0.026, 0.03], EYE, [0, 0, 0], [9, 7]), blob([s * 0.05, 0.062, 0.275], [0.012, 0.01, 0.012], 0xf2efe0, [0, 0, 0], [6, 5])], mat, body);
    // a little nostril bump on the snout
    mesh([blob([s * 0.012, 0.02, 0.395], [0.007, 0.007, 0.007], BLOTCH, [0, 0, 0], [5, 4])], mat, body);
  }

  // ---- hind legs: hip → thigh → knee → shin → webbed foot, each its own pivot
  const legs: { hip: Group; knee: Group; s: 1 | -1 }[] = [];
  const arms: { sh: Group; s: 1 | -1 }[] = [];
  for (const s of [1, -1] as const) {
    const hip = new Group();
    hip.position.set(s * 0.115, -0.025, -0.2);
    const knee = new Group();
    knee.position.set(0, 0, -0.17);
    mesh([blob([0, 0, -0.085], [0.052, 0.05, 0.12], SKIN, [0, 0, 0], [9, 7])], mat, hip);
    hip.add(knee);
    mesh([limb([0, 0, 0], [0, -0.01, -0.17], 0.03, 0.02, SKIN, 6), blob([0, 0, 0], [0.03, 0.03, 0.03], SKIN)], mat, knee);
    // long webbed foot: a flat paddle with toe ribs
    const foot: BufferGeometry[] = [blob([0, -0.012, -0.28], [0.075, 0.009, 0.1], HAND, [0, 0, 0], [10, 5])];
    for (let k = -2; k <= 2; k++) foot.push(limb([0, -0.008, -0.17], [k * 0.034, -0.01, -0.37], 0.01, 0.006, 0xc29a82, 4));
    mesh(foot, mat, knee);
    body.add(hip);
    legs.push({ hip, knee, s });

    // ---- front arms: slim, with four long fingers that feel for food
    const sh = new Group();
    sh.position.set(s * 0.1, -0.045, 0.2);
    mesh([limb([0, 0, 0], [s * 0.03, -0.015, 0.075], 0.026, 0.02, SKIN, 5)], mat, sh);
    const hand = new Group();
    hand.position.set(s * 0.03, -0.015, 0.075);
    sh.add(hand);
    const fingers: BufferGeometry[] = [blob([0, 0, 0.012], [0.026, 0.012, 0.022], HAND, [0, 0, 0], [7, 5])];
    for (let k = -1.5; k <= 1.5; k++) fingers.push(limb([k * 0.01, 0, 0.02], [k * 0.026, -0.004, 0.085], 0.007, 0.004, HAND, 4));
    mesh(fingers, mat, hand);
    body.add(sh);
    arms.push({ sh, s });
  }

  // ---- animation. `move` carries the kick cycle (0..1; negative = resting), see entities/fish.ts
  let t = Math.random() * 10;
  const animate = (dt: number, move: number) => {
    t += dt;
    const f = fold(move);
    for (const { hip, knee, s } of legs) {
      // folded: thigh swings forward and out, shin tucks back along it; extended: both trail behind
      const out = MathUtils.lerp(0.28, 1.75, f) + (move < 0 ? Math.sin(t * 0.9 + s) * 0.03 : 0);
      hip.rotation.y = -s * out;
      hip.rotation.x = MathUtils.lerp(0, 0.35, f); // feet drop a little when drawn up
      knee.rotation.y = s * MathUtils.lerp(0.05, 2.5, f);
      knee.rotation.z = s * MathUtils.lerp(0, 0.5, f);
    }
    for (const { sh, s } of arms) {
      // swimming: arms swept back along the sides; resting / gliding: held forward, fingers feeling about
      const swim = move >= 0 && move < 0.22 ? 1 : 0;
      sh.rotation.y = s * (0.35 - swim * 1.1 + Math.sin(t * 2.2 + s) * 0.08);
      sh.rotation.x = 0.15 + Math.sin(t * 1.7 + s * 2) * 0.1;
    }
  };

  const s = def.size * BASE_FISH_SCALE * sizeFromSeed(seed ?? 0);
  root.scale.setScalar(s);
  const u = (v = 0) => ({ value: v });
  const uniforms: FishUniforms = { uPhase: u(), uAmp: u(), uPec: u(), uZ0: u(), uZ1: u(), uK: u(), uEA: u(), uWave: u(), uBend: u() };
  animate(0, -1);
  return {
    root,
    body,
    material: mat,
    uniforms,
    length: P.len * s,
    total: (P.len + 0.35) * s,
    noseZ: HALF * s,
    radius: 0.42 * s,
    up: 0.09 * s,
    down: 0.16 * s,
    animate,
  };
}
