// Bala Shark: a slim, silver torpedo with big eyes. A tall, pointed dorsal, a deeply forked tail, and every fin
// yellowish at the base with a bold black edge.
import { MathUtils } from "three";
import type { FishDesign, P2 } from "../kit";
import type { FinShade } from "../kit";
import { fin, place, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const SILVER = 0xc9cfcc;
const BRONZE = 0xb89a66;
const BACK = 0x5f5d44;
const BELLY = 0xf0f2ee;
/** fins: smoky grey-brown, going to black at the edge */
const YEL = 0x8f8272;
const BLACK = 0x14161a;

/** yellow at the base, a bold black edge from `from` of the way out */
const edged = (from: number): FinShade => {
  const f: FinShade = (_y, _z, u, _a, out) => {
    out.setHex(YEL).lerp(tmpColor.setHex(BLACK), sm(u, from, from + 0.25));
  };
  f.rings = 6;
  return f;
};

export const balaShark: FishDesign = {
  id: "bala",
  shine: 0.9,
  palette: { body: [SILVER, 0xffffff], fin: [YEL, BLACK] },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
    h: [0.045, 0.088, 0.155, 0.178, 0.148, 0.088, 0.03],
    w: [0.018, 0.032, 0.05, 0.058, 0.052, 0.038, 0.016],
  },
  bodyRes: [100, 24],
  eye: { r: 0.046, ring: 0xc89a40 },
  pectoral: { scale: 0.85, c0: YEL, c1: BLACK },
  wave: { k: 3.4, front: 0.2, amp: 0.8 },

  bodyColor({ t, vy }, o) {
    o.setHex(SILVER);
    o.lerp(tmpColor.setHex(0xffffff), sm(1 - Math.abs(vy + 0.1), 0.3, 0.95) * 0.35);
    // olive-brown back, bronze over the upper flank, white belly
    o.lerp(tmpColor.setHex(BRONZE), sm(vy, -0.3, 0.5) * 0.7);
    o.lerp(tmpColor.setHex(BACK), sm(vy, 0.45, 0.95) * 0.9);
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.25, 0.85) * 0.9);
    // big scales in staggered rows, each with a darker rim (kept soft so it never aliases)
    const rows = 9;
    const row = (vy * 0.5 + 0.5) * rows;
    const r = Math.floor(row);
    const u = t * 30 + (r % 2) * 0.5;
    const cx = 0.5 - 0.5 * Math.cos((u - Math.floor(u)) * Math.PI * 2);
    const cy = 0.5 - 0.5 * Math.cos((row - r) * Math.PI * 2);
    const rim = 1 - Math.min(cx, cy) ** 0.5;
    const scales = sm(t, 0.04, 0.2) * (1 - sm(t, 0.84, 0.92));
    o.lerp(tmpColor.setHex(0x6b5f45), rim * scales * 0.5 * (0.4 + 0.6 * sm(vy, -0.6, 0.5)));
    // a warm golden snout and cheek
    o.lerp(tmpColor.setHex(0xb89a62), sm(t, 0.86, 0.97) * sm(vy, -0.5, 0.5) * 0.35);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // tail: deeply forked, each lobe ending in a blunt, rounded tip
    const tailFin = tail(
      [[0.05, tz - 0.01], [0.1, -0.52], [0.2, -0.68], [0.25, -0.77], [0.25, -0.83], [0.2, -0.84], [0.14, -0.76], [0.07, -0.64], [0.0, -0.6], [-0.07, -0.64], [-0.14, -0.76], [-0.2, -0.84], [-0.25, -0.83], [-0.25, -0.77], [-0.2, -0.68], [-0.1, -0.52], [-0.05, tz - 0.01]],
      YEL, BLACK, edged(0.3),
    );
    // dorsal: tall, with a soft rounded tip swept a little back
    const dr: P2 = [top(0.56) - 0.04, z(0.56)];
    const dorsal = place(
      fin(dr, [[top(0.66) - 0.01, z(0.66)], [top(0.61) + 0.14, z(0.57)], [top(0.54) + 0.25, z(0.5)], [top(0.47) + 0.26, z(0.44)], [top(0.42) + 0.17, z(0.4)], [top(0.4) + 0.04, z(0.38)], [top(0.4) - 0.01, z(0.4)]], YEL, BLACK, 28, 0.85, edged(0.5)),
      dr,
      DX,
    );
    const ar: P2 = [bot(0.34) + 0.03, z(0.34)];
    const anal = place(
      fin(ar, [[bot(0.44) + 0.01, z(0.44)], [bot(0.39) - 0.1, z(0.37)], [bot(0.31) - 0.15, z(0.29)], [bot(0.25) - 0.1, z(0.23)], [bot(0.22) + 0.01, z(0.23)]], YEL, BLACK, 24, 0.85, edged(0.5)),
      ar,
      -DX,
    );
    const vr: P2 = [bot(0.58) + 0.03, z(0.58)];
    const ventral = place(fin(vr, [[bot(0.62) + 0.01, z(0.62)], [bot(0.58) - 0.07, z(0.55)], [bot(0.53) - 0.1, z(0.5)], [bot(0.5) - 0.06, z(0.47)], [bot(0.5) + 0.01, z(0.5)]], YEL, BLACK, 16, 0.85, edged(0.5)), vr, 0.03);
    return [tailFin, dorsal, anal, ventral];
  },
};
