// Red Piranha (Pygocentrus nattereri), after photos: a deep, round-bellied disc with a steep, blunt forehead and a
// short snout, a closed mouth whose heavy lower lip juts just past the upper one (the underbite) with a row of small
// sharp teeth along it, a golden cheek,
// a red eye, a steel-grey back fading into a silver flank glittering with fine round speckles, a red throat,
// belly and anal fin, a dark dorsal and a grey forked tail with a black edge band.
import { CircleGeometry, ConeGeometry, MathUtils, Quaternion, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { paint } from "../../geo";
import type { FishDesign, FinShade, P2 } from "../kit";
import { fin, place, sample, tmpColor } from "../kit";

const sm = MathUtils.smoothstep;
const BACK = 0x3f4f58;
const SILVER = 0x9aa8b0;
const RED = 0xd33f1e;
const ORANGE = 0xe8742c;
const DARK = 0x222a30;
const FIN = 0x46545a;
const FLECK = 0xd6e2e4;

const PROFILE = {
  len: 1,
  t: [0, 0.1, 0.3, 0.55, 0.8, 0.93, 1],
  // deepest at the shoulders; the forehead drops steeply to a short, blunt snout
  h: [0.05, 0.095, 0.2, 0.295, 0.285, 0.232, 0.13],
  w: [0.02, 0.034, 0.058, 0.072, 0.07, 0.055, 0.03],
  y: [0, 0, 0, -0.008, -0.018, -0.03, -0.035],
};

function plain(g: BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal" && k !== "color") n.deleteAttribute(k);
  return n;
}

/** a 0..1 hash of a grid cell: the same speckles every time */
function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Fine round speckles: tiny discs laid on the skin, one jittered dot in most cells of a small grid over the back and
 * flank. Painting them into the body's vertex colours needs far more vertices around the body to come out round.
 */
function speckles() {
  const out: BufferGeometry[] = [];
  const C = 0.031, half = PROFILE.len / 2;
  const n = new Vector3(), q = new Quaternion(), Z = new Vector3(0, 0, 1);
  for (let i = 0; i * C < PROFILE.len; i++) {
    for (let j = -12; j < 12; j++) {
      if (hash(i, j + 7) < 0.22) continue; // leave some cells empty so it doesn't look like a grid
      const t = (i + 0.15 + 0.7 * hash(i, j)) * C;
      if (t < 0.07 || t > 0.76) continue;
      const h = sample(PROFILE.h, PROFILE.t, t), w = sample(PROFILE.w, PROFILE.t, t), yc = sample(PROFILE.y, PROFILE.t, t);
      const vy = ((j + 0.15 + 0.7 * hash(j, i + 3)) * C) / h;
      // thinning out toward the tail, over the lower flank and onto the red belly
      const keep = sm(vy, -0.6, -0.1) * sm(t, 0.07, 0.2) * (1 - sm(vy, 0.88, 0.96));
      if (vy <= -0.95 || vy >= 0.96 || hash(i + 11, j) > keep) continue;
      const ang = Math.asin(vy);
      const r = 0.0042 + 0.003 * hash(j + 5, i);
      const col = tmpColor.setHex(FLECK).lerp(tmpColor.clone().setHex(0xf2c8a8), sm(-vy, 0.0, 0.5) * 0.6).getHex();
      for (const side of [1, -1]) {
        const g = paint(new CircleGeometry(r, 7), (_x, _y, _z, o) => o.setHex(col), true);
        n.set((side * Math.cos(ang)) / w, Math.sin(ang) / h, 0).normalize();
        g.applyQuaternion(q.setFromUnitVectors(Z, n));
        g.translate(side * Math.cos(ang) * w + n.x * 0.0012, Math.sin(ang) * h + yc + n.y * 0.0012, -half + t * PROFILE.len);
        out.push(plain(g));
      }
    }
  }
  return out;
}

function skin(t: number, vy: number, o: import("three").Color) {
  o.setHex(SILVER);
  // steel-grey back fading into a silvery flank
  o.lerp(tmpColor.setHex(BACK), sm(vy, -0.05, 0.85) * 0.9);
  // red-orange from the belly up, strongest on the throat and under the gills
  o.lerp(tmpColor.setHex(ORANGE), sm(-vy, -0.25, 0.5) * 0.75);
  o.lerp(tmpColor.setHex(RED), sm(-vy, 0.3, 0.9) * (0.5 + 0.5 * sm(t, 0.4, 0.9)));
  // the gill cover: a faint darker rim curving back toward the throat, a warm orange-red patch on the cheek inside it
  o.lerp(tmpColor.setHex(DARK), (1 - sm(Math.abs(t - 0.775 + 0.03 * vy * vy), 0.0, 0.016)) * (1 - sm(Math.abs(vy + 0.1), 0.55, 0.85)) * 0.22);
  o.lerp(tmpColor.setHex(0xc8923e), sm(t, 0.79, 0.83) * (1 - sm(t, 0.93, 0.97)) * sm(vy, -0.75, -0.35) * (1 - sm(vy, 0.15, 0.4)) * 0.7);
  // a dark grey-blue head and snout above the cheek
  o.lerp(tmpColor.setHex(0x3c4852), sm(t, 0.8, 0.9) * sm(vy, 0.1, 0.45) * 0.6);
  o.lerp(tmpColor.setHex(0x5a656d), sm(t, 0.93, 0.99) * sm(vy, -0.35, 0.0) * 0.55);
}

// ---- the mouth -------------------------------------------------------------------------------------------------
// Closed, as in photos: the lower jaw is sculpted into the head itself (see `sculpt`), its lip jutting a little past
// the upper one in the piranha's underbite, with a dark mouth line running back and down to the corner below the
// front of the eye. No separate parts, so nothing can show a seam.
const HALF = PROFILE.len / 2;

/** the body's own loft at z (with its rounded nose): half-height, half-width, centre */
function bodyAt(z: number) {
  const t = MathUtils.clamp((z + HALF) / PROFILE.len, 0, 1);
  const cap = t > 0.5 ? Math.min(1, Math.sqrt(Math.max(0, 1 - t) / 0.03)) : 1;
  return { t, h: sample(PROFILE.h, PROFILE.t, t) * cap, w: sample(PROFILE.w, PROFILE.t, t) * cap, yc: sample(PROFILE.y, PROFILE.t, t) };
}

/** where the lips meet, as a ring position (-1 belly .. 1 back): sloping down from the snout to the mouth's corner */
const lipRing = (t: number) => -0.12 - 1.4 * (1 - t);
/** 0 above the mouth line, 1 on the lower jaw */
const lowerJaw = (t: number, ring: number) => 1 - sm(ring, lipRing(t) - 0.045, lipRing(t) - 0.005);
/** how far back the mouth reaches: the corner sits below the front of the eye */
const mouthReach = (t: number) => sm(t, 0.875, 0.93);

/**
 * The lower jaw: the lower face moves forward (the underbite) and swells out a little at the sides, so the lower lip
 * stands proud of the upper one along the whole mouth line; the chin's underside moves less, staying round.
 */
function sculptJaw(p: Vector3, t: number, ring: number) {
  const jaw = lowerJaw(t, ring) * mouthReach(t);
  if (jaw <= 0) return;
  p.z += 0.05 * jaw * sm(t, 0.92, 0.98) * (1 - 0.6 * sm(-ring, 0.55, 1));
  p.x += Math.sign(p.x) * 0.006 * jaw * (1 - sm(t, 0.97, 1));
}

/** where the body's (sculpted) surface is at t and ring position, on one side */
function surface(t: number, ring: number, side: number) {
  const z = -HALF + t * PROFILE.len;
  const b = bodyAt(z);
  const p = new Vector3(side * b.w * Math.sqrt(Math.max(0, 1 - ring * ring)), b.yc + ring * b.h, z);
  sculptJaw(p, t, ring);
  return p;
}

/** a row of small, sharp triangular teeth standing up from the lower lip, biggest at the front */
function teeth(): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const TS = [0.905, 0.925, 0.943, 0.958, 0.97, 0.98, 0.987, 0.993, 0.997, 0.9992];
  for (const side of [1, -1]) {
    TS.forEach((t, i) => {
      const ring = lipRing(t) - 0.03; // just below the mouth line, on the lower lip
      const p = surface(t, ring, side);
      const len = 0.02 + 0.012 * (i / (TS.length - 1)) + (i % 2 ? 0 : 0.004);
      const g = paint(new ConeGeometry(len * 0.3, len, 6), (_x, yy, _z, o) => o.setHex(0xfbf8ee).lerp(tmpColor.setHex(0xcfc4a6), sm(-yy / len, 0.1, 0.5) * 0.6), true);
      g.scale(0.55, 1, 1); // a thin blade: a sharp triangle from the side
      g.rotateZ(-side * 0.12); // leaning a touch outward, over the upper lip
      g.translate(p.x + side * 0.002, p.y + len * 0.3, p.z + 0.002); // the bottom fifth sits in the lip
      out.push(plain(g));
    });
  }
  // one fang in the middle of the chin, where the two rows meet
  const mid = surface(0.9999, lipRing(1) - 0.03, 1);
  const len = 0.034;
  const g = paint(new ConeGeometry(len * 0.3, len, 6), (_x, yy, _z, o) => o.setHex(0xfbf8ee).lerp(tmpColor.setHex(0xcfc4a6), sm(-yy / len, 0.1, 0.5) * 0.6), true);
  g.scale(0.55, 1, 1);
  g.translate(0, mid.y + len * 0.3, mid.z + 0.002);
  out.push(plain(g));
  return out;
}

export const piranha: FishDesign = {
  id: "piranha",
  shine: 0.45,
  palette: { body: [SILVER, RED], fin: [FIN, RED] },
  profile: PROFILE,
  bodyRes: [120, 48],
  eye: { r: 0.045, ring: 0xc8261c },
  pectoral: { scale: 0.8, c0: ORANGE, c1: 0xf0a868 },
  wave: { k: 3.4, front: 0.22, amp: 0.8 },

  bodyColor({ t, vy, y, z }, o) {
    skin(t, vy, o);
    const b = bodyAt(z);
    const ring = b.h > 1e-4 ? (y - b.yc) / b.h : 0;
    // grey-silver lips
    o.lerp(tmpColor.setHex(0x7d878d), mouthReach(t) * (1 - sm(Math.abs(ring - lipRing(t)), 0.05, 0.22)) * 0.6);
    // the mouth line: dark where the lips meet
    o.lerp(tmpColor.setHex(0x1c1416), mouthReach(t) * (1 - sm(Math.abs(ring - lipRing(t) + 0.025), 0.01, 0.035)) * 0.95);
  },

  sculpt: sculptJaw,

  fins({ top, bot, z, tz, tail, DX }) {
    // grey forked tail with a black band along the edge
    const tailShade: FinShade = (_y, _zz, u, _a, out) => {
      out.setHex(0x5c6a70).lerp(tmpColor.setHex(0x7a8a8e), sm(u, 0.1, 0.45) * 0.5);
      out.lerp(tmpColor.setHex(0x16191c), sm(u, 0.62, 0.82));
    };
    tailShade.rings = 7;
    const tailFin = tail(
      [[0.04, tz - 0.01], [0.1, -0.54], [0.17, -0.63], [0.2, -0.72], [0.1, -0.67], [0.0, -0.6], [-0.1, -0.67], [-0.2, -0.72], [-0.17, -0.63], [-0.1, -0.54], [-0.04, tz - 0.01]],
      FIN, DARK, tailShade,
    );
    // dorsal: a tall rounded triangle, dark grey
    const dr: P2 = [top(0.6) - 0.06, z(0.6)];
    const dorsal = place(
      fin(dr, [[top(0.7) - 0.01, z(0.7)], [top(0.65) + 0.13, z(0.64)], [top(0.58) + 0.2, z(0.56)], [top(0.46) + 0.13, z(0.45)], [top(0.34) + 0.03, z(0.34)], [top(0.3) - 0.02, z(0.32)]], FIN, DARK, 30, 1.1),
      dr,
      DX,
    );
    // adipose fin: a small dark bump before the tail
    const ad: P2 = [top(0.2) - 0.02, z(0.2)];
    const adipose = place(fin(ad, [[top(0.23), z(0.23)], [top(0.2) + 0.04, z(0.19)], [top(0.17), z(0.16)]], DARK, DARK, 10), ad, DX);
    // anal: long and red, darkening to a black edge
    const ar: P2 = [bot(0.5) + 0.04, z(0.5)];
    const anal = place(
      fin(ar, [[bot(0.58) + 0.01, z(0.58)], [bot(0.52) - 0.1, z(0.5)], [bot(0.4) - 0.13, z(0.38)], [bot(0.28) - 0.09, z(0.25)], [bot(0.22) + 0.01, z(0.22)]], RED, 0x2a1512, 24, 1.6),
      ar,
      -DX,
    );
    const vr: P2 = [bot(0.62) + 0.03, z(0.62)];
    const ventral = place(fin(vr, [[bot(0.66) + 0.01, z(0.66)], [bot(0.62) - 0.1, z(0.57)], [bot(0.55) - 0.11, z(0.5)], [bot(0.53) + 0.01, z(0.55)]], ORANGE, 0xf2a060, 14), vr, 0.04);

    return [tailFin, dorsal, adipose, anal, ventral, ...teeth(), ...speckles()];
  },
};
