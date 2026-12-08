// Kuhli Loach: a long, slim, eel-like body with dark brown bands over a golden-orange
// back, a pale pink belly and tiny fins. A low fin ridge runs along the back and tail.
import { MathUtils } from "three";
import type { FishDesign, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const CLEAR0 = 0xe9c9a0;
const CLEAR1 = 0xf6e4cc;
const BAND = 0x3a2820;
const BELLY = 0xf4cdb8;
const sm = MathUtils.smoothstep;

export const kuhliLoach: FishDesign = {
  id: "kuhli",
  palette: {
    body: [0xf0a84a, 0x3a2820], // golden orange, dark band
    fin: [0xd9a46a, 0xf2dcc0],
  },
  profile: {
    len: 1,
    t: [0, 0.1, 0.3, 0.55, 0.8, 0.94, 1],
    h: [0.026, 0.04, 0.052, 0.058, 0.054, 0.04, 0.016],
    w: [0.022, 0.034, 0.046, 0.05, 0.047, 0.036, 0.015],
  },
  bodyRes: [44, 12],
  eye: { r: 0.016 },
  pectoral: { scale: 0.3, c0: CLEAR0, c1: CLEAR1 },
  // eel-like: a long S-wave runs the whole body, head to tail
  wave: { k: 9, front: 0.55, amp: 3.8, start: 0.85 },

  bodyColor({ t, vy }, o) {
    const [gold] = this.palette.body;
    o.setHex(gold);
    // ~14 dark bands that wrap most of the way round, fading out on the belly
    const wave = 0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 14);
    const band = sm(wave, 0.45, 0.7) * (1 - sm(-vy, 0.35, 0.8));
    o.lerp(tmpColor.setHex(BAND), band);
    // pale pink belly
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.45, 0.85) * 0.9);
    // darker head with a lighter snout
    o.lerp(tmpColor.setHex(BAND), sm(t, 0.9, 0.97) * 0.55);
  },

  fins({ top, bot, z, tz, tail, DX }) {
    // small rounded tail fan
    const tailFin = tail([[0.02, tz - 0.01], [0.055, -0.56], [0.07, -0.62], [0.03, -0.66], [-0.03, -0.66], [-0.07, -0.62], [-0.055, -0.56], [-0.02, tz - 0.01]], 0xd9a46a, CLEAR1);
    // low dorsal ridge, set well back
    const dr: P2 = [top(0.3) - 0.01, z(0.3)];
    const dorsal = place(fin(dr, [[top(0.38), z(0.38)], [top(0.34) + 0.04, z(0.33)], [top(0.28) + 0.045, z(0.26)], [top(0.22) + 0.02, z(0.2)], [top(0.22) - 0.005, z(0.22)]], CLEAR0, CLEAR1, 16), dr, DX);
    // tiny anal fin
    const ar: P2 = [bot(0.22) + 0.01, z(0.22)];
    const anal = place(fin(ar, [[bot(0.27), z(0.27)], [bot(0.23) - 0.03, z(0.2)], [bot(0.17) - 0.03, z(0.14)], [bot(0.16), z(0.16)]], CLEAR0, CLEAR1, 14), ar, -DX);
    return [tailFin, dorsal, anal];
  },
};
