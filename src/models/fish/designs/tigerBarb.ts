// Tiger Barb: a short, deep golden-yellow body with four bold black vertical bars, a red snout,
// a black dorsal fin edged in red, and red-orange ventral, anal and tail fins.
import { MathUtils } from "three";
import type { FishDesign, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const GOLD = 0xe8b43a;
const BAR = 0x15130f;
const BELLY = 0xf4e3a8;
const RED = 0xe0381f;
const FIN_RED = 0xd8452a;
const sm = MathUtils.smoothstep;
/** bar centres from the nose back: through the eye, under the dorsal, mid body, tail base */
const BARS = [0.9, 0.66, 0.43, 0.2];

export const tigerBarb: FishDesign = {
  id: "barb",
  palette: {
    body: [GOLD, BAR],
    fin: [FIN_RED, 0xf0a070],
  },
  profile: {
    len: 1,
    t: [0, 0.12, 0.34, 0.58, 0.82, 0.94, 1],
    h: [0.05, 0.09, 0.19, 0.24, 0.19, 0.11, 0.035],
    w: [0.025, 0.04, 0.07, 0.082, 0.07, 0.048, 0.02],
  },
  bodyRes: [34, 16],
  eye: { r: 0.05, ring: 0xd04020 },
  pectoral: { scale: 0.6, c0: 0xe6c070, c1: 0xf4dca0 },

  bodyColor({ t, vy }, o) {
    const [gold, bar] = this.palette.body;
    o.setHex(gold);
    // pale belly, faint darker back
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.15, 0.9) * 0.85);
    o.lerp(tmpColor.setHex(0xb88a22), sm(vy, 0.55, 1) * 0.5);
    // red snout
    o.lerp(tmpColor.setHex(RED), sm(t, 0.95, 0.99) * 0.7);
    // bold black bars, soft edged, fading out toward the belly
    let b = 0;
    for (const c of BARS) b = Math.max(b, 1 - sm(Math.abs(t - c), 0.022, 0.05));
    o.lerp(tmpColor.setHex(bar), b * (1 - sm(-vy, 0.5, 0.95)) * 0.95);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    const tailFin = tail([[0.05, tz - 0.01], [0.13, -0.55], [0.22, -0.68], [0.18, -0.73], [0.09, -0.65], [0.0, -0.61], [-0.09, -0.65], [-0.18, -0.73], [-0.22, -0.68], [-0.13, -0.55], [-0.05, tz - 0.01]], FIN_RED, 0xf0a878);
    // dorsal: black with a red edge (shaded by distance from the root)
    const dr: P2 = [top(0.5) - 0.04, z(0.5)];
    const dorsal = place(
      fin(dr, [[top(0.66) - 0.01, z(0.66)], [top(0.6) + 0.1, z(0.58)], [top(0.5) + 0.2, z(0.46)], [top(0.38) + 0.1, z(0.36)], [top(0.32) - 0.01, z(0.34)]], BAR, RED, 24, 1.4),
      dr,
      DX,
    );
    const ar: P2 = [bot(0.32) + 0.04, z(0.32)];
    const anal = place(fin(ar, [[bot(0.46) + 0.01, z(0.46)], [bot(0.4) - 0.07, z(0.38)], [bot(0.28) - 0.09, z(0.22)], [bot(0.2) - 0.03, z(0.17)], [bot(0.22) + 0.01, z(0.24)]], BAR, RED, 20, 1.2), ar, -DX);
    // red-orange ventral pair, tucked under the belly toward the head
    const vr: P2 = [bot(0.62) + 0.03, z(0.62)];
    const ventral = place(fin(vr, [[bot(0.68) + 0.01, z(0.68)], [bot(0.62) - 0.08, z(0.58)], [bot(0.55) - 0.1, z(0.5)], [bot(0.52) + 0.01, z(0.54)]], FIN_RED, 0xf2b080, 16), vr, 0.025);
    return [tailFin, dorsal, anal, ventral];
  },
};
