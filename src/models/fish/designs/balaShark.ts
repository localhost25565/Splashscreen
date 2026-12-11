// Bala Shark: a slim, silver torpedo with big eyes. A tall, pointed dorsal, a deeply forked tail, and every fin
// yellowish at the base with a bold black edge.
import { MathUtils } from "three";
import type { FishDesign, P2 } from "../kit";
import type { FinShade } from "../kit";
import { fin, place, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const SILVER = 0xd2d9db;
const BACK = 0x8d9a8c;
const BELLY = 0xf6f8f6;
const YEL = 0xe6dc9a;
const BLACK = 0x15171a;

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
    h: [0.04, 0.075, 0.12, 0.142, 0.125, 0.09, 0.035],
    w: [0.016, 0.03, 0.046, 0.054, 0.049, 0.036, 0.015],
  },
  bodyRes: [48, 18],
  eye: { r: 0.05, ring: 0xd8d2b0 },
  pectoral: { scale: 0.85, c0: YEL, c1: BLACK },
  wave: { k: 3.4, front: 0.2, amp: 0.8 },

  bodyColor({ t, vy }, o) {
    o.setHex(SILVER);
    // bright mirror flank, olive-grey back, white belly
    o.lerp(tmpColor.setHex(0xffffff), sm(1 - Math.abs(vy + 0.05), 0.3, 0.95) * 0.55);
    o.lerp(tmpColor.setHex(BACK), sm(vy, 0.35, 0.95) * 0.85);
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.3, 0.9) * 0.9);
    // a faint warm tint on the snout
    o.lerp(tmpColor.setHex(0xb8b49a), sm(t, 0.93, 1) * 0.3);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail(
      [[0.05, tz - 0.01], [0.1, -0.52], [0.22, -0.7], [0.27, -0.8], [0.17, -0.67], [0.0, -0.58], [-0.17, -0.67], [-0.27, -0.8], [-0.22, -0.7], [-0.1, -0.52], [-0.05, tz - 0.01]],
      YEL, BLACK, edged(0.4),
    );
    // dorsal: tall and pointed, swept a little back, yellow at the base and black at the tip
    const dr: P2 = [top(0.56) - 0.04, z(0.56)];
    const dorsal = place(
      fin(dr, [[top(0.66) - 0.01, z(0.66)], [top(0.6) + 0.18, z(0.56)], [top(0.5) + 0.3, z(0.46)], [top(0.42) + 0.12, z(0.38)], [top(0.4) - 0.01, z(0.4)]], YEL, BLACK, 24, 0.85, edged(0.5)),
      dr,
      DX,
    );
    const ar: P2 = [bot(0.34) + 0.03, z(0.34)];
    const anal = place(
      fin(ar, [[bot(0.44) + 0.01, z(0.44)], [bot(0.38) - 0.13, z(0.36)], [bot(0.26) - 0.14, z(0.24)], [bot(0.22) + 0.01, z(0.24)]], YEL, BLACK, 20, 0.85, edged(0.5)),
      ar,
      -DX,
    );
    const vr: P2 = [bot(0.58) + 0.03, z(0.58)];
    const ventral = place(fin(vr, [[bot(0.62) + 0.01, z(0.62)], [bot(0.58) - 0.09, z(0.54)], [bot(0.52) - 0.1, z(0.47)], [bot(0.5) + 0.01, z(0.51)]], YEL, BLACK, 14, 0.85, edged(0.5)), vr, 0.03);
    return [tailFin, dorsal, anal, ventral];
  },
};
