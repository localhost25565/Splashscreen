// Betta tail types: Halfmoon · Crowntail · Plakat · Veiltail · Delta.
// Each builds the tail, dorsal, anal and ventral fins for the shared betta body.
// Outlines are [y, z] points in the side plane (nose toward +z); the first and last
// points sit inside the body so fins grow out of it with no visible seam.
import type { BufferGeometry } from "three";
import type { BettaTail } from "../../../config";
import { fin, fringe, place, type FinKit, type FinShade, type P2 } from "../kit";

type FinSet = (k: FinKit, shade: FinShade) => BufferGeometry[];

/** paired ventral streamers, length `len` */
function ventrals(k: FinKit, shade: FinShade, len: number) {
  const { bot, z } = k;
  const vr: P2 = [bot(0.72) + 0.03, z(0.72)];
  const vOut: P2[] = [[bot(0.77) + 0.01, z(0.77)], [bot(0.72) - len * 0.3, z(0.69)], [bot(0.7) - len * 0.82, z(0.6)], [bot(0.7) - len, z(0.55)], [bot(0.7) - len * 0.82, z(0.56)], [bot(0.67) - len * 0.25, z(0.64)], [bot(0.67) + 0.02, z(0.68)]];
  return [
    place(fin(vr, vOut, 0, 0, 24, 0.85, shade), vr, 0.02, 0, 0.18),
    place(fin(vr, vOut, 0, 0, 24, 0.85, shade), vr, -0.02, 0, -0.18),
  ];
}

const halfmoon: FinSet = (k, shade) => {
  const { top, bot, z, tz, tail, DX } = k;
  // big rounded D: a full 180° spread
  const tailFin = tail([[0.05, tz - 0.01], [0.3, -0.62], [0.56, -0.84], [0.52, -1.06], [0.28, -1.14], [0, -1.16], [-0.28, -1.14], [-0.52, -1.06], [-0.56, -0.84], [-0.3, -0.62], [-0.05, tz - 0.01]], 0, 0, shade, 120);
  const dr: P2 = [top(0.4) - 0.04, z(0.4)];
  const dorsal = place(fin(dr, [[top(0.56) - 0.03, z(0.56)], [top(0.52) + 0.1, z(0.5)], [top(0.38) + 0.3, z(0.32)], [top(0.22) + 0.36, z(0.14)], [top(0.16) + 0.2, z(0.07)], [top(0.17) - 0.02, z(0.17)]], 0, 0, 60, 0.85, shade), dr, DX);
  const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
  const anal = place(fin(ar, [[bot(0.72) + 0.03, z(0.72)], [bot(0.66) - 0.14, z(0.62)], [bot(0.46) - 0.36, z(0.36)], [bot(0.26) - 0.42, z(0.12)], [bot(0.16) - 0.22, z(0.06)], [bot(0.16) + 0.02, z(0.17)]], 0, 0, 60, 0.85, shade), ar, -DX);
  return [tailFin, dorsal, anal, ...ventrals(k, shade, 0.33)];
};

const crowntail: FinSet = (k, shade) => {
  const { top, bot, z, tz, tail, DX } = k;
  const tr: P2 = [0, tz];
  // wide fan whose webbing is cut back between long rays
  const tailOut = fringe(tr, [[0.05, tz - 0.01], [0.32, -0.6], [0.6, -0.86], [0.56, -1.1], [0.3, -1.2], [0, -1.22], [-0.3, -1.2], [-0.56, -1.1], [-0.6, -0.86], [-0.32, -0.6], [-0.05, tz - 0.01]], 15, 0.3);
  const tailFin = tail(tailOut, 0, 0, shade, 200);
  const dr: P2 = [top(0.4) - 0.04, z(0.4)];
  const dOut = fringe(dr, [[top(0.56) - 0.03, z(0.56)], [top(0.52) + 0.12, z(0.5)], [top(0.38) + 0.34, z(0.32)], [top(0.2) + 0.4, z(0.12)], [top(0.14) + 0.22, z(0.04)], [top(0.17) - 0.02, z(0.17)]], 8, 0.32);
  const dorsal = place(fin(dr, dOut, 0, 0, 150, 0.85, shade), dr, DX);
  const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
  const aOut = fringe(ar, [[bot(0.72) + 0.03, z(0.72)], [bot(0.66) - 0.16, z(0.62)], [bot(0.46) - 0.4, z(0.36)], [bot(0.26) - 0.46, z(0.1)], [bot(0.14) - 0.24, z(0.03)], [bot(0.16) + 0.02, z(0.17)]], 10, 0.32);
  const anal = place(fin(ar, aOut, 0, 0, 170, 0.85, shade), ar, -DX);
  return [tailFin, dorsal, anal, ...ventrals(k, shade, 0.36)];
};

const plakat: FinSet = (k, shade) => {
  const { top, bot, z, tz, tail, DX } = k;
  // short, rounded fan: the wild-type "fighter" look
  const tailFin = tail([[0.05, tz - 0.01], [0.17, -0.58], [0.25, -0.7], [0.2, -0.8], [0.06, -0.85], [-0.06, -0.85], [-0.2, -0.8], [-0.25, -0.7], [-0.17, -0.58], [-0.05, tz - 0.01]], 0, 0, shade, 80);
  const dr: P2 = [top(0.4) - 0.04, z(0.4)];
  const dorsal = place(fin(dr, [[top(0.54) - 0.03, z(0.54)], [top(0.46) + 0.1, z(0.44)], [top(0.3) + 0.16, z(0.26)], [top(0.18) + 0.13, z(0.12)], [top(0.15) + 0.03, z(0.09)], [top(0.17) - 0.02, z(0.17)]], 0, 0, 50, 0.85, shade), dr, DX);
  const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
  const anal = place(fin(ar, [[bot(0.68) + 0.03, z(0.68)], [bot(0.6) - 0.1, z(0.58)], [bot(0.4) - 0.17, z(0.36)], [bot(0.2) - 0.2, z(0.12)], [bot(0.14) - 0.06, z(0.08)], [bot(0.16) + 0.02, z(0.17)]], 0, 0, 50, 0.85, shade), ar, -DX);
  return [tailFin, dorsal, anal, ...ventrals(k, shade, 0.24)];
};

const veiltail: FinSet = (k, shade) => {
  const { top, bot, z, tz, tail, DX } = k;
  // long tail that drapes downward like a veil
  const tailFin = tail([[0.05, tz - 0.01], [0.22, -0.6], [0.26, -0.82], [0.12, -1.02], [-0.12, -1.16], [-0.42, -1.24], [-0.66, -1.16], [-0.62, -0.96], [-0.42, -0.74], [-0.18, -0.57], [-0.05, tz - 0.01]], 0, 0, shade, 120);
  // tall dorsal arching back over the tail
  const dr: P2 = [top(0.4) - 0.04, z(0.4)];
  const dorsal = place(fin(dr, [[top(0.56) - 0.03, z(0.56)], [top(0.5) + 0.14, z(0.48)], [top(0.34) + 0.34, z(0.3)], [top(0.12) + 0.34, z(0.02)], [top(0.05) + 0.12, z(-0.12)], [top(0.12) - 0.02, z(0.1)]], 0, 0, 60, 0.85, shade), dr, DX);
  // long anal fin trailing down and back
  const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
  const anal = place(fin(ar, [[bot(0.72) + 0.03, z(0.72)], [bot(0.64) - 0.18, z(0.6)], [bot(0.4) - 0.44, z(0.3)], [bot(0.2) - 0.5, z(0.02)], [bot(0.12) - 0.28, z(-0.06)], [bot(0.16) + 0.02, z(0.17)]], 0, 0, 60, 0.85, shade), ar, -DX);
  return [tailFin, dorsal, anal, ...ventrals(k, shade, 0.4)];
};

const delta: FinSet = (k, shade) => {
  const { top, bot, z, tz, tail, DX } = k;
  // broad triangular fan with straight edges, a little under 180°
  const tailFin = tail([[0.05, tz - 0.01], [0.2, -0.6], [0.42, -0.88], [0.46, -1.0], [0.3, -1.04], [0, -1.04], [-0.3, -1.04], [-0.46, -1.0], [-0.42, -0.88], [-0.2, -0.6], [-0.05, tz - 0.01]], 0, 0, shade, 110);
  const dr: P2 = [top(0.4) - 0.04, z(0.4)];
  const dorsal = place(fin(dr, [[top(0.56) - 0.03, z(0.56)], [top(0.5) + 0.1, z(0.48)], [top(0.34) + 0.24, z(0.3)], [top(0.2) + 0.3, z(0.12)], [top(0.16) + 0.14, z(0.08)], [top(0.17) - 0.02, z(0.17)]], 0, 0, 50, 0.85, shade), dr, DX);
  const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
  const anal = place(fin(ar, [[bot(0.72) + 0.03, z(0.72)], [bot(0.64) - 0.12, z(0.6)], [bot(0.44) - 0.3, z(0.34)], [bot(0.24) - 0.34, z(0.1)], [bot(0.16) - 0.16, z(0.06)], [bot(0.16) + 0.02, z(0.17)]], 0, 0, 50, 0.85, shade), ar, -DX);
  return [tailFin, dorsal, anal, ...ventrals(k, shade, 0.3)];
};

export const BETTA_FINS: Record<BettaTail, FinSet> = { halfmoon, crowntail, plakat, veiltail, delta };
