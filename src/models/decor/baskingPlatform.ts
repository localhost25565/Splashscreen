// Basking Platform: a turtle ramp that hangs on the back glass from suction cups, like the ones sold for pet turtles.
// A flat turf deck sits just under the water line (a turtle on it is about half out of the water) and a sloped turf
// ramp runs down from its left end into the water. Under the turf is a dark backing and a pale acrylic plate, with
// a clear bracket against the glass.
// The model's origin is on the back glass at the water line (x = the deck's left end), so it hangs from the surface
// whatever the tank size; its height follows the tank only through the ramp's depth.
import { BoxGeometry, type BufferGeometry, type Color, CylinderGeometry, ExtrudeGeometry, Shape } from "three";
import { TANK } from "../../config";
import { lerpHex, merge, paint, solid } from "../geo";

/** how far the deck's top sits under the water line (a turtle's shell is ~0.33 tall: about half of it stays out) */
export const DECK_DROP = 0.17;
const DECK_W = 1.5; // along the glass
const DECK_D = 1.0; // out from the glass
const SLOPE = Math.atan2(1, 1.45); // ~35 degrees

/** the layout for the current tank (model coordinates: x along the glass, y up from the water line, z out from the glass) */
export function baskingLayout() {
  const rd = Math.min(1.3, TANK.h * 0.32); // how far the ramp's foot is below the deck
  const rl = rd / Math.tan(SLOPE); // how far it reaches out sideways
  return { deckTop: -DECK_DROP, deckW: DECK_W, deckD: DECK_D, rampDrop: rd, rampRun: rl, footX: -rl - 0.15, footY: -DECK_DROP - rd };
}

const hash = (x: number, z: number) => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** one turf slab: green speckled top, dark backing and a pale acrylic plate. Top face at y = 0, centred on x = 0, spanning z 0 .. DECK_D. */
function slab(len: number): BufferGeometry {
  const turf = new BoxGeometry(len, 0.07, DECK_D, Math.round(len * 16), 1, 16).translate(0, -0.035, DECK_D / 2);
  const grass = (x: number, y: number, z: number, o: Color) => {
    if (y < -0.05) return lerpHex(0x2d5a22, 0x1d3a17, 0, o); // the cut edge: deep green
    const n = hash(Math.round(x * 40), Math.round(z * 40)), m = hash(Math.round(x * 9), Math.round(z * 9));
    return lerpHex(0x3f8f2a, 0x78c23c, n * 0.7 + m * 0.3, o);
  };
  return merge([
    paint(turf, grass),
    solid(new BoxGeometry(len, 0.03, DECK_D).translate(0, -0.085, DECK_D / 2), 0x1b2a19),
    solid(new BoxGeometry(len + 0.06, 0.03, DECK_D + 0.06).translate(0, -0.115, DECK_D / 2), 0xcfdee4),
  ]);
}

export function baskingPlatform(): BufferGeometry {
  const L = baskingLayout();
  const parts: BufferGeometry[] = [];
  // the flat deck, out from x = 0 to the right
  parts.push(slab(L.deckW).translate(L.deckW / 2, L.deckTop, 0));
  // the ramp: the same slab tilted down to the left, meeting the deck's top at its left end
  const len = Math.hypot(L.rampRun, L.rampDrop) + 0.04;
  parts.push(slab(len).translate(-(len / 2 - 0.02), 0, 0).rotateZ(SLOPE).translate(0, L.deckTop, 0));
  // the acrylic bracket against the glass, two triangular gussets under the deck and two suction cups behind it
  const plate = new BoxGeometry(1.1, 0.55, 0.03).translate(0.2 + 0.55, L.deckTop - 0.13 - 0.275, 0.015);
  parts.push(solid(plate, 0xdbe8ee));
  const tri = new Shape().moveTo(0, 0).lineTo(0.75, 0).lineTo(0, -0.5).lineTo(0, 0);
  for (const gx of [0.25, 1.25]) {
    const g = new ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(gx + 0.03, L.deckTop - 0.13, 0.03);
    g.deleteAttribute("uv");
    parts.push(solid(g, 0xdbe8ee));
  }
  for (const cx of [0.4, 1.1]) {
    parts.push(solid(new CylinderGeometry(0.11, 0.09, 0.035, 14).rotateX(Math.PI / 2).translate(cx, L.deckTop - 0.33, -0.012), 0xeef6f9));
  }
  return merge(parts);
}
