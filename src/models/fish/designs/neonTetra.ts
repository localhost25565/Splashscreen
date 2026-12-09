// Neon Tetra: slim torpedo body with a glowing blue stripe, red rear belly,
// silver front belly and dark back. Clear fins and a small forked tail.
import { MathUtils } from "three";
import type { FishDesign, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const CLEAR0 = 0xe4ecef;
const CLEAR1 = 0xf5f8fa;
const BACK = 0x4d5f5c;
const sm = MathUtils.smoothstep;

export const neonTetra: FishDesign = {
  id: "tetra",
  shine: 0.55,
  palette: {
    body: [0xe8eef2, 0x18c6ff], // silver, neon stripe
    fin: [0xe62e3c, 0xdfe8ee], // red belly, clear
  },
  profile: {
    len: 1,
    t: [0, 0.14, 0.36, 0.6, 0.82, 0.94, 1],
    h: [0.05, 0.075, 0.14, 0.16, 0.13, 0.085, 0.03],
    w: [0.025, 0.04, 0.07, 0.08, 0.07, 0.048, 0.02],
  },
  eye: { r: 0.045, ring: 0x3fb8ff },
  pectoral: { scale: 0.62, c0: CLEAR0, c1: CLEAR1 },

  bodyColor({ t, vy }, o) {
    const [silver, neon] = this.palette.body;
    // soft blends, no hard steps
    o.setHex(silver);
    o.lerp(tmpColor.setHex(this.palette.fin[0]), sm(0.62 - t, 0, 0.12) * sm(-vy + 0.2, 0, 0.35));
    o.lerp(tmpColor.setHex(neon), sm(vy, -0.05, 0.2) * (1 - sm(vy, 0.5, 0.72)) * sm(0.95 - t, 0, 0.08));
    o.lerp(tmpColor.setHex(BACK), sm(vy, 0.55, 0.85));
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // small forked tail with rounded lobes, a touch of red at the base
    const tailFin = tail([[0.045, tz - 0.01], [0.12, -0.55], [0.2, -0.68], [0.17, -0.73], [0.09, -0.65], [0.0, -0.61], [-0.09, -0.65], [-0.17, -0.73], [-0.2, -0.68], [-0.12, -0.55], [-0.045, tz - 0.01]], 0xd94a52, CLEAR1);
    const dr: P2 = [top(0.5) - 0.03, z(0.5)];
    const dorsal = place(fin(dr, [[top(0.57) - 0.01, z(0.57)], [top(0.5) + 0.1, z(0.46)], [top(0.44) + 0.13, z(0.4)], [top(0.41) + 0.05, z(0.38)], [top(0.43) - 0.01, z(0.43)]], CLEAR0, CLEAR1, 20), dr, DX);
    const ar: P2 = [bot(0.3) + 0.03, z(0.3)];
    const anal = place(fin(ar, [[bot(0.42) + 0.01, z(0.42)], [bot(0.36) - 0.07, z(0.34)], [bot(0.24) - 0.08, z(0.18)], [bot(0.17) - 0.03, z(0.14)], [bot(0.19) + 0.01, z(0.2)]], CLEAR0, CLEAR1, 20), ar, -DX);
    return [tailFin, dorsal, anal];
  },
};
