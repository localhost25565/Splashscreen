// Small helpers for building vertex-colored low-poly geometry: flat facets by default, smooth on request.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, MathUtils } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type ColorFn = (x: number, y: number, z: number, out: Color) => void;

const _c = new Color();

/** Converts to non-indexed (flat facets) and writes a `color` attribute from a function of position. */
export function paint(geo: BufferGeometry, fn: ColorFn, smooth = false): BufferGeometry {
  if (smooth) geo.computeVertexNormals();
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.getAttribute("position") as BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    fn(pos.getX(i), pos.getY(i), pos.getZ(i), _c);
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute("color", new BufferAttribute(col, 3));
  // strip uv so all merged pieces share the same attribute set
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  if (!smooth) g.computeVertexNormals();
  return g;
}

export function solid(geo: BufferGeometry, hex: number) {
  const c = new Color(hex);
  return paint(geo, (_x, _y, _z, o) => o.copy(c));
}

/** Merge painted geometries (all must have position/normal/color only). */
export function merge(list: BufferGeometry[]) {
  for (const g of list) {
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "color") g.deleteAttribute(k);
  }
  const m = mergeGeometries(list, false)!;
  for (const g of list) g.dispose();
  return m;
}

/** Build a triangle soup geometry from an array of [x,y,z] triangles. */
export function tris(points: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

/** Seeded RNG so procedural models are stable. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

export function lerpHex(a: number, b: number, t: number, out: Color) {
  const ca = _tmpA.setHex(a);
  const cb = _tmpB.setHex(b);
  return out.copy(ca).lerp(cb, MathUtils.clamp(t, 0, 1));
}
const _tmpA = new Color();
const _tmpB = new Color();

/** Jitter vertices (keeps shared positions consistent by hashing the position). */
export function jitter(geo: BufferGeometry, amt: number, seed = 1) {
  const pos = geo.getAttribute("position") as BufferAttribute;
  const map = new Map<string, [number, number, number]>();
  const r = rng(seed);
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let d = map.get(key);
    if (!d) {
      d = [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt];
      map.set(key, d);
    }
    pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
  }
  pos.needsUpdate = true;
  return geo;
}
