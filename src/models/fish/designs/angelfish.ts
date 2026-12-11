// Freshwater Angelfish: a thin, diamond-bodied cichlid with a pointed snout. The forehead runs straight up into a
// tall dorsal sail that sweeps back to a point, the anal fin mirrors it, and two hair-thin filaments trail from
// the throat. Comes in the aquarium colour morphs: silver, zebra, gold, blue, koi and marble.
import { MathUtils } from "three";
import type { Color } from "three";
import type { FishDesign, FinShade, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const BAR = 0x17171a;
const sm = MathUtils.smoothstep;

export interface AngelLook {
  id: string;
  body: number;
  back: number;
  belly: number;
  /** fin base and rim */
  fin0: number;
  fin1: number;
  /** bars: [centre along the body (nose = 1), width, strength] */
  bars: [number, number, number][];
  /** the bars also run up into the dorsal and anal fins */
  finBars?: boolean;
  /** coloured cap over the head (koi) */
  head?: number;
  /** black blotches: how much of the body they cover (0..1) */
  spots?: number;
  /** a blue-ish sheen under the black bars (zebra) */
  sheen?: number;
  eye: number;
}

const MAIN: [number, number, number][] = [[0.86, 0.035, 0.85], [0.68, 0.03, 0.3], [0.46, 0.05, 1], [0.12, 0.04, 0.8]];
const ZEBRA: [number, number, number][] = [[0.88, 0.03, 0.9], [0.77, 0.026, 0.8], [0.66, 0.028, 0.9], [0.55, 0.028, 0.95], [0.44, 0.03, 0.95], [0.33, 0.028, 0.85], [0.2, 0.03, 0.8], [0.1, 0.03, 0.8]];

export const ANGEL_LOOKS: Record<string, AngelLook> = {
  silver: { id: "silver", body: 0xdde3e2, back: 0x8d9a94, belly: 0xf4f6f2, fin0: 0xcfd8d6, fin1: 0xeef2f0, bars: MAIN, finBars: true, eye: 0xd0442c },
  zebra: { id: "zebra", body: 0xe6eaea, back: 0x9aa6a4, belly: 0xf6f8f6, fin0: 0xc6d0d0, fin1: 0xeef2f2, bars: ZEBRA, finBars: true, sheen: 0x3a78c8, eye: 0xc8d4d8 },
  gold: { id: "gold", body: 0xe8b25a, back: 0xc98a38, belly: 0xf6e2b4, fin0: 0xe8c890, fin1: 0xf8ecd0, bars: [], eye: 0x1a1a1a },
  blue: { id: "blue", body: 0x4aa4e6, back: 0x2a68c0, belly: 0xb4dcf4, fin0: 0x5aa8e0, fin1: 0xbcdcf4, bars: [[0.46, 0.05, 0.25]], eye: 0x1a1a1a },
  koi: { id: "koi", body: 0xf4f0ea, back: 0xe8e2d8, belly: 0xfffaf2, fin0: 0xd4dcdc, fin1: 0xf2f4f2, bars: [], head: 0xf0600e, spots: 0.4, eye: 0x1a1a1a },
  marble: { id: "marble", body: 0xe4dcee, back: 0xc2b8d2, belly: 0xf6f2fa, fin0: 0xd2cce0, fin1: 0xf0eef6, bars: [], spots: 0.85, eye: 0x1a1a1a },
};

/** soft blotch noise from the position: the same spots every time */
function blotch(y: number, z: number) {
  const a = Math.sin(z * 17 + 1.3) * Math.sin(y * 15 - 0.7);
  const b = Math.sin(z * 9 - y * 11 + 2.1) * Math.sin(z * 6 + y * 14);
  return 0.5 + 0.5 * (a * 0.6 + b * 0.5);
}

function barAt(look: AngelLook, t: number) {
  let b = 0;
  for (const [c, w, k] of look.bars) b = Math.max(b, (1 - sm(Math.abs(t - c), w * 0.5, w * 1.5)) * k);
  return b;
}

/** a fin tinted base → rim, with the body's bars running up into it and fading toward the rim */
function finShade(look: AngelLook, c0: number, c1: number, zOf: (t: number) => number, bars: boolean): FinShade {
  const shade: FinShade = (y, z, u, _ang, out: Color) => {
    const t = z - zOf(0); // z(t) = -0.5 + t
    out.setHex(c0).lerp(tmpColor.setHex(c1), Math.pow(u, 0.8));
    // fine fin rays fanning out from the root
    out.multiplyScalar(0.96 + 0.04 * Math.sin(_ang * 30));
    if (bars) {
      const fade = 1 - sm(u, 0.6, 0.97);
      out.lerp(tmpColor.setHex(BAR), Math.min(1, barAt(look, t) * 1.1) * fade * 0.95);
    }
    if (look.spots) out.lerp(tmpColor.setHex(BAR), sm(blotch(y * 0.6, z), 0.8 - 0.15 * look.spots, 0.9 - 0.15 * look.spots) * 0.8 * (1 - sm(u, 0.5, 0.9)));
  };
  shade.rings = 12;
  return shade;
}

export function angelDesign(variant?: string): FishDesign {
  const look = ANGEL_LOOKS[variant ?? "silver"] ?? ANGEL_LOOKS.silver;
  return {
    id: "angel",
    key: `angel-${look.id}`,
    shine: look.id === "silver" || look.id === "zebra" ? 0.5 : 0.2,
    palette: { body: [look.body, BAR], fin: [look.fin0, look.fin1] },
    profile: {
      len: 1,
      t: [0, 0.1, 0.28, 0.5, 0.72, 0.88, 1],
      // a diamond: widest and tallest a little ahead of the middle, a steep forehead to a pointed snout
      h: [0.04, 0.08, 0.2, 0.29, 0.22, 0.095, 0.02],
      w: [0.013, 0.025, 0.042, 0.05, 0.042, 0.026, 0.008],
      y: [0, 0, 0, 0, 0.01, 0.02, 0.0],
    },
    bodyRes: [90, 36],
    eye: { r: 0.052, ring: look.eye === 0x1a1a1a ? 0xc8ccc8 : look.eye },
    pectoral: { scale: 0.9, c0: look.fin0, c1: look.fin1 },
    wave: { k: 2.4, front: 0.25, amp: 0.55 },

    bodyColor({ t, vy, y, z }, o) {
      o.setHex(look.body);
      o.lerp(tmpColor.setHex(look.back), sm(vy, 0.15, 0.95) * 0.75);
      o.lerp(tmpColor.setHex(look.belly), sm(-vy, 0.2, 0.9) * 0.9);
      if (look.sheen) o.lerp(tmpColor.setHex(look.sheen), sm(t, 0.6, 0.95) * sm(vy, -0.6, 0.6) * 0.45);
      if (look.head) o.lerp(tmpColor.setHex(look.head), sm(t, 0.62, 0.7) * sm(vy, -0.55, -0.1));
      if (look.spots) o.lerp(tmpColor.setHex(BAR), sm(blotch(y, z), 0.8 - 0.15 * look.spots, 0.88 - 0.15 * look.spots) * (1 - sm(-vy, 0.4, 0.9)) * 0.95);
      o.lerp(tmpColor.setHex(BAR), barAt(look, t) * (1 - sm(-vy, 0.55, 0.95)) * 0.92);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      const f0 = look.fin0, f1 = look.fin1;
      const tailFin = tail(
        [[0.03, tz - 0.01], [0.1, -0.52], [0.18, -0.6], [0.17, -0.67], [0.08, -0.69], [0.0, -0.67], [-0.08, -0.69], [-0.17, -0.67], [-0.18, -0.6], [-0.1, -0.52], [-0.03, tz - 0.01]],
        f0, f1, finShade(look, f0, f1, z, false),
      );
      // dorsal: the forehead line runs straight up into a long sail whose tip sweeps back past the tail root,
      // with a hollow trailing edge
      const dr: P2 = [top(0.5) - 0.06, z(0.5)];
      const dorsal = place(
        fin(dr, [[top(0.8) - 0.01, z(0.8)], [top(0.68) + 0.12, z(0.62)], [top(0.52) + 0.3, z(0.4)], [top(0.36) + 0.46, z(0.15)], [top(0.3) + 0.5, z(-0.08)], [top(0.27) + 0.3, z(0.0)], [top(0.22) + 0.12, z(0.1)], [top(0.15) - 0.02, z(0.15)]], f0, f1, 44, 0.85, finShade(look, f0, f1, z, !!look.finBars)),
        dr,
        DX,
      );
      // anal: the same sweep under the belly, starting nearer the chin
      const ar: P2 = [bot(0.5) + 0.06, z(0.5)];
      const anal = place(
        fin(ar, [[bot(0.76) + 0.01, z(0.76)], [bot(0.64) - 0.1, z(0.62)], [bot(0.5) - 0.28, z(0.4)], [bot(0.36) - 0.44, z(0.15)], [bot(0.3) - 0.48, z(-0.08)], [bot(0.27) - 0.28, z(0.0)], [bot(0.22) - 0.1, z(0.1)], [bot(0.15) + 0.02, z(0.15)]], f0, f1, 44, 0.85, finShade(look, f0, f1, z, !!look.finBars)),
        ar,
        -DX,
      );
      // two hair-thin filaments from the throat, trailing down and back, one a little longer
      const filaments = [1, -1].map((side) => {
        const vr: P2 = [bot(0.74) + 0.05, z(0.74)];
        const long = side > 0 ? 1 : 0.85;
        const g = fin(
          vr,
          [[bot(0.76) + 0.01, z(0.76)], [bot(0.7) - 0.3 * long, z(0.64)], [bot(0.6) - 0.62 * long, z(0.5)], [bot(0.5) - 0.82 * long, z(0.37)], [bot(0.52) - 0.8 * long, z(0.385)], [bot(0.62) - 0.58 * long, z(0.52)], [bot(0.72) - 0.26 * long, z(0.66)]],
          look.fin1, 0xffffff, 28,
        );
        return place(g, vr, side * 0.03, 0, side * 0.05);
      });
      return [tailFin, dorsal, anal, ...filaments];
    },
  };
}
