// Flowerhorn: a deep, solid cichlid with a big rounded hump on its forehead, flower-like black blotches along the
// flank, sparkling blue-green spangles, and big rounded dorsal, anal and tail fins. Looks: Red Dragon, Golden, Pearl.
import { MathUtils } from "three";
import type { BufferGeometry } from "three";
import { blob } from "../../critters/kit";
import type { FishDesign, FinShade, P2 } from "../kit";
import { fin, place, sample, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const BLACK = 0x14110f;
const SPANGLE = 0x3fd6d0;

interface FlowerLook {
  id: string;
  body: number;
  back: number;
  belly: number;
  hump: number;
  blotch: number;
  fin0: number;
  fin1: number;
  /** how much blue-green spangle covers it */
  spangle: number;
  eye: number;
}
const LOOKS: Record<string, FlowerLook> = {
  red: { id: "red", body: 0xe4502c, back: 0xa8261c, belly: 0xf4a084, hump: 0xf0402a, blotch: BLACK, fin0: 0xc83a24, fin1: 0xf08a50, spangle: 0.5, eye: 0xe8b040 },
  golden: { id: "golden", body: 0xf0b62e, back: 0xd8901a, belly: 0xfbe6a0, hump: 0xf5a020, blotch: 0x4a2c10, fin0: 0xe8a020, fin1: 0xf8dc80, spangle: 0.35, eye: 0xe8b040 },
  pearl: { id: "pearl", body: 0xe8e2de, back: 0xcbc0bc, belly: 0xfaf8f6, hump: 0xf28a8a, blotch: 0x2a2224, fin0: 0xd8d0d0, fin1: 0xf0e8e8, spangle: 0.7, eye: 0x6a8ae0 },
};

/** soft blotch noise (the same flowers every time) */
function blotch(y: number, z: number) {
  const a = Math.sin(z * 15 + 0.8) * Math.sin(y * 13 - 1.4);
  const b = Math.sin(z * 8 - y * 9 + 2.1) * Math.sin(z * 5 + y * 12);
  return 0.5 + 0.5 * (a * 0.6 + b * 0.55);
}
/** sparse bright dots */
function dots(y: number, z: number, x: number) {
  return Math.sin(z * 70 + 0.3) * Math.sin(y * 70 + x * 25 + 1.2) * Math.sin(z * 31 - y * 23);
}

function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  h: [0.05, 0.1, 0.2, 0.27, 0.27, 0.235, 0.12],
  w: [0.02, 0.036, 0.058, 0.07, 0.066, 0.05, 0.022],
  y: [0, 0, 0, 0, 0.01, 0.025, 0.0],
};

export function flowerhornDesign(variant?: string): FishDesign {
  const L = LOOKS[variant ?? "red"] ?? LOOKS.red;
  const finShade = (): FinShade => {
    const f: FinShade = (y, z, u, _a, out) => {
      out.setHex(L.fin0).lerp(tmpColor.setHex(L.fin1), Math.pow(u, 0.9));
      out.lerp(tmpColor.setHex(SPANGLE), sm(dots(y * 1.3, z, 0), 0.32, 0.5) * 0.6 * L.spangle * (1 - sm(u, 0.85, 1)));
    };
    f.rings = 8;
    return f;
  };
  return {
    id: "flowerhorn",
    key: `flowerhorn-${L.id}`,
    shine: 0.35,
    palette: { body: [L.body, BLACK], fin: [L.fin0, L.fin1] },
    profile: PROFILE,
    bodyRes: [150, 48],
    eye: { r: 0.04, ring: L.eye },
    pectoral: { scale: 0.9, c0: L.fin0, c1: L.fin1 },
    wave: { k: 3.0, front: 0.22, amp: 0.8 },

    bodyColor({ t, vy, x, y, z }, o) {
      o.setHex(L.body);
      o.lerp(tmpColor.setHex(L.back), sm(vy, 0.1, 0.9) * 0.85);
      o.lerp(tmpColor.setHex(L.belly), sm(-vy, 0.25, 0.9) * 0.9);
      // flower blotches: a big round one mid-body, smaller ones toward the tail and a mark at the tail base
      let dark = 0;
      for (const [ct, cv, r] of [[0.52, 0.02, 0.11], [0.34, -0.02, 0.07], [0.22, 0.1, 0.05], [0.1, 0.0, 0.05], [0.68, 0.14, 0.05]]) {
        dark = Math.max(dark, 1 - sm(Math.hypot(t - ct, (vy - cv) * 0.3), r * 0.55, r));
      }
      o.lerp(tmpColor.setHex(L.blotch), dark * 0.92);
      // sparkling blue-green spangles over the flank
      o.lerp(tmpColor.setHex(SPANGLE), sm(dots(y, z, x), 0.3, 0.45) * L.spangle * 0.8 * (1 - sm(-vy, 0.2, 0.7)) * sm(t, 0.1, 0.35) * 0.85);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      const sh = finShade();
      // big rounded fan tail
      const tailFin = tail(
        [[0.04, tz - 0.01], [0.13, -0.52], [0.24, -0.62], [0.27, -0.72], [0.17, -0.78], [0.0, -0.8], [-0.17, -0.78], [-0.27, -0.72], [-0.24, -0.62], [-0.13, -0.52], [-0.04, tz - 0.01]],
        L.fin0, L.fin1, sh,
      );
      // dorsal: long based and rounded, trailing a soft point toward the tail
      const dr: P2 = [top(0.55) - 0.05, z(0.55)];
      const dorsal = place(
        fin(dr, [[top(0.78) - 0.01, z(0.78)], [top(0.7) + 0.1, z(0.7)], [top(0.55) + 0.18, z(0.54)], [top(0.38) + 0.24, z(0.34)], [top(0.22) + 0.22, z(0.16)], [top(0.12) + 0.1, z(0.08)], [top(0.12) - 0.01, z(0.12)]], L.fin0, L.fin1, 36, 0.9, sh),
        dr,
        DX,
      );
      const ar: P2 = [bot(0.5) + 0.05, z(0.5)];
      const anal = place(
        fin(ar, [[bot(0.62) + 0.01, z(0.62)], [bot(0.54) - 0.1, z(0.52)], [bot(0.4) - 0.2, z(0.34)], [bot(0.24) - 0.2, z(0.16)], [bot(0.13) - 0.08, z(0.08)], [bot(0.13) + 0.01, z(0.12)]], L.fin0, L.fin1, 32, 0.9, sh),
        ar,
        -DX,
      );
      const vr: P2 = [bot(0.6) + 0.03, z(0.6)];
      const ventral = place(fin(vr, [[bot(0.64) + 0.01, z(0.64)], [bot(0.6) - 0.1, z(0.55)], [bot(0.54) - 0.14, z(0.47)], [bot(0.5) + 0.01, z(0.52)]], L.fin0, L.fin1, 16), vr, 0.04);

      // the nuchal hump (the "kok"): a big rounded bulge on the forehead, blending into the head
      const hz = z(0.84);
      const hy = sample(PROFILE.h, PROFILE.t, 0.84) + sample(PROFILE.y, PROFILE.t, 0.84);
      const hump = blob([0, hy - 0.1, hz - 0.05], [0.064, 0.115, 0.16], (_x, yy, _zz, o) => o.setHex(L.back).lerp(tmpColor.setHex(L.hump), sm(yy, -0.3, 0.7) * 0.6), [0, 0, 0], [18, 14]);
      return [tailFin, dorsal, anal, ventral, plain(hump)];
    },
  };
}
