// Red Piranha: a deep, flat-sided oval with a blunt head and an underbite, speckled silver-grey over a red-orange
// belly and throat. Dark, long-based dorsal with a tiny adipose fin behind it, a red long anal fin and a
// squared tail with a black band at its edge.
import { ConeGeometry, MathUtils } from "three";
import type { BufferGeometry } from "three";
import { blob } from "../../critters/kit";
import { paint } from "../../geo";
import type { FishDesign, FinShade, P2 } from "../kit";
import { fin, place, sample, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const BACK = 0x3e4a52;
const SILVER = 0xaab6ba;
const RED = 0xd8421c;
const ORANGE = 0xee7a2a;
const DARK = 0x242a30;
const NOSE_UP = 0.0;

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  h: [0.05, 0.095, 0.185, 0.25, 0.235, 0.17, 0.08],
  w: [0.02, 0.034, 0.058, 0.07, 0.064, 0.048, 0.022],
  y: [0, 0, 0, -0.005, -0.01, -0.012, NOSE_UP - 0.02],
};

function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

/** tiny dark spangles: the same dots every time */
function speckle(y: number, z: number, x: number) {
  const a = Math.sin(z * 85 + 1.1) * Math.sin(y * 85 + x * 30);
  return a;
}

export const piranha: FishDesign = {
  id: "piranha",
  shine: 0.45,
  palette: { body: [SILVER, RED], fin: [DARK, RED] },
  profile: PROFILE,
  bodyRes: [90, 28],
  eye: { r: 0.042, ring: 0xc81410 },
  pectoral: { scale: 0.7, c0: ORANGE, c1: 0xf4b070 },
  wave: { k: 3.4, front: 0.22, amp: 0.8 },

  bodyColor({ t, vy, x, y, z }, o) {
    o.setHex(SILVER);
    // dark olive back fading to silver flanks
    o.lerp(tmpColor.setHex(BACK), sm(vy, 0.0, 0.85) * 0.9);
    // a red-orange blush on the flank and belly, strongest under the head and throat
    const blush = sm(-vy, -0.25, 0.7) * (0.35 + 0.65 * sm(t, 0.25, 0.8));
    o.lerp(tmpColor.setHex(ORANGE), blush * 0.75);
    o.lerp(tmpColor.setHex(RED), sm(-vy, 0.35, 0.95) * (0.5 + 0.5 * sm(t, 0.4, 0.9)));
    // dark spangles over the back and flanks, none on the belly
    o.lerp(tmpColor.setHex(DARK), sm(speckle(y, z, x), 0.55, 0.8) * (1 - sm(-vy, -0.1, 0.5)) * 0.8 * sm(t, 0.1, 0.4));
    // a dark mask over the face and a red gill cover
    o.lerp(tmpColor.setHex(DARK), sm(t, 0.9, 1) * sm(vy, -0.3, 0.7) * 0.75);
    o.lerp(tmpColor.setHex(RED), sm(t, 0.76, 0.82) * (1 - sm(t, 0.88, 0.94)) * sm(-vy, -0.5, 0.2) * 0.5);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // tail: squared, silver-grey with a broad black band along the trailing edge
    const tailShade: FinShade = (_y, zz, u, _a, out) => {
      out.setHex(0xb4b8b8).lerp(tmpColor.setHex(0xd8603a), 0.12 * (1 - sm(u, 0.3, 0.6)));
      out.lerp(tmpColor.setHex(DARK), sm(u, 0.5, 0.78));
      void zz;
    };
    tailShade.rings = 6;
    const tailFin = tail(
      [[0.04, tz - 0.01], [0.11, -0.54], [0.19, -0.62], [0.2, -0.7], [0.0, -0.66], [-0.2, -0.7], [-0.19, -0.62], [-0.11, -0.54], [-0.04, tz - 0.01]],
      0xc8c0b8, DARK, tailShade,
    );
    // dorsal: long based, low and dark, tallest at the front
    const dr: P2 = [top(0.62) - 0.05, z(0.62)];
    const dorsal = place(
      fin(dr, [[top(0.72) - 0.01, z(0.72)], [top(0.66) + 0.08, z(0.66)], [top(0.56) + 0.14, z(0.56)], [top(0.42) + 0.08, z(0.42)], [top(0.34) - 0.01, z(0.34)]], 0x4a5660, DARK, 28),
      dr,
      DX,
    );
    // adipose fin: a small dark bump on the back just before the tail
    const ad: P2 = [top(0.2) - 0.02, z(0.2)];
    const adipose = place(fin(ad, [[top(0.23), z(0.23)], [top(0.2) + 0.04, z(0.19)], [top(0.17), z(0.16)]], DARK, DARK, 10), ad, DX);
    // anal: long, red-orange with a dark edge
    const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
    const anal = place(
      fin(ar, [[bot(0.58) + 0.01, z(0.58)], [bot(0.52) - 0.1, z(0.5)], [bot(0.4) - 0.14, z(0.38)], [bot(0.28) - 0.1, z(0.25)], [bot(0.22) + 0.01, z(0.22)]], RED, 0x7a2018, 24, 1.1),
      ar,
      -DX,
    );
    // pelvic pair: small and orange, tucked under the belly
    const vr: P2 = [bot(0.6) + 0.03, z(0.6)];
    const ventral = place(fin(vr, [[bot(0.64) + 0.01, z(0.64)], [bot(0.6) - 0.08, z(0.56)], [bot(0.54) - 0.09, z(0.5)], [bot(0.52) + 0.01, z(0.54)]], ORANGE, 0xf2a060, 14), vr, 0.04);

    // underbite: a heavy, upturned lower jaw juts out well past the blunt snout, packed with teeth
    const nose = z(1);
    const jawY = sample(PROFILE.y, PROFILE.t, 1) - 0.052;
    const jaw = blob([0, jawY, nose - 0.03], [0.062, 0.055, 0.14], (_x, yy, _z, o) => o.setHex(0x3a444a).lerp(tmpColor.setHex(RED), sm(-yy, 0.1, 0.9) * 0.5), [-0.16, 0, 0], [18, 14]);
    // triangular white teeth along the jaw's rim (pointing up) and a few from the upper lip (pointing down)
    const tooth = (x: number, y: number, zz: number, down: boolean, k = 1) => {
      const g = paint(new ConeGeometry(0.0125 * k, 0.062 * k, 7), (_x, yy, _z, o) => o.setHex(0xfaf6ea).lerp(tmpColor.setHex(0xc8c0a8), sm(-yy, 0, 0.03) * 0.5), true);
      if (down) g.rotateX(Math.PI);
      g.translate(x, y, zz);
      return g;
    };
    const teeth: BufferGeometry[] = [];
    // fangs along both sides of the lower jaw, big at the front, and a few hanging from the upper lip
    for (const side of [1, -1]) {
      for (let i = 0; i < 6; i++) teeth.push(tooth(side * (0.036 - i * 0.003), jawY + 0.04 + 0.002 * i, nose + 0.075 - i * 0.026, false, i % 2 ? 0.8 : 1.05));
    }
    teeth.push(tooth(0, jawY + 0.046, nose + 0.1, false, 1.1));
    for (const side of [1, -1]) {
      for (let i = 0; i < 4; i++) teeth.push(tooth(side * (0.03 - i * 0.002), sample(PROFILE.y, PROFILE.t, 1) - 0.03 - 0.002 * i, nose + 0.012 - i * 0.026, true, 0.75));
    }
    // a heavy, dark brow ridge over each eye makes it glare
    const ez = z(0.85), er = 0.042;
    const ew = sample(PROFILE.w, PROFILE.t, 0.85) * 0.8;
    const ey = sample(PROFILE.h, PROFILE.t, 0.85) * 0.28 + sample(PROFILE.y, PROFILE.t, 0.85);
    const brows = [1, -1].map((side) => blob([side * ew * 0.92, ey + er * 1.25, ez + 0.006], [0.02, 0.016, 0.07], 0x1b2025, [0.5, side * -0.1, 0], [10, 8]));
    return [tailFin, dorsal, adipose, anal, ventral, plain(jaw), ...teeth.map(plain), ...brows.map(plain)];
  },
};
