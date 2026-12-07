// Shrimp and snail models: assembled from the parametric builders into a small group of
// meshes (body + a few animated parts) that share one vertex-colored material.
import * as THREE from "three";
import { SPECIES, type SpeciesId } from "../../config";
import type { FishModel } from "../fish";
import { buildShrimp } from "./shrimp";
import { buildSnail } from "./snail";

/** geometry pieces a builder returns (all in the animal's frame: +Z forward, origin on the ground) */
export interface CritterParts {
  body: THREE.BufferGeometry;
  /** shrimp: two alternating leg sets, tail paddles and antennae */
  legsA?: THREE.BufferGeometry;
  legsB?: THREE.BufferGeometry;
  paddles?: THREE.BufferGeometry;
  feelers?: THREE.BufferGeometry;
  /** snail: head with its tentacles (bobs and sways) */
  head?: THREE.BufferGeometry;
  /** pivot the legs / head swing around */
  hip: [number, number, number];
  tail?: [number, number, number];
}

interface Cached {
  parts: CritterParts;
  /** animated pieces are re-centered on their pivot once */
  ready: boolean;
  box: THREE.Box3;
  bodyBox: THREE.Box3;
}
const cache = new Map<string, Cached>();

function boxOf(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  return g.boundingBox!.clone();
}

function cached(species: SpeciesId, variant: string): Cached {
  const key = species + ":" + variant;
  let c = cache.get(key);
  if (c) return c;
  const parts = SPECIES[species].kind === "shrimp" ? buildShrimp(species, variant) : buildSnail(species, variant);
  const bodyBox = boxOf(parts.body);
  const box = bodyBox.clone();
  for (const g of [parts.legsA, parts.legsB, parts.paddles, parts.feelers, parts.head]) if (g) box.union(boxOf(g));
  c = { parts, ready: false, box, bodyBox };
  cache.set(key, c);
  return c;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();

/** Create a shrimp or snail model (same interface as a fish model, so the rest of the game needs no special cases). */
export function buildCritter(species: SpeciesId, variant?: string): FishModel {
  const def = SPECIES[species];
  const c = cached(species, variant ?? def.variants[0].id);
  const p = c.parts;
  const hip = new THREE.Vector3(...p.hip);
  // animated pieces swing around their own pivot
  if (!c.ready) {
    for (const g of [p.legsA, p.legsB, p.head]) g?.translate(-hip.x, -hip.y, -hip.z);
    if (p.paddles && p.tail) p.paddles.translate(-p.tail[0], -p.tail[1], -p.tail[2]);
    c.ready = true;
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: def.kind === "snail" ? 0.42 : 0.55, metalness: 0 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const mesh = (g: THREE.BufferGeometry, parent: THREE.Object3D, at?: THREE.Vector3 | [number, number, number]) => {
    const m = new THREE.Mesh(g, material);
    m.frustumCulled = false;
    if (at) m.position.set(...(at instanceof THREE.Vector3 ? at.toArray() : at));
    parent.add(m);
    return m;
  };
  mesh(p.body, body);
  const legsA = p.legsA ? mesh(p.legsA, body, hip) : null;
  const legsB = p.legsB ? mesh(p.legsB, body, hip) : null;
  const paddles = p.paddles ? mesh(p.paddles, body, p.tail) : null;
  const feelers = p.feelers ? mesh(p.feelers, body) : null;
  const head = p.head ? mesh(p.head, body, hip) : null;

  // animation: `move` 0..1 how busy it is walking, `swim` 0..1 swimming (shrimp)
  let t = Math.random() * 10;
  let walk = Math.random() * 10;
  const animate = (dt: number, move: number, swim: number) => {
    t += dt;
    walk += dt * (3 + move * 9);
    if (legsA && legsB) {
      const a = Math.sin(walk) * 0.45 * (0.15 + move) * (1 - swim);
      legsA.rotation.x = a;
      legsB.rotation.x = -a;
    }
    if (paddles) paddles.rotation.x = Math.sin(t * (8 + swim * 14)) * (0.18 + swim * 0.45);
    if (feelers) {
      feelers.rotation.y = Math.sin(t * 1.6) * 0.07 + Math.sin(t * 4.3) * 0.02;
      feelers.rotation.x = Math.sin(t * 1.1) * 0.03;
    }
    if (head) {
      // the head bobs along with the gliding foot and the feelers wave about
      head.rotation.x = Math.sin(walk * 0.5) * 0.05 * (0.4 + move) + Math.sin(t * 0.7) * 0.03;
      head.rotation.y = Math.sin(t * 0.9) * 0.1;
    }
  };

  const s = def.size;
  root.scale.setScalar(s);
  const bb = c.box, nb = c.bodyBox;
  return {
    root,
    body,
    material,
    uniforms: { uPhase: { value: 0 }, uAmp: { value: 0 }, uPec: { value: 0 }, uZ0: { value: 0 }, uZ1: { value: 0 } },
    length: (nb.max.z - nb.min.z) * s,
    total: (bb.max.z - bb.min.z) * s,
    noseZ: nb.max.z * s,
    radius: Math.max(bb.max.z, -bb.min.z, bb.max.x, -bb.min.x) * s * 0.6,
    up: bb.max.y * s,
    down: Math.max(0, -bb.min.y) * s,
    animate,
  };
}
