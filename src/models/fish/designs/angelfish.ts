// Freshwater Angelfish: a tall, kite-shaped silver cichlid. The body is a thin disc; a swept-back dorsal and anal
// fin make the triangle, and two long filaments trail from the ventrals. Black bars run through the eye, the
// middle of the body (up into both fins) and the tail base.
import { MathUtils } from "three";
import type { Color } from "three";
import type { FishDesign, FinShade, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const SILVER = 0xdfe5e4;
const BACK = 0x8d9a94;
const BELLY = 0xf4f6f2;
const BAR = 0x1c1c1e;
const CLEAR0 = 0xcfd8d6;
const CLEAR1 = 0xeef2f0;
const sm = MathUtils.smoothstep;
/** bar centres from the nose back: eye bar, a faint second bar, the main bar, the tail-base bar */
const BARS: [number, number, number][] = [[0.86, 0.035, 0.85], [0.68, 0.03, 0.3], [0.46, 0.05, 1], [0.12, 0.04, 0.8]];

/** how dark the bars are at body position t */
function barAt(t: number) {
  let b = 0;
  for (const [c, w, k] of BARS) b = Math.max(b, (1 - sm(Math.abs(t - c), w * 0.5, w * 1.5)) * k);
  return b;
}

/** A fin that carries the main bar up into it and fades to clear toward the rim (t of the fin's z is looked up from z). */
function barredFin(c0: number, c1: number, zOf: (t: number) => number, strength = 1): FinShade {
  const shade: FinShade = (_y, z, u, _ang, out: Color) => {
    // z → body t, undone from zOf(t) = -0.5 + t
    const t = z - zOf(0);
    out.setHex(c0).lerp(tmpColor.setHex(c1), Math.pow(u, 0.8));
    const bar = Math.max(1 - sm(Math.abs(t - 0.44), 0.02, 0.07), (1 - sm(Math.abs(t - 0.24), 0.01, 0.04)) * 0.4);
    out.lerp(tmpColor.setHex(BAR), bar * (1 - sm(u, 0.6, 0.97)) * 0.95 * strength);
  };
  shade.rings = 8;
  return shade;
}

export const angelfish: FishDesign = {
  id: "angel",
  shine: 0.5,
  palette: {
    body: [SILVER, BAR],
    fin: [CLEAR0, CLEAR1],
  },
  profile: {
    len: 1,
    t: [0, 0.1, 0.28, 0.5, 0.72, 0.9, 1],
    h: [0.045, 0.085, 0.19, 0.26, 0.24, 0.16, 0.04],
    w: [0.014, 0.026, 0.042, 0.05, 0.043, 0.03, 0.011],
    y: [0, 0, 0, 0, 0.01, 0.015, 0.0],
  },
  bodyRes: [40, 18],
  eye: { r: 0.05, ring: 0xd0442c },
  pectoral: { scale: 0.9, c0: CLEAR0, c1: CLEAR1 },
  wave: { k: 2.4, front: 0.25, amp: 0.55 },

  bodyColor({ t, vy }, o) {
    o.setHex(SILVER);
    o.lerp(tmpColor.setHex(BACK), sm(vy, 0.15, 0.95) * 0.75);
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.2, 0.9) * 0.9);
    // a warm blush on the forehead and gill cover
    o.lerp(tmpColor.setHex(0xe7d8c0), sm(t, 0.78, 0.95) * sm(vy, -0.2, 0.8) * 0.35);
    // the bars wrap round the body and fade out on the belly
    o.lerp(tmpColor.setHex(BAR), barAt(t) * (1 - sm(-vy, 0.55, 0.95)) * 0.92);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // fan tail with a soft, gently scalloped edge
    const tailFin = tail(
      [[0.04, tz - 0.01], [0.12, -0.52], [0.2, -0.6], [0.19, -0.68], [0.08, -0.7], [0.0, -0.68], [-0.08, -0.7], [-0.19, -0.68], [-0.2, -0.6], [-0.12, -0.52], [-0.04, tz - 0.01]],
      CLEAR0, CLEAR1, barredFin(CLEAR0, CLEAR1, z, 0),
    );
    // dorsal: a tall sail, highest toward the back, swept into a point
    const dr: P2 = [top(0.62) - 0.05, z(0.62)];
    const dorsal = place(
      fin(dr, [[top(0.66) - 0.02, z(0.66)], [top(0.58) + 0.12, z(0.58)], [top(0.46) + 0.3, z(0.44)], [top(0.34) + 0.5, z(0.28)], [top(0.28) + 0.3, z(0.16)], [top(0.2) + 0.04, z(0.1)], [top(0.2) - 0.03, z(0.14)]], CLEAR0, CLEAR1, 36, 0.85, barredFin(CLEAR0, CLEAR1, z)),
      dr,
      DX,
    );
    // anal: the same sail mirrored under the belly
    const ar: P2 = [bot(0.58) + 0.05, z(0.58)];
    const anal = place(
      fin(ar, [[bot(0.62) + 0.02, z(0.62)], [bot(0.54) - 0.1, z(0.52)], [bot(0.42) - 0.28, z(0.4)], [bot(0.3) - 0.46, z(0.27)], [bot(0.25) - 0.28, z(0.16)], [bot(0.18) - 0.04, z(0.1)], [bot(0.18) + 0.03, z(0.14)]], CLEAR0, CLEAR1, 36, 0.85, barredFin(CLEAR0, CLEAR1, z)),
      ar,
      -DX,
    );
    // ventral filaments: two long threads, one each side, trailing down and back
    const filaments = [1, -1].map((side) => {
      const vr: P2 = [bot(0.66) + 0.05, z(0.66)];
      return place(
        fin(vr, [[bot(0.7) + 0.01, z(0.7)], [bot(0.6) - 0.18, z(0.58)], [bot(0.5) - 0.36, z(0.44)], [bot(0.47) - 0.42, z(0.4)], [bot(0.55) - 0.3, z(0.5)], [bot(0.66) - 0.1, z(0.64)]], 0xdfe6e4, 0xf4f6f4, 14),
        vr,
        side * 0.03,
      );
    });
    return [tailFin, dorsal, anal, ...filaments];
  },
};
