// Going Merry, chibi toy style: a stubby white-and-brown bowl hull with a teal band and chunky railings, a big round
// sheep head with ring eyes and spiral horns on a curly neck, one big pale-green sail with the straw-hat Jolly Roger
// (facing the viewer), a striped red-and-yellow back sail, crow's nests with black flags and a big dark anchor.
import { BoxGeometry, BufferGeometry, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, MathUtils, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import { lerpHex, merge, paint, solid, tris } from "../geo";
import { rod } from "./kit";

const HL = 0.9; // half length
const HW = 0.42; // half beam
const HD = 0.5; // draft
const taper = (x: number) => {
  const t = x / HL;
  return t > 0 ? 1 - 0.45 * t * t : 1 - 0.12 * t * t;
};
const beam = (x: number) => (Math.abs(x) >= HL ? 0 : HW * Math.sqrt(1 - (x / HL) ** 2) * taper(x));
const WHITE = 0xfaf8f0;
const TAN = 0xb98a52;
const BLACK = 0x1b1620;
const _c = new Color();

function taperZ(g: BufferGeometry) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * taper(p.getX(i)));
  return g;
}

/** the sail bellies out toward the viewer (+z) */
function billow(g: BufferGeometry, sx: number, w: number) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.06 * Math.cos(((p.getX(i) - sx) / w) * Math.PI));
  g.computeVertexNormals();
  return g;
}

/** straw-hat skull and crossbones, painted on both faces of a sail that faces +z / -z */
function jollyRoger(sx: number, cy: number, w: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const flat = (g: BufferGeometry, hex: number, x: number, y: number, thick: number, lift: number) => {
      g.scale(1, 1, thick).translate(sx + x * side, y, side * (0.012 + lift));
      out.push(billow(solid(g, hex), sx, w));
    };
    // crossbones: black outline, white core, knobbly ends
    for (const s of [-1, 1]) {
      const a = 0.85 * s;
      const len = 0.34;
      flat(new CylinderGeometry(0.052, 0.052, len * 2, 7).rotateZ(a), BLACK, 0, cy - 0.04, 0.15, 0);
      flat(new CylinderGeometry(0.033, 0.033, len * 2, 7).rotateZ(a), WHITE, 0, cy - 0.04, 0.15, 0.006);
      for (const e of [-1, 1]) for (const k of [-1, 1]) {
        const ex = -e * len * Math.sin(a) + k * 0.03 * Math.cos(a);
        const ey = cy - 0.04 + e * len * Math.cos(a) + k * 0.03 * Math.sin(a);
        flat(new SphereGeometry(0.05, 8, 6), BLACK, ex, ey, 0.15, 0.001);
        flat(new SphereGeometry(0.035, 8, 6), WHITE, ex, ey, 0.15, 0.01);
      }
    }
    // skull: outline, white cranium + jaw, eye sockets, nose, teeth
    flat(new SphereGeometry(0.2, 14, 10).scale(1.02, 0.95, 1), BLACK, 0, cy, 0.06, 0.004);
    flat(new BoxGeometry(0.17, 0.1, 0.01).translate(0, -0.15, 0), BLACK, 0, cy, 1, 0.004);
    flat(new SphereGeometry(0.175, 14, 10).scale(1.02, 0.95, 1), WHITE, 0, cy, 0.06, 0.018);
    flat(new BoxGeometry(0.135, 0.085, 0.01).translate(0, -0.15, 0), WHITE, 0, cy, 1, 0.018);
    for (const e of [-1, 1]) flat(new SphereGeometry(0.052, 9, 7).scale(1, 1.15, 1), BLACK, e * 0.08, cy - 0.01, 0.06, 0.03);
    flat(new CylinderGeometry(0.0001, 0.03, 0.05, 3).rotateX(Math.PI), BLACK, 0, cy - 0.06, 0.2, 0.03);
    for (const e of [-0.045, -0.015, 0.015, 0.045]) flat(new BoxGeometry(0.008, 0.05, 0.006).translate(0, -0.155, 0), BLACK, e, cy, 1, 0.03);
    // straw hat: wide brim, dome and red band
    flat(new SphereGeometry(0.31, 16, 8).scale(1, 0.17, 1), 0xd9a53a, 0, cy + 0.17, 0.05, 0.02);
    flat(new SphereGeometry(0.19, 14, 9).scale(1, 0.62, 1), 0xf3cd55, 0, cy + 0.2, 0.08, 0.026);
    flat(new BoxGeometry(0.33, 0.05, 0.008), 0xc8312c, 0, cy + 0.185, 1, 0.045);
  }
  return out;
}

function sail(sx: number, y0: number, y1: number, w: number): BufferGeometry[] {
  const h = y1 - y0;
  const cloth = new BoxGeometry(w, h, 0.014, 10, 4, 1).translate(sx, (y0 + y1) / 2, 0);
  const g = paint(cloth, (x, y, _z, o) => {
    lerpHex(0xc9d68f, 0xdde6ac, (y - y0) / h, o);
    o.multiplyScalar(Math.round(((x - sx + w / 2) / w) * 10) % 2 ? 0.94 : 1);
  });
  billow(g, sx, w);
  const top = rod([sx - w / 2 - 0.06, y1, 0], [sx + w / 2 + 0.06, y1, 0], 0.026, TAN, 6);
  const bottom = rod([sx - w / 2 - 0.04, y0, 0], [sx + w / 2 + 0.04, y0, 0], 0.02, TAN, 6);
  const ends = [-1, 1].map((s) => solid(new SphereGeometry(0.04, 7, 6), 0xd8b070).translate(sx + s * (w / 2 + 0.07), y1, 0));
  return [g, top, bottom, ...ends];
}

function nest(x: number, y: number, flagH: number): BufferGeometry[] {
  return [
    paint(new CylinderGeometry(0.15, 0.1, 0.12, 12).translate(x, y, 0), (_x, yy, _z, o) => lerpHex(0xa87a44, 0xd0a064, (yy - y + 0.06) / 0.12, o)),
    solid(new TorusGeometry(0.15, 0.02, 5, 14).rotateX(Math.PI / 2).translate(x, y + 0.06, 0), 0xd8b070),
    rod([x, y + 0.06, 0], [x, y + flagH, 0], 0.018, TAN, 5),
    solid(new SphereGeometry(0.03, 6, 5), 0xe7b84a).translate(x, y + flagH + 0.02, 0),
    // flags turn against the ship's turn (see the end) so they face the viewer straight on
    solid(new BoxGeometry(0.26, 0.11, 0.014).translate(0.15, 0, 0).rotateY(0.3).translate(x, y + flagH - 0.07, 0), BLACK),
    solid(new BoxGeometry(0.045, 0.045, 0.02).translate(0.15, 0, 0).rotateY(0.3).translate(x, y + flagH - 0.07, 0), WHITE),
  ];
}

function sheep(hx: number, hy: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const at = (g: BufferGeometry, hex: number, x: number, y: number, z: number) => out.push(paint(g.translate(hx + x, hy + y, z), (_a, _b, _c2, o) => o.setHex(hex), true));
  // round white head with a soft muzzle
  at(new SphereGeometry(0.28, 20, 14).scale(1.05, 1, 0.97), 0xffffff, 0, 0, 0);
  at(new SphereGeometry(0.17, 14, 10).scale(1.15, 0.9, 0.95), 0xffffff, 0.2, -0.07, 0);
  at(new SphereGeometry(0.03, 8, 6), BLACK, 0.385, -0.03, 0);
  // head surface (z) at a given x, y, so the face marks sit on it
  const surf = (x: number, y: number) => {
    const e = (cx: number, cy: number, rx: number, ry: number, rz: number) => {
      const t = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
      return t > 0 ? rz * Math.sqrt(t) : 0;
    };
    return Math.max(e(0, 0, 0.294, 0.28, 0.272), e(0.2, -0.07, 0.1955, 0.153, 0.1615));
  };
  const dot = (x: number, y: number, s: number, r: number, hex: number, lift = 0.0) => out.push(solid(new SphereGeometry(r, 6, 5), hex).translate(hx + x, hy + y, s * (surf(x, y) + lift)));
  for (const s of [-1, 1]) {
    // big round black eye with a white shine
    at(new SphereGeometry(0.07, 16, 12).scale(1, 1, 0.4), BLACK, 0.13, 0.07, s * (surf(0.13, 0.07) - 0.006));
    dot(0.15, 0.1, s, 0.018, 0xffffff, 0.03);
    // small mouth line
    for (let k = 0; k <= 8; k++) dot(0.3 + 0.05 * (k / 8), -0.075 - 0.012 * Math.sin(Math.PI * (k / 8)), s, 0.008, BLACK);
    // chunky brown spiral horn at the back of the head, with a smaller grey one behind it
    for (const [cx, cy, z, scale, hex, turns] of [[-0.2, 0.04, 0.24, 1, 0x8c6b4a, 1.9], [-0.25, 0.12, 0.15, 0.7, 0x5e5a5c, 1.6]] as const) {
      const N = 64;
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const th = 1.7 + u * turns * Math.PI;
        const rho = 0.19 * scale * (1 - 0.75 * u);
        const r = (0.1 - 0.052 * u) * scale;
        out.push(paint(new SphereGeometry(r, 8, 6).translate(hx + cx + Math.cos(th) * rho, hy + cy + Math.sin(th) * rho, s * z), (_a, _b, _c2, o) => lerpHex(hex, 0xb89874, u * 0.5, o), true));
      }
    }
  }
  return out;
}

export function goingMerry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // ---- bowl hull: white top, teal band, brown bottom
  parts.push(paint(taperZ(new SphereGeometry(1, 28, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(HL, HD, HW)), (_x, y, _z, o) => {
    lerpHex(0x5a3a22, 0x8a5a34, (y + HD) / HD, o);
    if (y > -0.2) o.lerp(_c.setHex(0x5aa6b0), MathUtils.clamp((y + 0.2) / 0.03, 0, 1));
    if (y > -0.12) o.lerp(_c.setHex(WHITE), MathUtils.clamp((y + 0.12) / 0.03, 0, 1));
  }, true));
  parts.push(paint(taperZ(new CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(HL, 1, HW)), (_x, _y, _z, o) => o.setHex(0xc78f52)));
  // chunky white rails with posts, and curly scrolls on the sides
  for (const s of [-1, 1]) {
    let prev: [number, number, number] | null = null;
    for (let x = -0.72; x <= 0.8; x += 0.1) {
      const p: [number, number, number] = [x, 0.13, s * beam(x) * 0.97];
      parts.push(rod([p[0], 0, p[2]], p, 0.016, WHITE, 6));
      if (prev) {
        parts.push(rod(prev, p, 0.02, WHITE, 6));
        parts.push(rod([prev[0], 0.065, prev[2]], [p[0], 0.065, p[2]], 0.012, WHITE, 5));
      }
      prev = p;
    }
    for (const [x, y, r] of [[0.52, -0.04, 0.12], [-0.45, -0.03, 0.1]] as const) {
      const z = s * (beam(x) + 0.006);
      parts.push(solid(new TorusGeometry(r, 0.035, 6, 14, 4.8).rotateZ(0.5), WHITE).translate(x, y, z));
      parts.push(solid(new SphereGeometry(0.045, 7, 6), WHITE).translate(x + r * 0.9, y + r * 0.3, z));
    }
  }
  // stern: raised white castle, flag staff with the straw-hat flag, rudder
  parts.push(solid(taperZ(new BoxGeometry(0.3, 0.2, 0.5, 4, 1, 1).translate(-0.72, 0.1, 0)), WHITE));
  parts.push(solid(taperZ(new BoxGeometry(0.34, 0.04, 0.54, 4, 1, 1).translate(-0.72, 0.22, 0)), 0xe9e4d6));
  parts.push(rod([-0.8, 0.22, 0], [-0.8, 0.95, 0], 0.016, TAN, 5));
  for (const s of [-1, 1]) {
    const face = (g: BufferGeometry) => g.translate(0.13, 0, 0).rotateY(0.3).translate(-0.8, 0, 0);
    parts.push(face(solid(new BoxGeometry(0.26, 0.22, 0.012).translate(0, 0.84, s * 0.002), BLACK)));
    parts.push(face(solid(new SphereGeometry(0.05, 8, 6).scale(1, 1, 0.2), WHITE).translate(0, 0.83, s * 0.01)));
    parts.push(face(solid(new SphereGeometry(0.06, 8, 5).scale(1, 0.3, 0.2), 0xf3cd55).translate(0, 0.895, s * 0.012)));
  }
  parts.push(solid(new BoxGeometry(0.04, 0.4, 0.12).translate(-0.93, -0.1, 0), 0x5a3a22));

  // ---- bow: curly white neck and the sheep head
  // one smooth curved neck rising from the bow, thicker at the base
  const neckPath = new CatmullRomCurve3([new Vector3(0.6, -0.04, 0), new Vector3(0.75, 0.08, 0), new Vector3(0.86, 0.22, 0), new Vector3(0.92, 0.38, 0)]);
  const neck = new TubeGeometry(neckPath, 24, 0.15, 18, false);
  const np = neck.getAttribute("position");
  for (let i = 0; i < np.count; i++) {
    // taper: 1.15x at the bow, 0.9x under the head
    const t = Math.floor(i / 19) / 24;
    const c = neckPath.getPointAt(t);
    const k = 1.15 - 0.25 * t;
    np.setXYZ(i, c.x + (np.getX(i) - c.x) * k, c.y + (np.getY(i) - c.y) * k, c.z + (np.getZ(i) - c.z) * k);
  }
  parts.push(paint(neck, (_x, _y, _z, o) => o.setHex(WHITE), true));
  parts.push(paint(new SphereGeometry(0.172, 14, 10), (_x, _y, _z, o) => o.setHex(WHITE), true).translate(0.6, -0.04, 0));
  parts.push(solid(new TorusGeometry(0.1, 0.035, 6, 12, 4.2).rotateZ(1.2), WHITE).translate(0.62, 0.1, 0.1));
  parts.push(solid(new TorusGeometry(0.1, 0.035, 6, 12, 4.2).rotateZ(1.2), WHITE).translate(0.62, 0.1, -0.1));
  // the head is oversized, like on the toy ship
  parts.push(merge(sheep(0, 0)).scale(1.3, 1.3, 1.3).translate(0.98, 0.6, 0));

  // ---- big dark anchor on each side
  for (const s of [-1, 1]) {
    const x = 0.3;
    const z = s * (beam(x) + 0.03);
    const col = 0x2c2c34;
    parts.push(rod([x, 0.1, z], [x, -0.24, z], 0.024, col, 6));
    parts.push(rod([x - 0.1, 0.06, z], [x + 0.1, 0.06, z], 0.02, col, 6));
    parts.push(solid(new TorusGeometry(0.1, 0.024, 5, 12, Math.PI).rotateZ(Math.PI).translate(x, -0.2, z), col));
    parts.push(solid(new TorusGeometry(0.035, 0.012, 5, 10).translate(x, 0.12, z), col));
  }

  // ---- deck: green bushes, a dark cannon box
  for (const [x, y, z, r, hex] of [[0.5, 0.1, 0.1, 0.11, 0x5fc04f], [0.6, 0.08, -0.1, 0.09, 0x7ad45e], [0.38, 0.07, -0.12, 0.08, 0x52b045], [0.72, 0.07, 0.0, 0.07, 0x6bcc58]] as const)
    parts.push(paint(new SphereGeometry(r, 9, 7).translate(x, y, z), (_x, _y, _z, o) => o.setHex(hex), true));
  parts.push(solid(new BoxGeometry(0.24, 0.17, 0.28).translate(-0.3, 0.085, 0), 0x3b3b44));
  parts.push(solid(new CylinderGeometry(0.04, 0.045, 0.09, 8).rotateX(Math.PI / 2).translate(-0.3, 0.11, 0.17), 0x24242a));

  // ---- big mast with the pale-green Jolly Roger sail, crow's nest and flag
  parts.push(paint(new CylinderGeometry(0.035, 0.05, 1.75, 8).translate(0.05, 0.875, 0), (_x, y, _z, o) => lerpHex(0x9c6f3c, TAN, y / 1.75, o), true));
  // the big sail turns on its mast against the ship's turn (see the end) so it faces the viewer straight on
  parts.push(merge([...sail(0.05, 0.42, 1.45, 1.0), ...jollyRoger(0.05, 0.95, 1.0)]).translate(-0.05, 0, 0).rotateY(0.3).translate(0.05, 0, 0));
  parts.push(...nest(0.05, 1.68, 0.4));
  // ---- back mast with the striped red-and-yellow sail
  parts.push(paint(new CylinderGeometry(0.03, 0.045, 1.4, 8).translate(-0.58, 0.7, 0), (_x, y, _z, o) => lerpHex(0x9c6f3c, TAN, y / 1.4, o), true));
  parts.push(...nest(-0.58, 1.42, 0.34));
  const A: [number, number, number] = [-1.0, 0.72, 0];
  const B: [number, number, number] = [-0.18, 1.32, 0];
  const C: [number, number, number] = [-0.5, 0.62, 0.05];
  const back: BufferGeometry[] = [rod(A, B, 0.025, 0x8a5a2c, 6)];
  for (let i = 0; i < 6; i++) {
    const p = (t: number): [number, number, number] => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, 0];
    const p0 = p(i / 6);
    const p1 = p((i + 1) / 6);
    const hex = i % 2 ? 0xd8322c : 0xf6c23a;
    back.push(solid(tris([...p0, ...p1, ...C]), hex), solid(tris([...p0, ...C, ...p1]), hex));
  }
  // like the big sail, it turns on its mast against the ship's turn so it faces the viewer straight on
  parts.push(merge(back).translate(0.58, 0, 0).rotateY(0.3).translate(-0.58, 0, 0));

  const all = merge(parts);
  all.rotateY(-0.3);
  all.translate(0, 0.46, 0);
  return all;
}
