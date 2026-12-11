// Red Piranha: a deep, flat-sided oval with a blunt head and an underbite, speckled silver-grey over a red-orange
// belly and throat. Dark, long-based dorsal with a tiny adipose fin behind it, a red long anal fin and a
// squared tail with a black band at its edge.
import { MathUtils } from "three";
import type { BufferGeometry } from "three";
import { blob } from "../../critters/kit";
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
  eye: { r: 0.05, ring: ORANGE },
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
    o.lerp(tmpColor.setHex(DARK), sm(t, 0.93, 1) * sm(vy, -0.2, 0.7) * 0.5);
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

    // underbite: a heavy lower jaw juts out in front of the blunt snout, dark-lipped
    const nose = z(1);
    const jawY = sample(PROFILE.y, PROFILE.t, 1) - 0.055;
    const jaw = blob([0, jawY, nose - 0.075], [0.052, 0.045, 0.11], (_x, yy, _z, o) => o.setHex(0x4a555c).lerp(tmpColor.setHex(RED), sm(-yy, 0.1, 0.9) * 0.55), [-0.1, 0, 0], [16, 12]);
    return [tailFin, dorsal, adipose, anal, ventral, plain(jaw)];
  },
};
