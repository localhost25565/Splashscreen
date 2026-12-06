// Ribbon Grass: a clump of nine tall curving ribbons, dark green at the base → lime tips.
import type * as THREE from "three";
import { merge, rng } from "../geo";
import { ribbon } from "./kit";

export function ribbonGrass(): THREE.BufferGeometry {
  const r = rng(11);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const h = 2.1 + r() * 1.1;
    const g = ribbon(h, 0.16, Math.cos(a) * 0.5, Math.sin(a) * 0.3, 7, 0x2f7d3a, 0x9be06b);
    g.translate(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.08);
    parts.push(g);
  }
  return merge(parts);
}
