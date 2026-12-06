// Betta: pink halfmoon. Pale pink body, huge rounded halfmoon tail,
// tall swept-back dorsal, long flowing anal fin and soft ventral streamers.
import type { FishDesign, P2 } from "./kit";
import { fin, lerpHex, place, tmpColor } from "./kit";

export const betta: FishDesign = {
  id: "betta",
  palette: {
    body: [0xfbeaf4, 0xff9fcf],
    fin: [0xff4fa8, 0xffeaf5],
  },
  profile: {
    len: 1,
    t: [0, 0.14, 0.38, 0.62, 0.84, 0.95, 1],
    h: [0.06, 0.085, 0.15, 0.165, 0.13, 0.08, 0.025],
    w: [0.03, 0.045, 0.085, 0.095, 0.08, 0.05, 0.02],
    y: [0, 0, -0.01, -0.012, 0, 0.01, 0.02],
  },
  eye: { r: 0.04 },
  pectoral: { scale: 1.05 },

  bodyColor({ t, vy }, o) {
    const [b0, b1] = this.palette.body;
    lerpHex(b1, b0, t * 1.2, o);
    // fin pink bleeds into the rear of the body
    o.lerp(tmpColor.setHex(this.palette.fin[0]), Math.max(0, 0.45 - t) * 1.2);
    o.offsetHSL(0, 0, -0.06 * vy);
  },

  fins({ palette, top, bot, z, tz, tail, DX }) {
    const [f0, f1] = palette.fin;
    // big rounded halfmoon tail
    const tailFin = tail([[0.05, tz - 0.01], [0.3, -0.62], [0.56, -0.84], [0.52, -1.06], [0.28, -1.14], [0, -1.16], [-0.28, -1.14], [-0.52, -1.06], [-0.56, -0.84], [-0.3, -0.62], [-0.05, tz - 0.01]]);
    // tall flowing dorsal, swept back
    const dr: P2 = [top(0.4) - 0.04, z(0.4)];
    const dorsal = place(fin(dr, [[top(0.56) - 0.03, z(0.56)], [top(0.52) + 0.1, z(0.5)], [top(0.38) + 0.3, z(0.32)], [top(0.22) + 0.36, z(0.14)], [top(0.16) + 0.2, z(0.07)], [top(0.17) - 0.02, z(0.17)]], f0, f1), dr, DX);
    // long anal fin flowing toward the tail
    const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
    const anal = place(fin(ar, [[bot(0.72) + 0.03, z(0.72)], [bot(0.66) - 0.14, z(0.62)], [bot(0.46) - 0.36, z(0.36)], [bot(0.26) - 0.42, z(0.12)], [bot(0.16) - 0.22, z(0.06)], [bot(0.16) + 0.02, z(0.17)]], f0, f1), ar, -DX);
    // soft ventral streamers (paired, splayed)
    const vr: P2 = [bot(0.72) + 0.03, z(0.72)];
    const vOut: P2[] = [[bot(0.77) + 0.01, z(0.77)], [bot(0.72) - 0.1, z(0.69)], [bot(0.7) - 0.27, z(0.6)], [bot(0.7) - 0.33, z(0.55)], [bot(0.7) - 0.27, z(0.56)], [bot(0.67) - 0.08, z(0.64)], [bot(0.67) + 0.02, z(0.68)]];
    const ventralL = place(fin(vr, vOut, f0, f1, 24), vr, 0.02, 0, 0.18);
    const ventralR = place(fin(vr, vOut, f0, f1, 24), vr, -0.02, 0, -0.18);
    return [tailFin, dorsal, anal, ventralL, ventralR];
  },
};
