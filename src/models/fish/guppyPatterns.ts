// Guppy color patterns: Solid · Cobra · Grass · Mosaic · Tuxedo · Half-black, in one of
// eight colors. Each paints the body (per vertex) and the fins (per vertex, with faint rays).
// Cobra, Grass and Mosaic are one of a kind: a per-fish seed picks where the markings fall.
import * as THREE from "three";
import { GUPPY_COLORS, type GuppyColorDef, type GuppyLook } from "../../config";
import { patch, rays, ss, withRings } from "./bettaPatterns";
import type { BodySpot, FinShade } from "./kit";

export interface GuppyPaint {
  body(spot: BodySpot, out: THREE.Color): void;
  fin: FinShade;
  /** pectoral fin tint */
  pec: [number, number];
  main: number;
}

const SILVER = new THREE.Color(0xc8d6dc);
const SILVER_BELLY = new THREE.Color(0x9fc6e0);
const PALE = new THREE.Color(0xe8eef0);
const tmp = new THREE.Color();
const MULTI = [new THREE.Color(0x2ab0e8), new THREE.Color(0xff9a2a), new THREE.Color(0xe0409a)];

/** one color's fin gradient: root color → edge color. Multicolored fans cyan → orange → magenta bottom to top. */
function finColor(def: GuppyColorDef, base: THREE.Color, edge: THREE.Color, y: number, u: number, o: THREE.Color) {
  if (def.id === "multi") {
    const g = THREE.MathUtils.clamp(0.5 + y * 1.1, 0, 1) * 2;
    if (g < 1) o.copy(MULTI[0]).lerp(MULTI[1], g);
    else o.copy(MULTI[1]).lerp(MULTI[2], g - 1);
    o.lerp(tmp.setHex(0xfff0f8), u * 0.18);
  } else o.copy(base).lerp(edge, Math.pow(u, 0.85));
}

/**
 * Plain body: silvery, tinted toward the fin color (more for Solid, which is "predominantly one
 * color"), with the tail color creeping up the peduncle.
 */
function bodyBase(def: GuppyColorDef, tint: number, creep: number) {
  const base = new THREE.Color(def.id === "multi" ? 0xb88ad0 : def.hex);
  const fin0 = new THREE.Color(def.hex);
  return ({ t, vy }: BodySpot, o: THREE.Color) => {
    o.copy(SILVER).lerp(SILVER_BELLY, 1 - t * 1.6 < 0 ? 0 : Math.min(1, 1 - t * 1.6));
    o.lerp(base, tint * (0.6 + 0.4 * (1 - t)));
    if (t < creep) o.lerp(def.id === "multi" ? tmp.setHex(0xe0409a) : fin0, (creep - t) * 2);
    o.offsetHSL(0, 0, -0.08 * vy);
  };
}

function solid(def: GuppyColorDef): GuppyPaint {
  const base = new THREE.Color(def.hex);
  const edge = new THREE.Color(def.edge);
  const bb = bodyBase(def, 0.55, 0.35);
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body: bb,
    fin: withRings((y, _z, u, ang, o) => {
      finColor(def, base, edge, y, u, o);
      o.lerp(tmp.copy(o).offsetHSL(0, 0, -0.1), rays(u, ang) * 0.35);
    }, 4),
  };
}

/** Cobra / snakeskin: dark chain-like lines (noise contours) over the color, on body and tail. */
function cobra(def: GuppyColorDef, seed: number): GuppyPaint {
  const base = new THREE.Color(def.hex);
  const edge = new THREE.Color(def.edge);
  const bb = bodyBase(def, 0.5, 0.2);
  const s = 13 + seed * 29;
  const ink = (n: number, w: number) => 1 - ss(Math.abs(n - 0.5), 0.02, w);
  const mark = new THREE.Color(def.id === "black" ? 0x050508 : 0x1a1620);
  const light = def.id === "black";
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body(spot, o) {
      bb(spot, o);
      const k = ink(patch(spot.x * 1.4, spot.y, spot.z, 9, s), 0.07) * (1 - ss(spot.t, 0.35, 0.9));
      o.lerp(light ? tmp.setHex(0x70707e) : mark, k * 0.65);
    },
    fin: withRings((y, z, u, ang, o) => {
      finColor(def, base, edge, y, u, o);
      const k = ink(patch(0, y, z, 6.5, s), 0.085);
      o.lerp(light ? tmp.setHex(0x70707e) : mark, k * 0.7);
    }, 14),
  };
}

/** Grass: small, fine spots across the tail (and a few on the dorsal). */
function grass(def: GuppyColorDef, seed: number): GuppyPaint {
  const base = new THREE.Color(def.hex);
  const edge = new THREE.Color(def.edge);
  const bb = bodyBase(def, 0.45, 0.3);
  const s = 7 + seed * 23;
  const spot = new THREE.Color(def.id === "black" ? 0x8a8a9c : 0x16121c);
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body(sp, o) {
      bb(sp, o);
      // a light dusting of spots where the tail color meets the body
      const k = ss(patch(sp.x, sp.y, sp.z, 24, s), 0.64, 0.74) * (1 - ss(sp.t, 0.1, 0.4));
      o.lerp(spot, k * 0.5);
    },
    fin: withRings((y, z, u, ang, o) => {
      finColor(def, base, edge, y, u, o);
      const k = ss(patch(0, y, z, 17, s), 0.6, 0.72) * ss(u, 0.05, 0.25);
      o.lerp(spot, k * 0.75);
    }, 18),
  };
}

/** Mosaic: large irregular patches of a lighter, a darker and a white tone over the color. */
function mosaic(def: GuppyColorDef, seed: number): GuppyPaint {
  const base = new THREE.Color(def.hex);
  const edge = new THREE.Color(def.edge);
  const bb = bodyBase(def, 0.5, 0.3);
  const s1 = 5 + seed * 31, s2 = 17 + seed * 43;
  const dark = new THREE.Color(def.id === "black" ? 0x050508 : 0x1a1420);
  const pale = new THREE.Color(def.id === "black" ? 0x70707e : 0xfff6ec);
  const paint = (x: number, y: number, z: number, o: THREE.Color, soft: number) => {
    o.lerp(pale, ss(patch(x, y, z, 4.6, s1), 0.58 - soft, 0.66 + soft) * 0.75);
    o.lerp(dark, ss(patch(x, y, z, 5.4, s2), 0.6 - soft, 0.7 + soft) * 0.8);
  };
  return {
    main: def.hex,
    pec: [0xdfe9ee, def.edge],
    body(sp, o) {
      bb(sp, o);
      paint(sp.x * 0.8, sp.y, sp.z, o, 0);
    },
    fin: withRings((y, z, u, ang, o) => {
      finColor(def, base, edge, y, u, o);
      paint(0, y, z, o, 0.04);
      o.lerp(tmp.copy(o).offsetHSL(0, 0, -0.08), rays(u, ang) * 0.3);
    }, 16),
  };
}

/** Tuxedo: a dark, softly edged rear body (back + belly) with the color showing on the tail. */
function tuxedo(def: GuppyColorDef): GuppyPaint {
  const base = new THREE.Color(def.hex);
  const edge = new THREE.Color(def.edge);
  const bb = bodyBase(def, 0.25, 0);
  const dark = new THREE.Color(def.id === "black" ? 0x050508 : 0x16161e);
  return {
    main: def.hex,
    pec: [0xcfd8dc, def.edge],
    body(sp, o) {
      bb(sp, o);
      // a long soft fade: dark covers most of the rear body, thinning out toward the head
      o.lerp(dark, (1 - ss(sp.t, 0.45, 0.78)) * 0.92);
      o.offsetHSL(0, 0, 0.02 * sp.vy);
    },
    fin: withRings((y, _z, u, ang, o) => {
      finColor(def, base, edge, y, u, o);
      // the dark flows a little way into the fins
      o.lerp(dark, (1 - ss(u, 0.02, 0.3)) * 0.8);
      o.lerp(tmp.copy(o).offsetHSL(0, 0, -0.08), rays(u, ang) * 0.3);
    }, 6),
  };
}

/** Half-black: a crisp line across the body; pale front, dark rear half, colored tail. */
function halfblack(def: GuppyColorDef): GuppyPaint {
  const base = new THREE.Color(def.hex);
  const edge = new THREE.Color(def.edge);
  const dark = new THREE.Color(def.id === "black" ? 0x050508 : 0x101018);
  return {
    main: def.hex,
    pec: [0xe8eef0, def.edge],
    body(sp, o) {
      // pale pearly front; the fish's own color only shows on the tail
      o.copy(PALE).lerp(SILVER, 0.35 * (1 - sp.t)).offsetHSL(0, 0, -0.1 * sp.vy);
      o.lerp(dark, (1 - ss(sp.t, 0.47, 0.54)));
    },
    fin: withRings((y, _z, u, ang, o) => {
      finColor(def, base, edge, y, u, o);
      o.lerp(dark, (1 - ss(u, 0.0, 0.14)) * 0.9);
      o.lerp(tmp.copy(o).offsetHSL(0, 0, -0.08), rays(u, ang) * 0.3);
    }, 6),
  };
}

export function guppyPaint(look: GuppyLook, seed = 0): GuppyPaint {
  const def = GUPPY_COLORS.find((c) => c.id === look.color)!;
  switch (look.pattern) {
    case "cobra":
      return cobra(def, seed);
    case "grass":
      return grass(def, seed);
    case "mosaic":
      return mosaic(def, seed);
    case "tuxedo":
      return tuxedo(def);
    case "halfblack":
      return halfblack(def);
    default:
      return solid(def);
  }
}
