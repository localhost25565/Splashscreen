// Sword Plant: a rosette of nine big broad leaves arching outward.
import type * as THREE from "three";
import { merge } from "../geo";
import { broadLeaf } from "./kit";

export function swordPlant(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const len = 1.5 + (i % 3) * 0.35;
    const leaf = broadLeaf(len, 0.42, len * 0.45, 0x2b7a3c, 0x7fd36a);
    leaf.rotateY((i / n) * Math.PI * 2 + 0.3);
    parts.push(leaf);
  }
  return merge(parts);
}
