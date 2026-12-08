// Fancy Guppy: red delta. Slim silvery-blue body, a wide rounded delta tail
// fading red → gold, a small flag dorsal and a tiny anal fin.
import type { FishDesign, P2 } from "../kit";
import { fin, lerpHex, place, tmpColor } from "../kit";

export const guppy: FishDesign = {
  id: "guppy",
  palette: {
    body: [0xc8d6dc, 0x9fc6e0],
    fin: [0xff4a2e, 0xffc94a],
  },
  profile: {
    len: 0.95,
    t: [0, 0.16, 0.42, 0.66, 0.85, 0.95, 1],
    h: [0.05, 0.07, 0.12, 0.15, 0.12, 0.075, 0.025],
    w: [0.025, 0.04, 0.07, 0.085, 0.075, 0.045, 0.02],
    y: [0.01, 0, -0.01, -0.02, -0.005, 0.01, 0.02],
  },
  eye: { r: 0.04 },
  pectoral: { scale: 0.7 },

  bodyColor({ t, vy }, o) {
    const [b0, b1] = this.palette.body;
    lerpHex(b0, b1, 1 - t * 1.6, o);
    // tail color creeps up the peduncle
    if (t < 0.35) o.lerp(tmpColor.setHex(this.palette.fin[0]), (0.35 - t) * 2);
    o.offsetHSL(0, 0, -0.08 * vy);
  },

  fins({ palette, top, bot, z, tz, tail, DX }) {
    const [f0, f1] = palette.fin;
    // wide rounded delta tail
    const tailFin = tail([[0.045, tz - 0.01], [0.2, -0.56], [0.38, -0.78], [0.42, -0.95], [0.3, -1.06], [0, -1.09], [-0.3, -1.06], [-0.42, -0.95], [-0.38, -0.78], [-0.2, -0.56], [-0.045, tz - 0.01]]);
    // small flag dorsal
    const dr: P2 = [top(0.45) - 0.03, z(0.45)];
    const dorsal = place(fin(dr, [[top(0.56) - 0.02, z(0.56)], [top(0.47) + 0.1, z(0.42)], [top(0.32) + 0.17, z(0.2)], [top(0.24) + 0.1, z(0.15)], [top(0.28) - 0.01, z(0.28)]], f0, f1, 28), dr, DX);
    // tiny anal fin
    const ar: P2 = [bot(0.35) + 0.025, z(0.35)];
    const anal = place(fin(ar, [[bot(0.44) + 0.01, z(0.44)], [bot(0.36) - 0.07, z(0.3)], [bot(0.27) - 0.06, z(0.2)], [bot(0.24) + 0.01, z(0.25)]], palette.body[0], f1, 20), ar, -DX);
    return [tailFin, dorsal, anal];
  },
};
