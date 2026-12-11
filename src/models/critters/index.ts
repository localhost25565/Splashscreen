// Shrimp and snail models: assembled from the parametric builders into a small group of
// meshes (body + a few animated parts) that share one vertex-colored material.
import { Box3, BufferGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, Vector3, Vector4 } from "three";
import { SPECIES, type SpeciesId } from "../../config";
import type { FishModel } from "../fish";
import { buildCrab, buildCrayfish } from "./crab";
import { buildShrimp } from "./shrimp";
import { buildSnail } from "./snail";

/** geometry pieces a builder returns (all in the animal's frame: +Z forward, origin on the ground) */
export interface CritterParts {
  body: BufferGeometry;
  /** shrimp: bounding box of the core body (legs and antennae are tagged joints inside `body`) */
  core?: Box3;
  /** snail: head with its tentacles (bobs and sways) */
  head?: BufferGeometry;
  /** snail: the foot, kept apart from the shell so the soft body can withdraw */
  foot?: BufferGeometry;
  /** snail: where the soft body shrinks to when it withdraws (inside the shell) */
  withdraw?: [number, number, number];
  /** pivot the legs / head swing around */
  hip: [number, number, number];
  /** crabs and crayfish: claw shoulder pivot (y, z), how far the claws lift (radians) and how fast */
  claw?: [number, number, number, number];
}

interface Cached {
  parts: CritterParts;
  /** animated pieces are re-centered on their pivot once */
  ready: boolean;
  box: Box3;
  bodyBox: Box3;
}
const cache = new Map<string, Cached>();

function boxOf(g: BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!.clone();
}

function cached(species: SpeciesId, variant: string): Cached {
  const key = species + ":" + variant;
  let c = cache.get(key);
  if (c) return c;
  const parts =
    species === "pompom" || species === "panther" ? buildCrab(species)
    : species === "crayfish" ? buildCrayfish(variant)
    : SPECIES[species].kind === "shrimp" ? buildShrimp(species, variant)
    : buildSnail(species, variant);
  const box = boxOf(parts.body);
  if (parts.foot) box.union(boxOf(parts.foot));
  const bodyBox = parts.core ?? box.clone();
  if (parts.head) box.union(boxOf(parts.head));
  c = { parts, ready: false, box, bodyBox };
  cache.set(key, c);
  return c;
}

const mats = new Map<string, MeshStandardMaterial>();

/** Create a shrimp or snail model (same interface as a fish model, so the rest of the game needs no special cases). */
export function buildCritter(species: SpeciesId, variant?: string): FishModel {
  const def = SPECIES[species];
  const c = cached(species, variant ?? def.variants[0].id);
  const p = c.parts;
  const hip = new Vector3(...p.hip);
  // animated pieces swing around their own pivot
  if (!c.ready) {
    p.head?.translate(-hip.x, -hip.y, -hip.z);
    c.ready = true;
  }
  const uJ = { uWalk: { value: Math.random() * 10 }, uMove: { value: 0 }, uSwim: { value: 0 }, uT: { value: Math.random() * 10 }, uClaw: { value: new Vector4(...(p.claw ?? [0, 0, 0, 0])) } };
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: def.kind === "snail" ? 0.42 : 0.55, metalness: 0 });
  if (p.body.getAttribute("aJ")) jointShader(material, uJ);
  const root = new Group();
  const body = new Group();
  root.add(body);
  const uniforms = { uPhase: { value: 0 }, uAmp: { value: 0 }, uPec: { value: 0 }, uZ0: { value: 0 }, uZ1: { value: 0 }, uK: { value: 3.6 }, uEA: { value: 0.2 }, uWave: { value: 1 }, uBend: { value: 0 }, uClamp: { value: 0 }, uFlare: { value: 0 } };
  const mesh = (g: BufferGeometry, parent: Object3D, at?: Vector3 | [number, number, number]) => {
    const m = new Mesh(g, material);
    m.frustumCulled = false;
    if (at) m.position.set(...(at instanceof Vector3 ? at.toArray() : at));
    parent.add(m);
    return m;
  };
  const shell = mesh(p.body, body);
  // snails: foot + head hang off a "soft" group that can shrink into the shell
  const wd = new Vector3(...(p.withdraw ?? [0, 0, 0]));
  const soft = new Group();
  soft.position.copy(wd);
  body.add(soft);
  if (p.foot) mesh(p.foot, soft, wd.clone().negate());
  const head = p.head ? mesh(p.head, p.withdraw ? soft : body, p.withdraw ? hip.clone().sub(wd) : hip) : null;

  // animation: `move` 0..1 how busy it is walking, `swim` 0..1 swimming (shrimp)
  let t = uJ.uT.value;
  let walk = uJ.uWalk.value;
  const animate = (dt: number, move: number, swim: number, tuck = 0) => {
    t += dt;
    if (p.withdraw) {
      // withdrawn: the foot and head pull into the shell, which settles onto the gravel and tips a little
      const k = MathUtils.smoothstep(tuck, 0, 1);
      soft.scale.setScalar(1 - 0.94 * k);
      soft.visible = k < 0.97;
      shell.position.y = -0.07 * k;
      shell.rotation.z = 0.22 * k;
    }
    walk += dt * (3 + move * 9);
    // crabs and crayfish raise their claws higher when alarmed
    if (p.claw) uJ.uClaw.value.z = p.claw[2] + 0.6 * uniforms.uFlare.value;
    // shrimp limbs are animated on the GPU (see jointShader)
    uJ.uT.value = t;
    uJ.uWalk.value = walk;
    uJ.uMove.value = move;
    uJ.uSwim.value = swim;
    if (head) {
      // the head bobs along with the gliding foot and the feelers wave about
      head.rotation.x = Math.sin(walk * 0.5) * 0.035 * (0.4 + move) + Math.sin(t * 0.7) * 0.02;
      head.rotation.y = Math.sin(t * 0.9) * 0.05;
    }
  };

  const s = def.size;
  root.scale.setScalar(s);
  const bb = c.box, nb = c.bodyBox;
  return {
    root,
    body,
    material,
    uniforms,
    length: (nb.max.z - nb.min.z) * s,
    total: (bb.max.z - bb.min.z) * s,
    noseZ: nb.max.z * s,
    radius: Math.max(bb.max.z, -bb.min.z, bb.max.x, -bb.min.x) * s * 0.6,
    up: bb.max.y * s,
    down: Math.max(0, -bb.min.y) * s,
    animate,
  };
}

/**
 * Shrimp limb animation in the vertex shader. Every limb vertex carries its own pivot (aJ):
 * legs swing from the hip (alternating gait, lifted when stepping forward, never below the ground),
 * swimmerets beat in a wave along the tail, antennae sway from their base, and while swimming the legs tuck back.
 */
function jointShader(m: MeshStandardMaterial, u: Record<string, { value: number | Vector4 }>) {
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aJ; uniform float uWalk; uniform float uMove; uniform float uSwim; uniform float uT; uniform vec4 uClaw;\n" +
        "vec3 jRotX(vec3 p, vec2 pv, float a) { float dy = p.y - pv.x, dz = p.z - pv.y; float c = cos(a), s = sin(a); return vec3(p.x, pv.x + dy * c - dz * s, pv.y + dy * s + dz * c); }")
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        // normals are left as authored: limbs are thin, rotations small
        `,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float jk = aJ.w;
        if (jk > 0.5) {
          vec2 pv = aJ.xy; // pivot (y, z)
          float ang = 0.0;
          float lift = 0.0;
          if (jk < 1.5) {
            float ph = uWalk + aJ.z;
            ang = sin(ph) * 0.34 * (0.1 + uMove) * (1.0 - uSwim) + uSwim * 0.55;
            lift = max(0.0, -cos(ph)) * 0.03 * uMove * (1.0 - uSwim);
          } else if (jk < 2.5) {
            float rate = 7.0 + uSwim * 14.0;
            ang = sin(uT * rate + aJ.z) * (0.22 + uSwim * 0.5);
          }
          if (jk < 2.5) {
            float dy = transformed.y - pv.x, dz = transformed.z - pv.y;
            float c = cos(ang), s = sin(ang);
            transformed.y = pv.x + dy * c - dz * s;
            transformed.z = pv.y + dy * s + dz * c;
            if (jk < 1.5) {
              // only the part below the hip steps; the foot never digs into the ground
              transformed.y += lift * clamp(-dy / 0.14, 0.0, 1.0);
              transformed.y = max(transformed.y, mix(0.004, -10.0, uSwim));
            }
          } else if (jk > 3.5) {
            // 4 = claw arm (lifts and waves from the shoulder), 5 = movable finger (pinches, then rides the arm),
            // 6 = crayfish tail (lifts and flicks from its base)
            if (jk > 5.5) {
              float flick = pow(max(0.0, sin(uT * 0.45 + 1.0)), 10.0) * 0.45 + sin(uT * 1.3) * 0.04;
              transformed = jRotX(transformed, pv, flick * aJ.z);
            } else {
              float side = jk < 4.5 ? aJ.z : sign(transformed.x);
              if (jk > 4.5) transformed = jRotX(transformed, pv, -pow(max(0.0, sin(uT * 1.1 + aJ.z * 2.0)), 6.0) * 0.5);
              float wave = 0.5 + 0.5 * sin(uT * uClaw.w + side * 1.9);
              transformed = jRotX(transformed, uClaw.xy, -wave * wave * uClaw.z);
            }
          } else {
            float a = sin(uT * 1.6) * 0.08 + sin(uT * 4.3) * 0.025;
            float dx = transformed.x, dz = transformed.z - aJ.y;
            float c = cos(a), s = sin(a);
            transformed.x = dx * c + dz * s;
            transformed.z = aJ.y - dx * s + dz * c;
            transformed.y += sin(uT * 1.1 + transformed.x * 3.0) * 0.012 * clamp(dz, 0.0, 1.0);
          }
        }`,
      );
  };
  m.customProgramCacheKey = () => "critterJoints";
}
