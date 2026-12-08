// Guppy caudal (tail) fin shapes: Delta · Fan · Veil · Double Sword · Round · Lyre.
// Each builds the tail, dorsal and anal fins for the shared guppy body.
// Outlines are [y, z] points in the side plane (nose toward +z); the first and last
// points sit inside the body so fins grow out of it with no visible seam.
import type { BufferGeometry } from "three";
import type { GuppyTail } from "../../../config";
import { fin, place, type FinKit, type FinShade, type P2 } from "../kit";

type FinSet = (k: FinKit, shade: FinShade, segs: number) => BufferGeometry[];

/** mirror the upper half of a tail (listed root → tip, then back to the center) into a full outline */
function mirror(root: P2, endRoot: P2, upper: P2[], center: P2[] = []): P2[] {
  const lower = upper.map(([y, z]): P2 => [-y, z]).reverse();
  return [root, ...upper, ...center, ...lower, endRoot];
}

/** small flag dorsal + tiny anal fin; `s` scales how long they trail (long tails get longer fins) */
function dorsalAnal(k: FinKit, shade: FinShade, s: number) {
  const { top, bot, z, DX } = k;
  const dr: P2 = [top(0.45) - 0.03, z(0.45)];
  const dorsal = place(
    fin(dr, [[top(0.56) - 0.02, z(0.56)], [top(0.47) + 0.1 * s, z(0.42)], [top(0.32) + 0.17 * s, z(0.2 - 0.1 * (s - 1))], [top(0.24) + 0.1 * s, z(0.15 - 0.12 * (s - 1))], [top(0.28) - 0.01, z(0.28)]], 0, 0, 40, 0.85, shade),
    dr,
    DX,
  );
  const ar: P2 = [bot(0.35) + 0.025, z(0.35)];
  const anal = place(
    fin(ar, [[bot(0.44) + 0.01, z(0.44)], [bot(0.36) - 0.07 * s, z(0.3)], [bot(0.27) - 0.06 * s, z(0.2 - 0.08 * (s - 1))], [bot(0.24) + 0.01, z(0.25)]], 0, 0, 28, 0.85, shade),
    ar,
    -DX,
  );
  return [dorsal, anal];
}

const delta: FinSet = (k, shade, segs) => {
  const { tz, tail } = k;
  // broad, nearly triangular fan with a rounded back edge
  const t = tail(mirror([0.045, tz - 0.01], [-0.045, tz - 0.01], [[0.18, -0.58], [0.34, -0.84], [0.4, -1.02], [0.24, -1.14]], [[0, -1.16]]), 0, 0, shade, segs);
  return [t, ...dorsalAnal(k, shade, 1)];
};

const fan: FinSet = (k, shade, segs) => {
  const { tz, tail } = k;
  // wide, shallow, evenly rounded fan
  const t = tail(mirror([0.045, tz - 0.01], [-0.045, tz - 0.01], [[0.2, -0.54], [0.42, -0.66], [0.52, -0.8], [0.44, -0.94]], [[0, -0.98]]), 0, 0, shade, segs);
  return [t, ...dorsalAnal(k, shade, 1)];
};

const veil: FinSet = (k, shade, segs) => {
  const { tz, tail } = k;
  // long and flowing: narrower than a delta but trailing far behind the fish
  const t = tail(mirror([0.04, tz - 0.01], [-0.04, tz - 0.01], [[0.12, -0.62], [0.2, -0.92], [0.19, -1.22], [0.11, -1.48]], [[0, -1.62]]), 0, 0, shade, segs);
  return [t, ...dorsalAnal(k, shade, 1.35)];
};

const doublesword: FinSet = (k, shade, segs) => {
  const { tz, tail } = k;
  // short fan whose top and bottom edges are drawn out into two long pointed "swords"
  const t = tail(mirror([0.04, tz - 0.01], [-0.04, tz - 0.01], [[0.14, -0.6], [0.24, -0.8], [0.22, -1.02], [0.17, -1.5], [0.1, -1.04], [0.05, -0.86]], [[0, -0.84]]), 0, 0, shade, segs);
  return [t, ...dorsalAnal(k, shade, 1.15)];
};

const round: FinSet = (k, shade, segs) => {
  const { tz, tail } = k;
  // a compact circle
  const t = tail(mirror([0.04, tz - 0.01], [-0.04, tz - 0.01], [[0.15, -0.56], [0.26, -0.68], [0.3, -0.82], [0.22, -0.96]], [[0, -1.0]]), 0, 0, shade, segs);
  return [t, ...dorsalAnal(k, shade, 0.9)];
};

const lyre: FinSet = (k, shade, segs) => {
  const { tz, tail } = k;
  // outer edges bow out, then curve into two long tips with a deep notch between them
  const t = tail(mirror([0.04, tz - 0.01], [-0.04, tz - 0.01], [[0.16, -0.6], [0.3, -0.78], [0.35, -1.0], [0.31, -1.22], [0.25, -1.36], [0.2, -1.14], [0.13, -0.92]], [[0, -0.84]]), 0, 0, shade, segs);
  return [t, ...dorsalAnal(k, shade, 1.2)];
};

export const GUPPY_FINS: Record<GuppyTail, FinSet> = { delta, fan, veil, doublesword, round, lyre };
