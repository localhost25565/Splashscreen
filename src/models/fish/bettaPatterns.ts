// Betta color patterns: Solid · Marble · Butterfly · Koi.
// Each pattern paints the body (per vertex) and the fins (per vertex, with fin-ray stripes).
// Marble, Koi and Butterfly are one of a kind: a per-fish seed picks patches / band shape.
import * as THREE from "three";
import { BETTA_BANDS, BETTA_COLORS, type BettaBand, type BettaColorDef, type BettaLook, type MarbleMix } from "../../config";
import type { BodySpot, FinShade } from "./kit";

export interface BettaPaint {
  body(spot: BodySpot, out: THREE.Color): void;
  fin: FinShade;
  /** main color, used for anything that needs a single swatch */
  main: number;
}

// ---------------------------------------------------------------- fixed-seed value noise
export function hash(x: number, y: number, z: number, seed: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453;
  return h - Math.floor(h);
}
const fade = (t: number) => t * t * (3 - 2 * t);
function vnoise(x: number, y: number, z: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const L = THREE.MathUtils.lerp;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz, seed);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), xf), L(c(0, 1, 0), c(1, 1, 0), xf), yf),
    L(L(c(0, 0, 1), c(1, 0, 1), xf), L(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  );
}
/** two-octave, domain-warped noise in 0..1: organic blotches with no grid-aligned edges */
export function patch(x: number, y: number, z: number, freq: number, seed: number) {
  // rotate off the lattice axes
  let a = (0.62 * x - 0.47 * y + 0.63 * z) * freq;
  let b = (0.39 * x + 0.88 * y + 0.27 * z) * freq;
  const c = (-0.68 * x + 0.08 * y + 0.73 * z) * freq;
  // warp so blob outlines wobble
  a += (vnoise(b * 0.9, c * 0.9, a * 0.9, seed + 3) - 0.5) * 0.7;
  b += (vnoise(c * 0.9, a * 0.9, b * 0.9, seed + 5) - 0.5) * 0.7;
  return vnoise(a, b, c, seed) * 0.8 + vnoise(a * 2.1 + 5.1, b * 2.1, c * 2.1, seed + 7) * 0.2;
}
export const ss = THREE.MathUtils.smoothstep;
const tmp = new THREE.Color();
const tmp2 = new THREE.Color();

/** fin-ray stripes: 0..1, fading in away from the root */
export const rays = (u: number, ang: number) => (0.5 + 0.5 * Math.cos(ang * 26)) * ss(u, 0.08, 0.45);

// ---------------------------------------------------------------- patterns
export const withRings = (f: FinShade, rings: number) => Object.assign(f, { rings });

function solid(def: BettaColorDef): BettaPaint {
  const base = new THREE.Color(def.hex);
  const hsl = base.getHSL({ h: 0, s: 0, l: 0 });
  // very dark colors show their fin rays lighter, everything else darker
  const dark = hsl.l < 0.2;
  const light = hsl.l > 0.85;
  const ray = base.clone().offsetHSL(0, 0, dark ? 0.07 : light ? -0.1 : -0.16);
  const edge = base.clone().offsetHSL(0, -0.1, dark ? 0.06 : light ? -0.04 : 0.18);
  const sheen = def.sheen !== undefined ? new THREE.Color(def.sheen) : null;
  return {
    main: def.hex,
    body({ vy, t }, o) {
      o.copy(base);
      // darker back, a touch lighter belly, slightly deeper toward the tail
      o.offsetHSL(0, 0, (dark ? -0.03 : light ? -0.05 : -0.07) * vy - (1 - t) * 0.04);
      // iridescent colors shimmer along the upper flank
      if (sheen) o.lerp(sheen, ss(vy, -0.1, 0.6) * (1 - ss(vy, 0.75, 1)) * 0.45);
    },
    fin: withRings((_y, _z, u, ang, o) => {
      o.copy(base).offsetHSL(0, 0.02, dark ? 0.02 - u * 0.02 : 0.05 - u * 0.08);
      if (sheen) o.lerp(sheen, (1 - u) * 0.2);
      o.lerp(ray, rays(u, ang) * 0.55);
      // soft glow along the edge
      o.lerp(edge, ss(u, 0.86, 1) * 0.5);
    }, 4),
  };
}

/**
 * Butterfly: body / inner-fin color with a crisp contrasting band on the outer fins.
 * The band is white, pale yellow, or clear (see-through, via per-vertex opacity).
 * Two-tone colors (finHex) paint the inner fins differently from the body.
 */
function butterfly(def: BettaColorDef, bandId: BettaBand, seed: number): BettaPaint {
  const body = solid(def);
  const inner = def.finHex !== undefined ? solid({ ...def, hex: def.finHex }) : body;
  const clear = bandId === "clear";
  const band = new THREE.Color(BETTA_BANDS.find((b) => b.id === bandId)!.hex);
  const bandRay = band.clone().offsetHSL(0, 0, -0.08);
  // every butterfly is a little different: where the band starts, how crisp it is, how wavy its edge
  const start = 0.5 + hash(1, 2, 3, seed) * 0.16;
  const width = 0.04 + hash(4, 5, 6, seed) * 0.08;
  const wobble = 0.03 + hash(7, 8, 9, seed) * 0.07;
  const sw = 31 + seed * 17;
  return {
    main: def.hex,
    body: body.body,
    fin: withRings((y, z, u, ang, o) => {
      inner.fin(y, z, u, ang, o);
      // the band starts roughly halfway out, along a wavy edge unique to this fish
      const edge = start + (seed ? (patch(0, y, z, 3.2, sw) - 0.5) * 2 * wobble : 0);
      const w = ss(u, edge, edge + width);
      o.lerp(tmp.copy(band).lerp(bandRay, rays(u, ang) * 0.4), w);
      // clear edges fade to mostly see-through, keeping faint rays visible
      if (!clear) return 1;
      // see-through membrane: faint rays, and a slightly firmer rim so the fin outline still reads
      return 1 - w * (0.62 - rays(u, ang) * 0.18) + ss(u, 0.93, 1) * 0.22;
    }, 10),
  };
}

/**
 * Marble: irregular splotches over a base color, in one of several color combinations.
 * Like Koi, every marble fish is one of a kind: `seed` picks where the splotches fall.
 */
function marble(def: BettaColorDef, seed: number): BettaPaint {
  const mix: MarbleMix = def.marble!;
  const base = new THREE.Color(mix.base);
  const layers = mix.layers.map((l) => ({ ...l, color: new THREE.Color(l.hex), s: 3 + l.field * 101 + seed * 41 }));
  const sheen = mix.sheen !== undefined ? new THREE.Color(mix.sheen) : null;
  const light = base.getHSL({ h: 0, s: 0, l: 0 }).l > 0.6;
  // fins use a softer edge (their mesh is coarser than the body's) and can carry extra color
  const paint = (x: number, y: number, z: number, o: THREE.Color, fin: boolean) => {
    o.copy(base);
    for (const l of layers) {
      const soft = fin ? 0.06 : 0;
      const n = patch(x, y, z, l.freq, l.s) + (fin ? l.finBias ?? 0 : 0);
      o.lerp(l.color, ss(n, l.lo - soft, l.hi + soft));
    }
  };
  return {
    main: def.hex,
    body({ x, y, z, vy }, o) {
      paint(x * 0.6, y, z, o, false);
      o.offsetHSL(0, 0, -0.05 * vy);
      if (sheen) o.lerp(sheen, ss(vy, -0.1, 0.6) * (1 - ss(vy, 0.75, 1)) * 0.35);
    },
    fin: withRings((y, z, u, ang, o) => {
      paint(0, y, z, o, true);
      if (sheen) o.lerp(sheen, (1 - u) * 0.15);
      // rays streak through the splotches (pale on light bases, darker on dark ones)
      o.lerp(tmp.copy(o).offsetHSL(0, 0, light ? 0.1 : -0.12), rays(u, ang) * 0.4);
    }, 16),
  };
}

/** Koi patches are unique per fish: `seed` (the fish id) picks the layout. */
function koi(seed: number): BettaPaint {
  const so = 11 + seed * 37, sb = 29 + seed * 53;
  const white = new THREE.Color(0xfff3e8);
  const orange = new THREE.Color(0xff6a1c);
  const black = new THREE.Color(0x16161c);
  const paint = (x: number, y: number, z: number, o: THREE.Color, orangeBias: number, soft = 0) => {
    o.copy(white).lerp(orange, ss(patch(x, y, z, 5.5, so) + orangeBias, 0.42 - soft, 0.56 + soft));
    o.lerp(black, ss(patch(x, y, z, 7, sb), 0.6 - soft, 0.71 + soft));
  };
  return {
    main: 0xff6a1c,
    body({ x, y, z, vy }, o) {
      paint(x * 0.6, y, z, o, 0);
      o.offsetHSL(0, 0, -0.04 * vy);
    },
    fin: withRings((y, z, u, ang, o) => {
      // fins lean orange, with black streaks
      paint(0, y, z, o, 0.12, 0.05);
      o.lerp(tmp.copy(o).offsetHSL(0, 0, -0.12), rays(u, ang) * 0.5);
    }, 16),
  };
}

export function bettaPaint(look: BettaLook, seed = 0): BettaPaint {
  const def = BETTA_COLORS.find((c) => c.id === look.color)!;
  switch (look.pattern) {
    case "marble":
      return marble(def, seed);
    case "butterfly":
      return butterfly(def, look.band ?? "white", seed);
    case "koi":
      return koi(seed);
    default:
      return solid(def);
  }
}
