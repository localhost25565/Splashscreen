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

/** a pose, 0..1 of how folded the hind legs are; p in 0..1 is the kick cycle, p < 0 is resting (treading water) */
function fold(p: number) {
  if (p < 0) return 0.6;
  if (p < 0.16) return 1 - sm(p, 0, 0.16); // the kick: legs snap straight
  if (p < 0.42) return 0; // glide, legs trailing
  if (p < 0.8) return sm(p, 0.42, 0.8); // draw the feet back up
  return 1; // coiled, ready to kick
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
  const legs: { hip: Group; knee: Group; ankle: Group; s: 1 | -1 }[] = [];
  const arms: { sh: Group; elbow: Group; hand: Group; s: 1 | -1 }[] = [];
  for (const s of [1, -1] as const) {
    const hip = new Group();
    hip.position.set(s * 0.115, -0.025, -0.2);
    const knee = new Group();
    knee.position.set(0, 0, -0.17);
    mesh([blob([0, 0, -0.085], [0.052, 0.05, 0.12], SKIN, [0, 0, 0], [9, 7])], mat, hip);
    hip.add(knee);
    mesh([limb([0, 0, 0], [0, -0.01, -0.17], 0.03, 0.02, SKIN, 6), blob([0, 0, 0], [0.03, 0.03, 0.03], SKIN)], mat, knee);
    // long webbed foot on its own ankle pivot, so it can flap: a flat paddle with toe ribs
    const ankle = new Group();
    ankle.position.set(0, -0.01, -0.17);
    knee.add(ankle);
    const foot: BufferGeometry[] = [blob([0, -0.002, -0.11], [0.075, 0.009, 0.1], HAND, [0, 0, 0], [10, 5])];
    for (let k = -2; k <= 2; k++) foot.push(limb([0, 0, 0], [k * 0.034, -0.002, -0.2], 0.01, 0.006, 0xc29a82, 4));
    mesh(foot, mat, ankle);
    body.add(hip);
    legs.push({ hip, knee, ankle, s });

    // ---- front arms: slim upper arm + forearm (elbow), with four long fingers that feel for food
    const sh = new Group();
    sh.position.set(s * 0.1, -0.045, 0.2);
    mesh([limb([0, 0, 0], [s * 0.012, -0.01, 0.05], 0.026, 0.021, SKIN, 5)], mat, sh);
    const elbow = new Group();
    elbow.position.set(s * 0.012, -0.01, 0.05);
    sh.add(elbow);
    mesh([limb([0, 0, 0], [s * 0.02, -0.006, 0.05], 0.021, 0.017, SKIN, 5), blob([0, 0, 0], [0.022, 0.022, 0.022], SKIN)], mat, elbow);
    const hand = new Group();
    hand.position.set(s * 0.02, -0.006, 0.05);
    elbow.add(hand);
    const fingers: BufferGeometry[] = [blob([0, 0, 0.012], [0.026, 0.012, 0.022], HAND, [0, 0, 0], [7, 5])];
    for (let k = -1.5; k <= 1.5; k++) fingers.push(limb([k * 0.01, 0, 0.02], [k * 0.026, -0.004, 0.085], 0.007, 0.004, HAND, 4));
    mesh(fingers, mat, hand);
    body.add(sh);
    arms.push({ sh, elbow, hand, s });
  }

  // ---- animation. `move` carries the kick cycle (0..1; negative = resting), see entities/fish.ts
  let t = Math.random() * 10;
  const animate = (dt: number, move: number) => {
    t += dt;
    const resting = move < 0;
    const f = fold(move);
    const kicking = !resting && move < 0.16;
    for (const { hip, knee, ankle, s } of legs) {
      // folded: thigh swings forward and out, shin tucks back along it; extended: both trail behind
      const tread = resting ? Math.sin(t * 2.6 + (s > 0 ? 0 : 2.2)) : 0; // out of step, like treading water
      hip.rotation.y = -s * (MathUtils.lerp(0.22, 1.75, f) + tread * 0.22);
      hip.rotation.x = MathUtils.lerp(0, 0.4, f) + tread * 0.12;
      knee.rotation.y = s * (MathUtils.lerp(0.04, 2.5, f) + tread * 0.3);
      knee.rotation.z = s * MathUtils.lerp(0, 0.5, f);
      // the webbed foot flaps: a hard point and spread on the kick, a lazy flutter while gliding
      ankle.rotation.x = (kicking ? 0.5 : 0) + Math.sin(t * (resting ? 3 : 9) + s) * (resting ? 0.25 : 0.2) * (1 - 0.6 * f);
      ankle.rotation.y = -s * (0.2 + 0.3 * f + (kicking ? 0.3 : 0));
    }
    for (const { sh, elbow, hand, s } of arms) {
      // kick: arms swept back along the sides; otherwise held out front, paddling and the fingers feeling about
      const back = kicking ? 1 : !resting && move < 0.3 ? 1 - sm(move, 0.16, 0.3) : 0;
      const paddle = Math.sin(t * (resting ? 2.4 : 3.4) + s * 1.6);
      sh.rotation.y = s * (0.3 - back * 1.2 + paddle * 0.28);
      sh.rotation.x = 0.1 + paddle * 0.22 + back * 0.3;
      elbow.rotation.y = s * (0.25 + back * 0.9 - paddle * 0.3);
      hand.rotation.x = 0.35 + Math.sin(t * 6 + s) * 0.3; // fingers wiggle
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
