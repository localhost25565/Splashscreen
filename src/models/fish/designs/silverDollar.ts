// Silver Dollar: a tall, flat, round-bodied shoaling fish, bright silver with a darker back,
// a tall sail-like dorsal, a long anal fin and a wide forked tail with a faint rosy tint.
import { MathUtils } from "three";
import type { FishDesign, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const CLEAR0 = 0xdfe7ea;
const CLEAR1 = 0xf3f7f8;
const BACK = 0x9fb0b4;
const BELLY = 0xf6f8f9;
const sm = MathUtils.smoothstep;

export const silverDollar: FishDesign = {
  id: "silver",
  shine: 1,
  palette: {
    body: [0xe6edf0, 0xffffff], // silver, bright flank
    fin: [0xe0a0a0, 0xe6edf0], // faint rose base, clear edge
  },
  profile: {
    len: 1,
    t: [0, 0.12, 0.3, 0.55, 0.8, 0.94, 1],
    h: [0.05, 0.16, 0.33, 0.4, 0.34, 0.17, 0.05],
    w: [0.02, 0.04, 0.07, 0.078, 0.066, 0.04, 0.015],
  },
  bodyRes: [28, 16],
  eye: { r: 0.06, ring: 0xd8d2b0 },
  pectoral: { scale: 0.8, c0: CLEAR0, c1: CLEAR1 },
  wave: { k: 3.2, front: 0.15, amp: 0.8 },

  bodyColor({ t, vy, x }, o) {
    const [silver, bright] = this.palette.body;
    o.setHex(silver);
    // bright, mirror-like flank with a soft darker back and pale belly
    o.lerp(tmpColor.setHex(bright), sm(1 - Math.abs(vy + 0.1), 0.2, 0.9) * 0.9);
    o.lerp(tmpColor.setHex(BACK), sm(vy, 0.45, 0.95));
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.5, 0.95) * 0.8);
    // faint scale sheen
    o.multiplyScalar(0.96 + 0.04 * Math.sin(t * 60 + vy * 14 + x * 30));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail([[0.06, tz - 0.01], [0.17, -0.55], [0.3, -0.7], [0.25, -0.76], [0.12, -0.66], [0.0, -0.62], [-0.12, -0.66], [-0.25, -0.76], [-0.3, -0.7], [-0.17, -0.55], [-0.06, tz - 0.01]], 0xe8b0b0, CLEAR1);
    const dr: P2 = [top(0.5) - 0.05, z(0.5)];
    const dorsal = place(fin(dr, [[top(0.62) - 0.01, z(0.62)], [top(0.58) + 0.18, z(0.56)], [top(0.5) + 0.28, z(0.45)], [top(0.38) + 0.14, z(0.33)], [top(0.34) - 0.01, z(0.34)]], CLEAR0, CLEAR1, 24), dr, DX);
    const ar: P2 = [bot(0.38) + 0.05, z(0.38)];
    const anal = place(fin(ar, [[bot(0.62) + 0.01, z(0.62)], [bot(0.52) - 0.1, z(0.5)], [bot(0.36) - 0.16, z(0.3)], [bot(0.2) - 0.08, z(0.18)], [bot(0.2) + 0.01, z(0.2)]], 0xe8b8b8, CLEAR1, 24), ar, -DX);
    return [tailFin, dorsal, anal];
  },
};
