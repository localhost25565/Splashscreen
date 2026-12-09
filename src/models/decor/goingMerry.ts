// Going Merry: the Straw Hats' little caravel. Tapered planked hull with a cream trim and copper bottom, quarterdeck,
// railings, cannons, anchor and rudder; a deck with a tangerine tree, barrels and crates; two masts with billowing
// sails (a straw-hat Jolly Roger on the big one), a crow's nest, rigging, and the woolly sheep figurehead.
import { BoxGeometry, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, LatheGeometry, MathUtils, SphereGeometry, TorusGeometry, Vector2 } from "three";
import { lerpHex, merge, paint, solid, tris } from "../geo";
import { rod } from "./kit";

const HL = 0.95; // half length
const HW = 0.34; // half beam
const HD = 0.42; // draft
/** the hull narrows to a point at the bow and is blunter at the stern */
const taper = (x: number) => {
  const t = x / HL;
  return t > 0 ? 1 - 0.62 * t * t : 1 - 0.18 * t * t;
};
const beam = (x: number) => (Math.abs(x) >= HL ? 0 : HW * Math.sqrt(1 - (x / HL) ** 2) * taper(x));
const _c = new Color();
const WOOD = 0x6e4c2e;
const DARK = 0x2b1e14;

function taperZ(g: BufferGeometry, limit = Infinity) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * Math.min(taper(p.getX(i)), limit));
  return g;
}

/** sail cloth bellies out toward the bow */
function billow(g: BufferGeometry, w: number) {
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.07 * Math.cos((p.getZ(i) / w) * Math.PI));
  g.computeVertexNormals();
  return g;
}

function sail(mx: number, y0: number, y1: number, w: number): BufferGeometry[] {
  const h = y1 - y0;
  const cloth = new BoxGeometry(0.014, h, w, 1, 4, 10).translate(mx + 0.05, (y0 + y1) / 2, 0);
  const g = paint(cloth, (_x, y, z, o) => {
    lerpHex(0xdccfa8, 0xfbf6e6, (y - y0) / h, o);
    if (y - y0 < 0.03) o.setHex(0xf0a030);
    o.multiplyScalar(Math.round(((z + w / 2) / w) * 10) % 2 ? 0.95 : 1);
  });
  billow(g, w);
  const yard = rod([mx, y1, -w / 2 - 0.05], [mx, y1, w / 2 + 0.05], 0.018, WOOD, 6);
  const ends = [-1, 1].map((s) => solid(new SphereGeometry(0.03, 6, 5), 0x4a2f1c).translate(mx, y1, (s * (w / 2 + 0.06))));
  return [g, yard, ...ends];
}

/** straw-hat skull and crossbones, painted onto a sail facing +x (both sides) */
function jollyRoger(mx: number, cy: number, w: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const black = 0x1b1620;
  const bone = 0xf6f1e0;
  for (const side of [1, -1]) {
    const flat = (g: BufferGeometry, hex: number, y: number, z: number, thick: number, lift: number) => {
      g.scale(thick, 1, 1).translate(mx + 0.05 + side * (0.014 + lift), y, z);
      out.push(billow(solid(g, hex), w));
    };
    // crossbones behind the skull: black outline with a bone-white core and knobbly ends
    for (const s of [-1, 1]) {
      const a = 0.8 * s;
      const len = 0.22;
      flat(new CylinderGeometry(0.026, 0.026, len * 2, 6).rotateX(a), black, cy - 0.03, 0, 0.3, 0);
      flat(new CylinderGeometry(0.016, 0.016, len * 2, 6).rotateX(a), bone, cy - 0.03, 0, 0.3, 0.01);
      for (const e of [-1, 1]) for (const k of [-1, 1]) {
        const ey = cy - 0.03 + e * len * Math.cos(a) + k * 0.015 * Math.sin(a) * e;
        const ez = e * len * Math.sin(a) - k * 0.015 * Math.cos(a) * e;
        flat(new SphereGeometry(0.026, 7, 6), black, ey, ez, 0.3, 0.001);
        flat(new SphereGeometry(0.018, 7, 6), bone, ey, ez, 0.3, 0.012);
      }
    }
    // skull: black outline, white cranium and jaw, black sockets, nose and teeth
    flat(new SphereGeometry(0.09, 12, 9).scale(1, 0.95, 1.06), black, cy - 0.005, 0, 0.12, 0.004);
    flat(new BoxGeometry(0.01, 0.06, 0.085), black, cy - 0.085, 0, 1, 0.004);
    flat(new SphereGeometry(0.076, 12, 9).scale(1, 0.95, 1.06), bone, cy - 0.005, 0, 0.12, 0.02);
    flat(new BoxGeometry(0.01, 0.05, 0.07), bone, cy - 0.083, 0, 1, 0.022);
    for (const e of [-1, 1]) {
      flat(new SphereGeometry(0.024, 8, 6).scale(1, 1.15, 1), black, cy - 0.01, e * 0.036, 0.12, 0.034);
      flat(new BoxGeometry(0.008, 0.035, 0.006), black, cy - 0.088, e * 0.02, 1, 0.034);
    }
    flat(new ConeGeometry(0.014, 0.03, 3).rotateX(Math.PI), black, cy - 0.045, 0, 0.12, 0.034);
    flat(new BoxGeometry(0.008, 0.035, 0.006), black, cy - 0.088, 0, 1, 0.034);
    // straw hat: wide brim, tall dome and a red band
    flat(new SphereGeometry(0.17, 14, 6).scale(0.12, 0.15, 1), 0xd9a53a, cy + 0.085, 0, 0.12, 0.03);
    flat(new SphereGeometry(0.1, 12, 8).scale(0.3, 0.8, 1), 0xf0c85a, cy + 0.12, 0, 0.12, 0.034);
    flat(new BoxGeometry(0.008, 0.026, 0.18), 0xc8312c, cy + 0.093, 0, 1, 0.04);
  }
  return out;
}

function barrel(x: number, z: number): BufferGeometry[] {
  const pts = [[0.001, 0], [0.045, 0], [0.058, 0.05], [0.06, 0.09], [0.058, 0.13], [0.045, 0.18], [0.001, 0.18]].map(([a, b]) => new Vector2(a, b));
  const out: BufferGeometry[] = [paint(new LatheGeometry(pts, 12), (_x, y, _z, o) => lerpHex(0x6e4424, 0xa56f3c, y / 0.18, o), true).translate(x, 0, z)];
  for (const y of [0.035, 0.145]) out.push(solid(new TorusGeometry(0.052, 0.006, 4, 12).rotateX(Math.PI / 2), 0x30241a).translate(x, y, z));
  return out;
}

function anchor(x: number, z: number): BufferGeometry[] {
  const col = 0x32323a;
  return [
    rod([x, 0.1, z], [x, -0.1, z], 0.011, col, 5),
    rod([x - 0.05, 0.085, z], [x + 0.05, 0.085, z], 0.01, col, 5),
    solid(new TorusGeometry(0.05, 0.011, 4, 10, Math.PI).rotateZ(Math.PI).translate(x, -0.085, z), col),
    solid(new TorusGeometry(0.02, 0.006, 4, 8).rotateY(Math.PI / 2), col).translate(x, 0.115, z),
  ];
}

function sheepHead(cx: number, cy: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const at = (g: BufferGeometry, hex: number, x: number, y: number, z: number) => out.push(paint(g.translate(cx + x, cy + y, z), (_a, _b, _c2, o) => o.setHex(hex), true));
  // fluffy wool: a big puff and lots of little ones
  at(new SphereGeometry(0.14, 12, 9), 0xfff4dc, -0.01, 0.02, 0);
  for (const [x, y, z] of [[-0.07, 0.11, 0], [-0.11, 0.03, 0.09], [-0.11, 0.03, -0.09], [-0.03, 0.13, 0.08], [-0.03, 0.13, -0.08], [0.03, 0.14, 0], [-0.13, -0.05, 0.04], [-0.13, -0.05, -0.04], [0.0, -0.07, 0.11], [0.0, -0.07, -0.11]])
    at(new SphereGeometry(0.075, 8, 6), 0xfffaea, x, y, z);
  // face
  at(new SphereGeometry(0.09, 10, 8).scale(1.2, 1, 0.85), 0xecc995, 0.1, -0.01, 0);
  at(new SphereGeometry(0.022, 6, 5), 0xd98c7a, 0.2, -0.03, 0);
  for (const s of [-1, 1]) {
    at(new SphereGeometry(0.032, 7, 6), 0xffffff, 0.15, 0.04, s * 0.05);
    at(new SphereGeometry(0.016, 6, 5), 0x15101a, 0.178, 0.042, s * 0.053);
    at(new SphereGeometry(0.045, 7, 6).scale(0.7, 0.45, 1.5), 0xecc995, -0.01, 0.04, s * 0.155);
    out.push(solid(new TorusGeometry(0.065, 0.02, 6, 14, 4.6).rotateZ(2.4).translate(cx - 0.03, cy + 0.09, s * 0.12), 0xf0d9a0));
  }
  return out;
}

export function goingMerry(): BufferGeometry {
  const parts: BufferGeometry[] = [];

  // ---- hull: planks, cream trim band and a verdigris copper bottom
  const hullGeo = taperZ(new SphereGeometry(1, 30, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(HL, HD, HW));
  parts.push(paint(hullGeo, (_x, y, _z, o) => {
    lerpHex(0x9a6a3a, 0xd9a868, (y + HD) / HD, o);
    o.multiplyScalar(0.88 + 0.12 * Math.sin(y * 52));
    if (y < -0.27) o.lerp(_c.setHex(0x2f6a5c), MathUtils.clamp((-0.27 - y) / 0.08, 0, 1));
    if (y > -0.1 && y < -0.045) o.setHex(0xf8f1e2);
    else if (y >= -0.045 && y < -0.02) o.setHex(0xee9a2c);
  }, true));
  parts.push(paint(taperZ(new CircleGeometry(1, 30).rotateX(-Math.PI / 2).scale(HL, 1, HW)), (_x, _y, _z, o) => o.setHex(0xa9794a)));
  // deck plank lines
  for (let z = -0.24; z <= 0.241; z += 0.06) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let x = -HL; x <= HL; x += 0.02) if (beam(x) > Math.abs(z) + 0.03) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    if (hi > lo) parts.push(rod([lo, 0.004, z], [hi, 0.004, z], 0.004, 0x7a5230, 4));
  }
  // rails: posts and two rails along each side, from the cabin to the bow
  for (const s of [-1, 1]) {
    let prev: [number, number, number] | null = null;
    for (let x = -0.34; x <= 0.88; x += 0.09) {
      const p: [number, number, number] = [x, 0.1, s * beam(x) * 0.96];
      parts.push(rod([p[0], 0, p[2]], p, 0.011, WOOD));
      if (prev) {
        parts.push(rod(prev, p, 0.01, 0x8f6a44));
        parts.push(rod([prev[0], 0.05, prev[2]], [p[0], 0.05, p[2]], 0.007, WOOD));
      }
      prev = p;
    }
  }

  // ---- stern: quarterdeck, windows, roof, flag staff, rudder
  parts.push(paint(taperZ(new BoxGeometry(0.52, 0.22, 0.46, 6, 1, 1).translate(-0.64, 0.11, 0), 1.1), (_x, y, _z, o) => lerpHex(0x6a4527, 0x9a6d3e, y / 0.22, o)));
  parts.push(solid(taperZ(new BoxGeometry(0.58, 0.03, 0.5, 6, 1, 1).translate(-0.64, 0.235, 0), 1.1), 0x4a2c16));
  for (const s of [-1, 1]) for (const x of [-0.5, -0.62, -0.74]) {
    const z = s * (beam(x) * 0.94 + 0.002);
    parts.push(solid(new BoxGeometry(0.07, 0.07, 0.018).translate(x, 0.12, z), 0xf1d98a));
    parts.push(solid(new BoxGeometry(0.075, 0.012, 0.022).translate(x, 0.12, z), 0xf3f0e6));
    parts.push(solid(new BoxGeometry(0.012, 0.075, 0.022).translate(x, 0.12, z), 0xf3f0e6));
  }
  parts.push(rod([-0.86, 0.24, 0], [-0.86, 0.78, 0], 0.012, WOOD));
  parts.push(solid(new BoxGeometry(0.012, 0.13, 0.22).translate(-0.86, 0.7, 0.12), 0x1b1620));
  parts.push(solid(new SphereGeometry(0.032, 6, 5).scale(0.4, 1, 1), 0xf2ead2).translate(-0.86, 0.7, 0.12));
  parts.push(solid(new BoxGeometry(0.03, 0.36, 0.1).translate(-0.97, -0.08, 0), 0x5a3a20));

  // ---- bow: bowsprit and the sheep figurehead
  parts.push(rod([0.7, 0.05, 0], [1.2, 0.24, 0], 0.024, WOOD, 6));
  parts.push(rod([1.04, 0.08, 0], [1.1, 0.3, 0], 0.055, 0x8a5a30, 7));
  parts.push(...sheepHead(1.12, 0.37));

  // white wool-like curls swirling along the bow, as on the real ship
  for (const sd of [-1, 1]) for (const [x, y, r] of [[0.42, 0.0, 0.07], [0.6, 0.0, 0.06], [0.76, 0.0, 0.05]] as const) {
    parts.push(solid(new TorusGeometry(r, 0.016, 5, 14, 4.8).rotateZ(0.6), 0xfffaee).translate(x, y - 0.02, sd * (beam(x) * 0.985 + 0.004)));
    parts.push(solid(new SphereGeometry(r * 0.28, 6, 5), 0xfffaee).translate(x, y - 0.02, sd * (beam(x) * 0.985 + 0.004)));
  }

  // ---- cannons and anchor
  for (const s of [-1, 1]) for (const x of [-0.2, 0.12, 0.44]) {
    const z = s * (beam(x) * 0.96 + 0.045);
    parts.push(solid(new CylinderGeometry(0.022, 0.032, 0.14, 8).rotateX(Math.PI / 2).translate(x, 0.045, z), 0x2a2a32));
    parts.push(solid(new SphereGeometry(0.036, 6, 5), 0x2a2a32).translate(x, 0.045, s * (beam(x) * 0.96 - 0.02)));
  }
  parts.push(...anchor(0.62, beam(0.62) + 0.035));

  // ---- deck: tangerine tree, barrels and crates
  parts.push(solid(new CircleGeometry(0.14, 12).rotateX(-Math.PI / 2).translate(0.28, 0.006, 0), 0x5aa848));
  parts.push(rod([0.28, 0, 0], [0.28, 0.15, 0], 0.014, 0x5c3d24));
  parts.push(paint(new SphereGeometry(0.1, 9, 7).translate(0.28, 0.23, 0), (_x, y, _z, o) => lerpHex(0x2f8a3a, 0x5cb84a, (y - 0.13) / 0.2, o), true));
  parts.push(paint(new SphereGeometry(0.07, 8, 6).translate(0.2, 0.2, 0.04), (_x, _y, _z, o) => o.setHex(0x4aa244), true));
  parts.push(paint(new SphereGeometry(0.065, 8, 6).translate(0.35, 0.21, -0.04), (_x, _y, _z, o) => o.setHex(0x55ad48), true));
  for (const [x, y, z] of [[0.28, 0.33, 0.02], [0.35, 0.26, 0.05], [0.22, 0.27, -0.06], [0.3, 0.17, 0.09], [0.24, 0.18, 0.07], [0.36, 0.2, -0.08], [0.2, 0.22, 0.08]])
    parts.push(solid(new SphereGeometry(0.02, 6, 5), 0xf28a1c).translate(x, y, z));
  parts.push(...barrel(0.12, 0.2), ...barrel(-0.27, -0.13));
  parts.push(solid(new BoxGeometry(0.11, 0.1, 0.11).translate(0.36, 0.05, -0.17).rotateY(0.3), 0x9a6a38));
  parts.push(solid(new BoxGeometry(0.075, 0.075, 0.075).translate(0.35, 0.137, -0.17).rotateY(-0.2), 0xb07c44));
  parts.push(solid(new BoxGeometry(0.115, 0.012, 0.115).translate(0.36, 0.105, -0.17).rotateY(0.3), 0x5a3a20));

  // ---- masts, sails and the crow's nest
  const mast = (mx: number, h: number) => parts.push(paint(new CylinderGeometry(0.026, 0.044, h, 8).translate(mx, h / 2, 0), (_x, y, _z, o) => lerpHex(0x5c3d24, 0x8f6a44, y / h, o), true));
  mast(-0.02, 1.75);
  mast(0.58, 1.4);
  parts.push(...sail(-0.02, 0.32, 0.86, 0.8), ...sail(-0.02, 1.06, 1.5, 0.58));
  parts.push(...sail(0.58, 0.3, 0.78, 0.64), ...sail(0.58, 0.9, 1.2, 0.46));
  parts.push(...jollyRoger(-0.02, 0.6, 0.8));
  parts.push(solid(new CylinderGeometry(0.085, 0.07, 0.07, 10).translate(-0.02, 0.97, 0), 0x7a5230));
  parts.push(solid(new TorusGeometry(0.085, 0.012, 4, 12).rotateX(Math.PI / 2).translate(-0.02, 1.0, 0), 0x4a2f1c));
  for (const [mx, h] of [[-0.02, 1.75], [0.58, 1.4]] as const) {
    parts.push(solid(new SphereGeometry(0.028, 6, 5), 0xe7b84a).translate(mx, h + 0.01, 0));
    parts.push(solid(new BoxGeometry(0.01, 0.07, 0.2).translate(mx - 0.1, h - 0.04, 0.0), 0x1b1620));
  }
  // jib between the foremast and the bowsprit
  const A: [number, number, number] = [0.62, 1.05, 0];
  const B: [number, number, number] = [0.62, 0.36, 0];
  const C: [number, number, number] = [1.1, 0.26, 0];
  const D: [number, number, number] = [0.8, 0.55, 0.06];
  const jib = (flip: boolean) => {
    const f = (a: number[], b: number[], c: number[]) => (flip ? [...a, ...c, ...b] : [...a, ...b, ...c]);
    return tris([...f(A, B, D), ...f(B, C, D), ...f(C, A, D)]);
  };
  for (const flip of [false, true]) parts.push(paint(jib(flip), (_x, y, _z, o) => lerpHex(0xdccfa8, 0xfbf6e6, (y - 0.3) / 0.8, o)));

  // ---- rigging
  const line = (a: [number, number, number], b: [number, number, number]) => parts.push(rod(a, b, 0.005, DARK, 4));
  line([-0.02, 1.75, 0], [0.58, 1.4, 0]);
  line([0.58, 1.4, 0], [1.2, 0.24, 0]);
  line([-0.02, 1.75, 0], [-0.88, 0.25, 0]);
  for (const s of [-1, 1]) {
    for (const [mx, top, a, b] of [[-0.02, 0.95, -0.12, 0.1], [0.58, 0.85, 0.46, 0.68]] as const) {
      line([mx, top, 0], [a, 0.1, s * beam(a) * 0.96]);
      line([mx, top, 0], [b, 0.1, s * beam(b) * 0.96]);
      // ratlines
      for (const k of [0.25, 0.5, 0.75]) {
        const y = 0.1 + (top - 0.1) * k;
        const wa = (1 - k) * beam(a) * 0.96;
        line([mx + (a - mx) * (1 - k), y, s * wa], [mx + (b - mx) * (1 - k), y, s * (1 - k) * beam(b) * 0.96]);
      }
    }
  }

  const all = merge(parts);
  all.rotateY(-0.45);
  all.translate(0, 0.36, 0);
  return all;
}
