// Duckweed: a floating raft of tiny round leaves with fine roots trailing underneath.
// Origin = the water line; the leaves lie flat just above it.
import { BufferGeometry, CircleGeometry, ConeGeometry } from "three";
import { lerpHex, merge, paint, rng } from "../geo";

export function duckweed(): BufferGeometry {
  const r = rng(77);
  const parts: BufferGeometry[] = [];
  // two or three loose clumps with gaps between them, like real drifting duckweed
  const clumps: [number, number, number][] = [[0, 0, 0.42], [-0.34, 0.16, 0.26], [0.3, -0.2, 0.28]];
  for (let i = 0; i < 90; i++) {
    const [cx, cz, cr] = clumps[Math.floor(r() * clumps.length)];
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * cr;
    const s = 0.045 + r() * 0.04;
    const tone = r();
    const g = new CircleGeometry(s, 7);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 1, 0.82 + r() * 0.3);
    g.rotateY(r() * Math.PI);
    g.translate(cx + Math.cos(a) * d, 0.018 + r() * 0.012, cz + Math.sin(a) * d * 0.85);
    parts.push(paint(g, (_x, _y, _z, o) => lerpHex(0x4aa832, 0x9be04a, tone, o)));
    // a tiny root hair under some leaves
    if (r() < 0.35) {
      const len = 0.1 + r() * 0.14;
      const root = new ConeGeometry(0.005, len, 4);
      root.rotateX(Math.PI); // point down
      root.translate(cx + Math.cos(a) * d, -len / 2 - 0.005, cz + Math.sin(a) * d * 0.85);
      parts.push(paint(root, (_x, y, _z, o) => lerpHex(0xb7c99a, 0x7d9a64, -y * 6, o)));
    }
  }
  return merge(parts);
}
