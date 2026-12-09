// GloFish Tetra: a deep-bodied tetra in one fluorescent colour. The body is a bright, saturated glow with a
// lighter, almost white-hot belly and a darker spine; the fins are tinted the same colour and see-through.
import { Color, MathUtils } from "three";
import { GLOFISH_COLORS } from "../../../config";
import type { FishDesign, P2 } from "../kit";
import { fin, place, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const cache = new Map<string, FishDesign>();
const _hsl = { h: 0, s: 0, l: 0 };

/** The design for one GloFish colour (a variant id like "cosmic"). Unknown ids fall back to the first colour. */
export function glofishDesign(variant?: string): FishDesign {
  const look = GLOFISH_COLORS.find((c) => c.id === variant) ?? GLOFISH_COLORS[0];
  const hit = cache.get(look.id);
  if (hit) return hit;

  const base = look.color;
  // a brighter tint for the belly / fin edges and a deeper one for the back
  new Color(base).getHSL(_hsl);
  const glow = new Color().setHSL(_hsl.h, 1, 0.78).getHex();
  const deep = new Color().setHSL(_hsl.h, 1, 0.3).getHex();
  const clear = new Color().setHSL(_hsl.h, 0.9, 0.86).getHex();

  const d: FishDesign = {
    id: "glofish",
    glow: 1,
    key: "glofish:" + look.id,
    palette: { body: [base, glow], fin: [base, clear] },
    profile: {
      len: 1,
      t: [0, 0.12, 0.34, 0.58, 0.82, 0.94, 1],
      h: [0.045, 0.08, 0.17, 0.21, 0.17, 0.1, 0.035],
      w: [0.025, 0.04, 0.068, 0.078, 0.066, 0.046, 0.02],
    },
    bodyRes: [28, 16],
    eye: { r: 0.048, ring: glow },
    pectoral: { scale: 0.6, c0: base, c1: clear },

    bodyColor({ t, vy }, o) {
      o.setHex(base);
      // light-hot belly and a soft glowing flank line, darker along the spine
      o.lerp(tmpColor.setHex(glow), sm(-vy, -0.1, 0.85) * 0.75);
      o.lerp(tmpColor.setHex(glow), (1 - sm(Math.abs(vy - 0.1), 0.05, 0.3)) * sm(0.95 - t, 0, 0.1) * 0.4);
      o.lerp(tmpColor.setHex(deep), sm(vy, 0.45, 0.95) * 0.7);
      // snout a touch lighter
      o.lerp(tmpColor.setHex(glow), sm(t, 0.93, 1) * 0.5);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      const tailFin = tail([[0.05, tz - 0.01], [0.13, -0.55], [0.21, -0.68], [0.17, -0.73], [0.09, -0.65], [0.0, -0.61], [-0.09, -0.65], [-0.17, -0.73], [-0.21, -0.68], [-0.13, -0.55], [-0.05, tz - 0.01]], base, clear);
      const dr: P2 = [top(0.52) - 0.04, z(0.52)];
      const dorsal = place(fin(dr, [[top(0.62) - 0.01, z(0.62)], [top(0.55) + 0.1, z(0.5)], [top(0.46) + 0.14, z(0.4)], [top(0.4) + 0.04, z(0.37)], [top(0.42) - 0.01, z(0.42)]], base, clear, 20), dr, DX);
      // a long, low anal fin along the belly (the tetra "skirt")
      const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
      const anal = place(fin(ar, [[bot(0.64) + 0.01, z(0.64)], [bot(0.55) - 0.08, z(0.5)], [bot(0.4) - 0.13, z(0.32)], [bot(0.24) - 0.1, z(0.18)], [bot(0.2) + 0.01, z(0.2)]], base, clear, 22), ar, -DX);
      return [tailFin, dorsal, anal];
    },
  };
  cache.set(look.id, d);
  return d;
}
