// Fancy Goldfish: orange fantail. Round egg-shaped body with a creamy belly,
// a double tail splayed into a soft V, a tall dorsal sail and paired anal/ventral fins.
import type { FishDesign, P2 } from "../kit";
import { fin, lerpHex, place, tmpColor } from "../kit";

export const fancyGoldfish: FishDesign = {
  id: "goldfish",
  palette: {
    body: [0xffc04d, 0xff7a1a],
    fin: [0xff9b2e, 0xffe0a0],
  },
  profile: {
    len: 0.85,
    t: [0, 0.12, 0.3, 0.52, 0.74, 0.9, 1],
    h: [0.07, 0.12, 0.27, 0.32, 0.28, 0.17, 0.06],
    w: [0.05, 0.09, 0.19, 0.22, 0.2, 0.13, 0.05],
    y: [0.03, 0.02, -0.02, -0.04, -0.02, 0.02, 0.03],
  },
  eye: { r: 0.058 },
  pectoral: { scale: 1.35 },

  bodyColor({ vy }, o) {
    const [b0, b1] = this.palette.body;
    lerpHex(b0, b1, (vy + 1) * 0.5, o);
    // creamy belly
    o.lerp(tmpColor.setHex(0xfff6dd), Math.max(0, -vy - 0.4) * 0.6);
  },

  fins({ palette, top, bot, z, tz, tail, DX }) {
    const [f0, f1] = palette.fin;
    // double tail: two butterfly fans splayed into a soft V (they only meet at the root)
    const out: P2[] = [[0.06, tz - 0.01], [0.3, -0.5], [0.5, -0.72], [0.46, -0.93], [0.26, -0.94], [0.1, -0.8], [0, -0.74], [-0.1, -0.8], [-0.26, -0.94], [-0.46, -0.93], [-0.5, -0.72], [-0.3, -0.5], [-0.06, tz - 0.01]];
    const tr: P2 = [0, tz];
    const tailL = place(tail(out), tr, 0, 0.32);
    const tailR = place(tail(out), tr, 0, -0.32);
    // tall dorsal sail
    const dr: P2 = [top(0.5) - 0.05, z(0.5)];
    const dorsal = place(fin(dr, [[top(0.7) - 0.02, z(0.7)], [top(0.62) + 0.15, z(0.58)], [top(0.46) + 0.3, z(0.38)], [top(0.3) + 0.28, z(0.18)], [top(0.24) + 0.1, z(0.15)], [top(0.3) - 0.02, z(0.3)]], f0, f1), dr, DX);
    // paired anal fins
    const ar: P2 = [bot(0.25) + 0.04, z(0.25)];
    const aOut: P2[] = [[bot(0.34) + 0.01, z(0.34)], [bot(0.28) - 0.12, z(0.2)], [bot(0.2) - 0.18, z(0.06)], [bot(0.15) - 0.08, z(0.05)], [bot(0.15) + 0.01, z(0.16)]];
    const analL = place(fin(ar, aOut, f0, f1, 24), ar, 0.02, 0, 0.28);
    const analR = place(fin(ar, aOut, f0, f1, 24), ar, -0.02, 0, -0.28);
    // paired ventral fins
    const vr: P2 = [bot(0.65) + 0.04, z(0.65)];
    const vOut: P2[] = [[bot(0.71) + 0.01, z(0.71)], [bot(0.66) - 0.1, z(0.58)], [bot(0.62) - 0.15, z(0.48)], [bot(0.6) - 0.07, z(0.5)], [bot(0.59) + 0.01, z(0.59)]];
    const ventralL = place(fin(vr, vOut, f0, f1, 20), vr, 0.03, 0, 0.45);
    const ventralR = place(fin(vr, vOut, f0, f1, 20), vr, -0.03, 0, -0.45);
    return [tailL, tailR, dorsal, analL, analR, ventralL, ventralR];
  },
};
