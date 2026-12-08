// African Dwarf Frog: a small, flat, wide-headed frog with big webbed back feet, slim
// four-fingered hands and tiny eyes set on top of a blunt snout. Olive-brown with dark
// speckles and a pale belly. Fully aquatic, so it uses the fish pipeline (the swim wave is
// just a gentle body wiggle) with its legs built as static parts.
import { BufferGeometry, MathUtils } from "three";
import { blob, hash3, limb, type V3 } from "../critters/kit";
import type { FishDesign } from "./kit";
import { tmpColor } from "./kit";

const SKIN = 0x7a7a3a;
const SPOT = 0x2e2a18;
const BELLY = 0xe8dcb0;
const HAND = 0xc9bf8a;
const sm = MathUtils.smoothstep;

const flat = (g: BufferGeometry) => (g.index ? g.toNonIndexed() : g);

export const dwarfFrog: FishDesign = {
  id: "dwarf",
  palette: { body: [SKIN, SPOT], fin: [HAND, HAND] },
  profile: {
    len: 1,
    t: [0, 0.15, 0.4, 0.65, 0.85, 0.95, 1],
    h: [0.03, 0.08, 0.115, 0.12, 0.09, 0.06, 0.03],
    w: [0.03, 0.1, 0.165, 0.175, 0.15, 0.09, 0.035],
  },
  bodyRes: [26, 14],
  eye: { r: 0.032 },
  pectoral: { scale: 0.01 },
  // a lazy wiggle: the frog kicks along rather than undulating like a fish
  wave: { k: 2.2, front: 0.3, amp: 0.5, start: 0.45 },

  bodyColor({ t, vy, x, y, z }, o) {
    o.setHex(SKIN);
    // dark speckles on the back
    const spot = hash3(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40));
    if (spot > 0.8 && vy > -0.2) o.lerp(tmpColor.setHex(SPOT), 0.8);
    // pale belly
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.3, 0.7));
    // darker band behind the eyes
    o.lerp(tmpColor.setHex(SPOT), sm(Math.abs(t - 0.78), 0.1, 0) * 0.25 * (vy > 0 ? 1 : 0));
  },

  fins({ z }) {
    const legs: BufferGeometry[] = [];
    for (const s of [1, -1] as const) {
      const p = (x: number, y: number, zz: number): V3 => [s * x, y, zz];
      // back legs: chunky thigh, slim shin, big webbed foot trailing behind
      legs.push(
        blob(p(0.2, -0.05, z(0.25)), [0.065, 0.06, 0.12], SKIN, [0, s * -0.3, 0], [10, 7]),
        limb(p(0.22, -0.06, z(0.2)), p(0.2, -0.07, z(0.02)), 0.04, 0.028, SKIN, 6),
        blob(p(0.2, -0.08, z(-0.08)), [0.12, 0.012, 0.1], HAND, [0, s * 0.3, 0], [10, 5]),
      );
      // front legs: thin arms with little hands
      legs.push(
        limb(p(0.13, -0.05, z(0.68)), p(0.17, -0.14, z(0.74)), 0.032, 0.022, SKIN, 5),
        blob(p(0.18, -0.16, z(0.78)), [0.045, 0.012, 0.05], HAND, [0, s * 0.2, 0], [8, 5]),
      );
    }
    return legs.map(flat);
  },
};
