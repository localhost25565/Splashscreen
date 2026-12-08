// African Dwarf Frog: a plump, flat-headed little frog with bulging eyes on top, slim
// four-fingered hands and long webbed back feet. Olive-brown with dark speckles and a pale
// belly. No tail, no fins: it is fully aquatic, so it rides the fish pipeline, but the body
// stays rigid and the legs sit in the classic frog-swim pose (hind legs trailing, arms forward).
// Its kick-and-glide motion lives in entities/fish.ts.
import { BufferGeometry, MathUtils } from "three";
import { blob, hash3, limb, type V3 } from "../critters/kit";
import type { FishDesign } from "./kit";
import { tmpColor } from "./kit";

const SKIN = 0x6f7035;
const SPOT = 0x2a2616;
const BELLY = 0xeadfb8;
const HAND = 0xd2c796;
const EYE = 0xc8a23a;
const sm = MathUtils.smoothstep;

const flat = (g: BufferGeometry) => (g.index ? g.toNonIndexed() : g);

export const dwarfFrog: FishDesign = {
  id: "dwarf",
  palette: { body: [SKIN, SPOT], fin: [HAND, HAND] },
  profile: {
    // short and plump, rounded at the back, with a broad head that ends in a blunt snout
    len: 0.7,
    t: [0, 0.1, 0.35, 0.6, 0.8, 0.93, 1],
    h: [0.08, 0.11, 0.13, 0.12, 0.085, 0.06, 0.035],
    w: [0.09, 0.15, 0.19, 0.19, 0.17, 0.1, 0.04],
    y: [0, 0, 0, 0, -0.01, -0.02, -0.02],
  },
  bodyRes: [24, 14],
  eye: { r: 0.002 }, // the real eyes are bulges built in fins()
  pectoral: { scale: 0.01 },
  // no body wave: a frog's trunk stays stiff
  wave: { k: 1, front: 0, amp: 0.12, start: 0.5 },

  bodyColor({ t, vy, x, y, z }, o) {
    o.setHex(SKIN);
    const spot = hash3(Math.round(x * 36), Math.round(y * 36), Math.round(z * 36));
    if (spot > 0.78 && vy > -0.3) o.lerp(tmpColor.setHex(SPOT), 0.75);
    // darker saddle down the back
    o.lerp(tmpColor.setHex(SPOT), sm(vy, 0.6, 1) * 0.25 * (1 - sm(Math.abs(x), 0.05, 0.15)));
    // pale belly and throat
    o.lerp(tmpColor.setHex(BELLY), sm(-vy, 0.25, 0.65));
  },

  fins({ z }) {
    const out: BufferGeometry[] = [];
    for (const s of [1, -1] as const) {
      const p = (x: number, y: number, zz: number): V3 => [s * x, y, zz];
      // bulging eyes on top of the head, with a dark pupil
      out.push(
        blob(p(0.095, 0.1, z(0.8)), [0.05, 0.05, 0.05], EYE, [0, 0, 0], [10, 8]),
        blob(p(0.11, 0.105, z(0.84)), [0.026, 0.03, 0.02], 0x0c0c0c, [0, s * -0.4, 0], [8, 6]),
      );
      // hind legs: thigh tucked in at the hip, long shin, big webbed foot trailing behind
      out.push(
        blob(p(0.2, -0.02, z(0.22)), [0.07, 0.07, 0.13], SKIN, [0, s * -0.25, 0], [10, 8]),
        limb(p(0.24, -0.04, z(0.14)), p(0.3, -0.06, z(-0.1)), 0.05, 0.03, SKIN, 6),
        limb(p(0.3, -0.06, z(-0.1)), p(0.2, -0.09, z(-0.36)), 0.03, 0.022, SKIN, 6),
        blob(p(0.2, -0.1, z(-0.45)), [0.1, 0.012, 0.11], HAND, [0, s * 0.35, 0], [10, 5]),
      );
      // front legs: slim arms reaching forward with little splayed hands
      out.push(
        limb(p(0.15, -0.07, z(0.62)), p(0.2, -0.13, z(0.78)), 0.034, 0.022, SKIN, 5),
        blob(p(0.2, -0.15, z(0.84)), [0.05, 0.012, 0.045], HAND, [0, s * 0.3, 0], [8, 5]),
      );
    }
    return out.map(flat);
  },
};
