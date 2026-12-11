// Red Piranha: a deep, round-bellied body with a huge blunt head and a steep forehead, a wide-open mouth of big
// jagged teeth (the heavy lower jaw juts out and drops), a glaring red eye under a brow ridge, steel-blue back with
// pale flecks over a red-orange belly, a tall triangular teal dorsal and a small dark forked tail.
import { ConeGeometry, MathUtils } from "three";
import type { BufferGeometry } from "three";
import { blob } from "../../critters/kit";
import { paint } from "../../geo";
import type { FishDesign, FinShade, P2 } from "../kit";
import { fin, place, sample, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const BACK = 0x34495a;
const SILVER = 0x8da0ac;
const RED = 0xd8421c;
const ORANGE = 0xee7a2a;
const DARK = 0x1f2a32;
const TEAL = 0x3f6670;
const FLECK = 0xe8f0f0;

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  // deepest at the shoulders, and the head stays tall right to the blunt face
  h: [0.05, 0.095, 0.2, 0.295, 0.295, 0.255, 0.17],
  w: [0.02, 0.034, 0.058, 0.072, 0.07, 0.055, 0.03],
  y: [0, 0, 0, -0.008, -0.015, -0.02, -0.035],
};

function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

/** pale flecks on the upper flank: the same dots every time */
function fleck(y: number, z: number, x: number) {
  return Math.sin(z * 95 + 1.1) * Math.sin(y * 95 + x * 30) * Math.sin(z * 37 - y * 29);
}

export const piranha: FishDesign = {
  id: "piranha",
  shine: 0.45,
  palette: { body: [SILVER, RED], fin: [TEAL, RED] },
  profile: PROFILE,
  bodyRes: [100, 30],
  eye: { r: 0.05, ring: 0xd01810 },
  pectoral: { scale: 0.8, c0: ORANGE, c1: 0xf4b070 },
  wave: { k: 3.4, front: 0.22, amp: 0.8 },

  bodyColor({ t, vy, x, y, z }, o) {
    o.setHex(SILVER);
    // blue-grey back fading into a silvery flank
    o.lerp(tmpColor.setHex(BACK), sm(vy, -0.1, 0.8) * 0.95);
    // red-orange from the belly up, strongest under the chin and gills
    o.lerp(tmpColor.setHex(ORANGE), sm(-vy, -0.3, 0.55) * 0.8);
    o.lerp(tmpColor.setHex(RED), sm(-vy, 0.3, 0.95) * (0.55 + 0.45 * sm(t, 0.4, 0.9)));
    // pale silver flecks over the back and upper flank
    o.lerp(tmpColor.setHex(FLECK), sm(fleck(y, z, x), 0.34, 0.5) * sm(vy, -0.35, 0.3) * 0.7 * sm(t, 0.08, 0.5) * (1 - sm(t, 0.78, 0.84)));
    // the cheek: a darker rim marks the gill cover, a warm orange patch inside it
    o.lerp(tmpColor.setHex(DARK), (1 - sm(Math.abs(t - 0.77), 0.0, 0.018)) * (1 - sm(Math.abs(vy + 0.1), 0.5, 0.8)) * 0.55);
    o.lerp(tmpColor.setHex(0xc8803c), sm(t, 0.78, 0.82) * (1 - sm(t, 0.9, 0.96)) * sm(-vy, -0.6, 0.1) * 0.55);
    // a dark, grim face
    o.lerp(tmpColor.setHex(DARK), sm(t, 0.95, 1) * 0.55);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // small, dark forked tail with a pale rim
    const tailShade: FinShade = (_y, _zz, u, _a, out) => {
      out.setHex(0x4a6672).lerp(tmpColor.setHex(DARK), sm(u, 0.2, 0.7));
      out.lerp(tmpColor.setHex(0x9ab6bc), sm(u, 0.78, 0.95) * 0.6);
    };
    tailShade.rings = 6;
    const tailFin = tail(
      [[0.04, tz - 0.01], [0.1, -0.54], [0.17, -0.63], [0.2, -0.72], [0.1, -0.67], [0.0, -0.6], [-0.1, -0.67], [-0.2, -0.72], [-0.17, -0.63], [-0.1, -0.54], [-0.04, tz - 0.01]],
      TEAL, DARK, tailShade,
    );
    // dorsal: a tall triangle, teal, with a long sloping back edge
    const dr: P2 = [top(0.6) - 0.06, z(0.6)];
    const dorsal = place(
      fin(dr, [[top(0.7) - 0.01, z(0.7)], [top(0.65) + 0.14, z(0.64)], [top(0.58) + 0.22, z(0.56)], [top(0.46) + 0.14, z(0.45)], [top(0.34) + 0.03, z(0.34)], [top(0.3) - 0.02, z(0.32)]], TEAL, DARK, 30, 1.1),
      dr,
      DX,
    );
    // adipose fin: a small dark bump before the tail
    const ad: P2 = [top(0.2) - 0.02, z(0.2)];
    const adipose = place(fin(ad, [[top(0.23), z(0.23)], [top(0.2) + 0.04, z(0.19)], [top(0.17), z(0.16)]], DARK, DARK, 10), ad, DX);
    // anal: long, red
    const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
    const anal = place(
      fin(ar, [[bot(0.58) + 0.01, z(0.58)], [bot(0.52) - 0.1, z(0.5)], [bot(0.4) - 0.14, z(0.38)], [bot(0.28) - 0.1, z(0.25)], [bot(0.22) + 0.01, z(0.22)]], RED, 0x7a2018, 24, 1.1),
      ar,
      -DX,
    );
    const vr: P2 = [bot(0.62) + 0.03, z(0.62)];
    const ventral = place(fin(vr, [[bot(0.66) + 0.01, z(0.66)], [bot(0.62) - 0.1, z(0.57)], [bot(0.55) - 0.11, z(0.5)], [bot(0.53) + 0.01, z(0.55)]], ORANGE, 0xf2a060, 14), vr, 0.04);

    // ---- the mouth: wide open, a heavy lower jaw dropped and thrust forward, interlocking teeth
    const nose = z(1);
    const noseY = sample(PROFILE.y, PROFILE.t, 1);
    const mouthY = noseY - 0.04; // the lip line of the upper jaw
    const jawTop = mouthY - 0.1; // the lower jaw's rim: a gap between the two
    const jaw = blob([0, jawTop - 0.045, nose - 0.02], [0.085, 0.055, 0.165], (_x, yy, _z, o) => o.setHex(0x3a4650).lerp(tmpColor.setHex(RED), sm(-yy, 0.1, 0.9) * 0.55), [-0.22, 0, 0], [20, 14]);
    // the dark inside of the mouth, between the jaws
    const gape = blob([0, mouthY - 0.05, nose - 0.03], [0.065, 0.055, 0.12], 0x2a1418, [0, 0, 0], [14, 10]);
    const tooth = (x: number, y: number, zz: number, down: boolean, k = 1) => {
      const g = paint(new ConeGeometry(0.0155 * k, 0.088 * k, 7), (_x, yy, _z, o) => o.setHex(0xfaf6ea).lerp(tmpColor.setHex(0xc8c0a8), sm(-yy, 0, 0.035) * 0.5), true);
      if (down) g.rotateX(Math.PI);
      g.translate(x, y + (down ? -0.044 * k : 0.044 * k), zz);
      return g;
    };
    const teeth: BufferGeometry[] = [];
    // lower teeth: pointing up from the jaw rim, big at the front
    for (const side of [1, -1]) {
      for (let i = 0; i < 7; i++) teeth.push(tooth(side * (0.014 + 0.007 * i), jawTop + 0.002 * i, nose + 0.09 - i * 0.026, false, (i % 2 ? 0.85 : 1.15) * (1 - i * 0.04)));
    }
    teeth.push(tooth(0, jawTop, nose + 0.105, false, 1.2));
    // upper teeth: pointing down from the upper lip
    for (const side of [1, -1]) {
      for (let i = 0; i < 6; i++) teeth.push(tooth(side * (0.016 + 0.007 * i), mouthY + 0.002 * i, nose + 0.02 - i * 0.025, true, (i % 2 ? 0.8 : 1.05) * (1 - i * 0.05)));
    }
    // a heavy dark brow ridge over each eye makes it glare
    const ez = z(0.85), er = 0.05;
    const ew = sample(PROFILE.w, PROFILE.t, 0.85) * 0.8;
    const ey = sample(PROFILE.h, PROFILE.t, 0.85) * 0.28 + sample(PROFILE.y, PROFILE.t, 0.85);
    const brows = [1, -1].map((side) => blob([side * ew * 0.95, ey + er * 1.2, ez + 0.01], [0.022, 0.017, 0.075], 0x1b2025, [0.45, side * -0.1, 0], [10, 8]));
    return [tailFin, dorsal, adipose, anal, ventral, plain(jaw), plain(gape), ...teeth.map(plain), ...brows.map(plain)];
  },
};
