// Basking Platform: a turtle ramp that hangs on the left or right end glass from suction cups, like the ones sold for
// pet turtles. A long flat turf deck juts out from the glass just under the water line (a turtle on it is about half
// out of the water) and a shorter turf ramp slopes gently down from its far end into the water. Under the turf is a dark
// backing and a pale acrylic plate, with a clear bracket against the glass.
// The model's origin is on the glass at the water line: +x runs out into the tank, z along the glass. The right-hand
// glass turns it half a turn. Its height follows the tank only through the ramp's depth.
import { BoxGeometry, type BufferGeometry, type Color, CylinderGeometry, ExtrudeGeometry, Shape } from "three";
import { TANK } from "../../config";
import { lerpHex, merge, paint, solid } from "../geo";

/** how far the deck's top sits under the water line (a turtle's shell is ~0.33 tall: most of it stays out) */
export const DECK_DROP = 0.05;
const DECK_L = 1.8; // how far the deck juts out from the glass
const DECK_W = 1.0; // along the glass
const RAMP_RUN = 1.0; // how far the ramp reaches out past the deck's end (always shorter than the deck)
const RAMP_DROP = 0.4; // how far its foot is below the deck's top
/** the ramp's height below the deck top at u = 0 (where it meets the deck) .. 1 (its foot): flat at the deck, easing down into the water */
const rampCurve = (u: number) => -RAMP_DROP * Math.pow(u, 1.5);

/** the layout for the current tank (model coordinates: x out from the glass, y up from the water line, z along the glass) */
export function baskingLayout() {
  return { deckTop: -DECK_DROP, deckL: DECK_L, deckW: DECK_W, rampDrop: RAMP_DROP, rampRun: RAMP_RUN, footX: DECK_L + RAMP_RUN + 0.15, footY: -DECK_DROP - RAMP_DROP, curve: rampCurve };
}

const hash = (x: number, z: number) => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** one turf slab running along +x from x = 0: green speckled top, dark backing and a pale acrylic plate. Top face at y = 0, centred on z = 0. */
function slab(len: number): BufferGeometry {
  const segs = Math.max(2, Math.round(len * 16));
  const turf = new BoxGeometry(len, 0.07, DECK_W, segs, 1, 16).translate(len / 2, -0.035, 0);
  const grass = (x: number, y: number, z: number, o: Color) => {
    if (y < -0.05) return lerpHex(0x2d5a22, 0x1d3a17, 0, o); // the cut edge: deep green
    const n = hash(Math.round(x * 40), Math.round(z * 40)), m = hash(Math.round(x * 9), Math.round(z * 9));
    return lerpHex(0x3f8f2a, 0x78c23c, n * 0.7 + m * 0.3, o);
  };
  return merge([
    paint(turf, grass),
    solid(new BoxGeometry(len, 0.03, DECK_W, segs, 1, 1).translate(len / 2, -0.085, 0), 0x1b2a19),
    solid(new BoxGeometry(len + 0.06, 0.03, DECK_W + 0.06, segs, 1, 1).translate(len / 2, -0.115, 0), 0xcfdee4),
  ]);
}

/** bend a slab running along +x (length `len`) so its top follows the ramp curve (y below the start, as a function of x) */
function bend(g: BufferGeometry, len: number): BufferGeometry {
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = Math.min(len, Math.max(0, pos.getX(i)) ), y = pos.getY(i);
    const u = x / len, e = 0.001;
    const slope = ((rampCurve(Math.min(1, u + e)) - rampCurve(Math.max(0, u - e))) / (Math.min(1, u + e) - Math.max(0, u - e))) / len; // dy/dx
    const n = Math.hypot(1, slope);
    // offset from the curve along its normal, so the turf keeps its thickness on the slope
    pos.setXYZ(i, x + (-slope / n) * y + Math.min(0, pos.getX(i)), rampCurve(u) + (1 / n) * y, pos.getZ(i));
  }
  g.computeVertexNormals();
  return g;
}

export function baskingPlatform(): BufferGeometry {
  const L = baskingLayout();
  const parts: BufferGeometry[] = [];
  // the long flat deck, out from the glass
  parts.push(slab(L.deckL).translate(0, L.deckTop, 0));
  // the shorter ramp: the same slab bent into a curve that is level where it meets the deck and eases down to its foot
  parts.push(bend(slab(L.rampRun), L.rampRun).translate(L.deckL, L.deckTop, 0));
  // the acrylic bracket against the glass, two triangular gussets under the deck and two suction cups behind it
  parts.push(solid(new BoxGeometry(0.03, 0.55, 0.9).translate(0.015, L.deckTop - 0.13 - 0.275, 0), 0xdbe8ee));
  const tri = new Shape().moveTo(0, 0).lineTo(0.75, 0).lineTo(0, -0.5).lineTo(0, 0);
  for (const gz of [-0.4, 0.4]) {
    const g = new ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false }).translate(0.03, L.deckTop - 0.13, gz - 0.015);
    g.deleteAttribute("uv");
    parts.push(solid(g, 0xdbe8ee));
  }
  for (const cz of [-0.25, 0.25]) {
    parts.push(solid(new CylinderGeometry(0.11, 0.09, 0.035, 14).rotateZ(Math.PI / 2).translate(-0.012, L.deckTop - 0.33, cz), 0xeef6f9));
  }
  return merge(parts);
}
