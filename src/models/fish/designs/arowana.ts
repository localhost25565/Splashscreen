// Arowana (silver, green, golden, super red): a long, flat-sided surface hunter. Big mirror-like scales, a steep head with an upturned
// mouth (the lower jaw juts out ahead of the snout), two chin barbels, long dorsal and anal fins set far back
// and a small rounded tail.
import { MathUtils } from "three";
import type { BufferGeometry } from "three";
import { blob, tube } from "../../critters/kit";
import type { FishDesign, P2 } from "../kit";
import { fin, place, sample, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const NOSE_UP = 0.03;

interface AroLook {
  id: string;
  body: number;
  sheen: number;
  back: number;
  belly: number;
  /** scale edges: the colour each scale is rimmed with, and how strongly */
  rim: number;
  rimAmt: number;
  fin0: number;
  fin1: number;
  tail: number;
}
const LOOKS: Record<string, AroLook> = {
  silver: { id: "silver", body: 0xcbd5d8, sheen: 0xf4f8f8, back: 0x748a92, belly: 0xf0f4f3, rim: 0x8fa4aa, rimAmt: 0.3, fin0: 0xaebcbe, fin1: 0xe0e8e8, tail: 0xc9b0aa },
  green: { id: "green", body: 0xb6c7a8, sheen: 0xe6f0d0, back: 0x4f6a52, belly: 0xe4ecd8, rim: 0x5f8a4a, rimAmt: 0.55, fin0: 0x8aa488, fin1: 0xcfdcc4, tail: 0x9db08e },
  golden: { id: "golden", body: 0xd8bc6c, sheen: 0xfff0b4, back: 0x8f7230, belly: 0xf6e8b8, rim: 0xb88a22, rimAmt: 0.65, fin0: 0xd6b45e, fin1: 0xf2e2a8, tail: 0xd9a64a },
  red: { id: "red", body: 0xc9886a, sheen: 0xf4c8a8, back: 0x6a2418, belly: 0xefcdb8, rim: 0xc42a14, rimAmt: 0.85, fin0: 0xc43a24, fin1: 0xf08a6a, tail: 0xd0301c },
};

/** a part from the critter kit: unindexed and with only position / normal / color, so it merges with the fish */
function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  h: [0.03, 0.055, 0.075, 0.085, 0.08, 0.062, 0.034],
  w: [0.013, 0.024, 0.038, 0.046, 0.044, 0.034, 0.014],
  // the belly sags a little and the head tips up, so the mouth faces the surface
  y: [0, -0.002, -0.006, -0.008, 0, 0.012, NOSE_UP],
};

export function arowanaDesign(variant?: string): FishDesign {
  const L = LOOKS[variant ?? "silver"] ?? LOOKS.silver;
  const CLEAR0 = L.fin0, CLEAR1 = L.fin1;
  return {
    id: "arowana",
    key: `arowana-${L.id}`,
    shine: L.id === "silver" ? 0.8 : 0.55,
    palette: { body: [L.body, L.sheen], fin: [CLEAR0, CLEAR1] },
    profile: PROFILE,
    bodyRes: [110, 20],
    eye: { r: 0.026, ring: 0xd9b45a },
    pectoral: { scale: 1.0, c0: CLEAR0, c1: CLEAR1 },
    // a stiff body: only the rear bends, the long anal fin does the rest of the work
    wave: { k: 2.6, front: 0.1, amp: 0.55, start: 0.5 },

    bodyColor({ t, vy, x }, o) {
      o.setHex(L.body);
      o.lerp(tmpColor.setHex(L.sheen), sm(1 - Math.abs(vy + 0.05), 0.1, 0.9) * 0.8);
      o.lerp(tmpColor.setHex(L.back), sm(vy, 0.45, 0.98) * 0.85);
      o.lerp(tmpColor.setHex(L.belly), sm(-vy, 0.45, 0.95) * 0.9);
      // big scales in staggered rows, each rimmed (coloured rims on the red, golden and green: kept soft so it never aliases)
      const rows = 7;
      const row = (vy * 0.5 + 0.5) * rows;
      const r = Math.floor(row);
      const u = t * 22 + (r % 2) * 0.5;
      const cx = 0.5 - 0.5 * Math.cos((u - Math.floor(u)) * Math.PI * 2);
      const cy = 0.5 - 0.5 * Math.cos((row - r) * Math.PI * 2);
      const rim = 1 - Math.min(cx, cy) ** 0.5;
      const scales = sm(t, 0.02, 0.15) * (1 - sm(t, 0.82, 0.92)); // none on the head
      o.lerp(tmpColor.setHex(L.rim), rim * scales * L.rimAmt * 0.55);
      o.lerp(tmpColor.setHex(0xa8c4c8), 0.1 * (1 - Math.abs(vy)) * scales * (0.5 + 0.5 * Math.sin(t * 9 + x * 20)) * (L.id === "silver" ? 1 : 0.4));
      // the head is smoother and a little darker on top
      o.lerp(tmpColor.setHex(L.back), sm(t, 0.9, 0.98) * sm(vy, -0.1, 0.8) * 0.3);
    },

    fins({ top, bot, z, tz, tail, DX }) {
      const tailFin = tail(
        [[0.03, tz - 0.01], [0.08, -0.54], [0.12, -0.62], [0.09, -0.69], [0.0, -0.72], [-0.09, -0.69], [-0.12, -0.62], [-0.08, -0.54], [-0.03, tz - 0.01]],
        L.tail, CLEAR1,
      );
      // long dorsal, far back, rising to a rounded lobe near the tail
      const dr: P2 = [top(0.3) - 0.03, z(0.3)];
      const dorsal = place(
        fin(dr, [[top(0.4) - 0.01, z(0.4)], [top(0.36) + 0.04, z(0.37)], [top(0.28) + 0.08, z(0.28)], [top(0.18) + 0.09, z(0.18)], [top(0.1) + 0.04, z(0.1)], [top(0.08) - 0.01, z(0.12)]], CLEAR0, CLEAR1, 28),
        dr,
        DX,
      );
      // long anal fin: from just behind the belly nearly to the tail
      const ar: P2 = [bot(0.36) + 0.03, z(0.36)];
      const anal = place(
        fin(ar, [[bot(0.64) + 0.01, z(0.64)], [bot(0.58) - 0.05, z(0.56)], [bot(0.44) - 0.08, z(0.42)], [bot(0.28) - 0.09, z(0.26)], [bot(0.14) - 0.05, z(0.13)], [bot(0.1) + 0.01, z(0.14)]], CLEAR0, CLEAR1, 40),
        ar,
        -DX,
      );
      // small ventral pair
      const vr: P2 = [bot(0.55) + 0.02, z(0.55)];
      const ventral = place(fin(vr, [[bot(0.58) + 0.01, z(0.58)], [bot(0.54) - 0.06, z(0.5)], [bot(0.48) - 0.07, z(0.43)], [bot(0.46) + 0.01, z(0.47)]], CLEAR0, CLEAR1, 14), vr, 0.03);

      // the lower jaw juts ahead of the snout and tilts up; two barbels hang from its tip
      const nose = z(1);
      const jawY = sample(PROFILE.y, PROFILE.t, 1) - 0.034;
      const jaw = blob([0, jawY + 0.012, nose - 0.06], [0.034, 0.03, 0.12], (_x, y, _z, o) => o.setHex(L.body).lerp(tmpColor.setHex(L.belly), sm(-y, 0.0, 0.8) * 0.6), [-0.22, 0, 0], [16, 12]);
      const barbels = [1, -1].flatMap((s) => tube([[s * 0.01, jawY + 0.03, nose + 0.035], [s * 0.016, jawY + 0.02, nose + 0.07], [s * 0.022, jawY - 0.0, nose + 0.095]], 0.0055, 0.0016, 0xc4b8a0, 5));
      return [tailFin, dorsal, anal, ventral, plain(jaw), ...barbels.map(plain)];
    },
  };
}
