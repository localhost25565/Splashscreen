// Freshwater snails: Nerite, Mystery, Ramshorn, Malaysian Trumpet, Assassin and Bladder / Pond.
// A lofted spiral shell on a soft foot, with a head that bobs and feelers that sway.
// Length is about 1 (head → foot tail); the species' `size` scales it to the tank.
import { BufferGeometry, Color, MathUtils, Matrix4, Vector3 } from "three";
import type { SpeciesId } from "../../config";
import { blob, combine, hash3, lerpColor, limb, spiralShell, tube, type ShellSpec, type V3 } from "./kit";
import type { CritterParts } from "./index";

interface SnailLook {
  /** shell colors per variant (meaning is up to the species' paint function) */
  shell: [number, number];
  foot: number;
  /** darker top of the foot / head */
  head: number;
  inside: number;
  eye: number;
}

const _c = new Color();
const smooth = (x: number, a: number, b: number) => MathUtils.smoothstep(x, a, b);

/** frame mapping shell (u, v, w) → snail: the axis w tilts up & back by `tilt`, the opening faces forward-right */
function conical(tilt: number, lift: number, shift: number) {
  const ax = new Vector3(0, Math.sin(tilt), -Math.cos(tilt));
  const fwd = new Vector3(0, 0, 1);
  const u = fwd.clone().addScaledVector(ax, -fwd.dot(ax)).normalize();
  const v = new Vector3().crossVectors(ax, u);
  return new Matrix4().makeBasis(u, v, ax).setPosition(0, lift, shift);
}

/** a coil standing on its side: the spiral lies in the snail's side plane (Y-Z), axis along X */
function planar(lift: number, shift: number) {
  // u → +Z (forward), v → +Y (up), w → -X: (u × v = -X, so the frame stays right-handed)
  return new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0)).setPosition(0, lift, shift);
}

interface Spec {
  shell: ShellSpec;
  place: Matrix4;
  /** foot width, length and head size */
  foot: [number, number];
  /** long feelers (mystery) and the breathing siphon */
  feelers?: boolean;
  siphon?: boolean;
  /** eyes sit on the tips of the upper tentacles (pond, ramshorn) or at the base (nerite, mystery) */
  eyeTip: boolean;
  tent: number;
}

export function buildSnail(species: SpeciesId, variant: string): CritterParts {
  const look = LOOKS[species][variant] ?? Object.values(LOOKS[species])[0];
  const sp = specFor(species, variant);
  const shell = spiralShell(sp.shell, sp.place);

  // ---------------------------------------------------------------- foot (static)
  const fw = sp.foot[0], fl = sp.foot[1];
  const soft = (x: number, y: number, z: number, o: Color) => {
    lerpColor(look.foot, look.head, Math.max(0, y) * 0.9, o);
    if (species === "assassin" || species === "mts") if (hash3(x * 6, y * 6, z * 6) > 0.86) o.lerp(_c.setHex(look.head), 0.7);
    if (species === "pond" && hash3(x * 8, y * 8, z * 8) > 0.84) o.lerp(_c.setHex(0xe8c860), 0.55);
  };
  const foot: BufferGeometry[] = [
    blob([0, 0.075, -0.02], [fw, 0.075, fl], soft, [0, 0, 0], [12, 7]),
    // a skirt of foot peeking out around the shell
    blob([0, 0.05, -0.15], [fw * 0.95, 0.05, fl * 0.7], look.foot, [0, 0, 0], [10, 5]),
  ];

  // ---------------------------------------------------------------- head, neck and feelers (animated: bobs and sways)
  const head: BufferGeometry[] = [];
  const hz = fl - 0.2;
  head.push(blob([0, 0.13, hz - 0.04], [fw * 0.78, 0.1, 0.2], soft, [-0.15, 0, 0], [10, 7]));
  head.push(blob([0, 0.09, hz + 0.1], [fw * 0.6, 0.06, 0.13], look.foot, [0, 0, 0], [8, 5]));
  for (const s of [1, -1] as const) {
    const base: V3 = [s * fw * 0.4, 0.2, hz + 0.02];
    const tip: V3 = [s * (fw * 0.4 + 0.07), 0.2 + 0.1 * sp.tent, hz + 0.1 + 0.06 * sp.tent];
    const bend: V3 = [(base[0] + tip[0]) / 2 + s * 0.012, (base[1] + tip[1]) / 2 + 0.018, (base[2] + tip[2]) / 2 - 0.012];
    head.push(...tube([base, bend, tip], 0.026, 0.012, look.head, 5));
    // eyes: dots on the tips, or little bumps lower down
    const ep: V3 = sp.eyeTip ? tip : [s * (fw * 0.4 + 0.045), 0.16, hz + 0.1];
    head.push(blob(ep, [0.026, 0.026, 0.026], look.eye, [0, 0, 0], [7, 5]));
    if (sp.feelers) {
      head.push(...tube([[s * 0.05, 0.1, hz + 0.18], [s * 0.1, 0.07, hz + 0.34], [s * 0.18, 0.05, hz + 0.52], [s * 0.3, 0.04, hz + 0.62]], 0.02, 0.006, look.foot, 5));
    } else {
      head.push(...tube([[s * 0.05, 0.09, hz + 0.2], [s * 0.1, 0.07, hz + 0.3]], 0.018, 0.008, look.foot, 4));
    }
  }
  if (sp.siphon) {
    // the breathing tube mystery snails hold up to the surface
    head.push(...tube([[-fw * 0.55, 0.15, hz - 0.12], [-fw * 0.9, 0.3, hz - 0.1], [-fw * 1.0, 0.46, hz - 0.3], [-fw * 0.8, 0.52, hz - 0.5]], 0.034, 0.02, look.head, 5));
  }

  shell.computeBoundingBox();
  const mid = shell.boundingBox!.getCenter(new Vector3());
  return {
    body: shell,
    // the soft body is separate so it can withdraw into the shell (asleep)
    foot: combine(foot),
    withdraw: [mid.x, mid.y, mid.z],
    head: combine(head),
    // pivot at the back of the head, where it joins the foot, so the head turns without sliding off it
    hip: [0, 0.12, hz - 0.22],
  };
}

// ------------------------------------------------------------------ looks
const LOOKS: Record<string, Record<string, SnailLook>> = {
  nerite: {
    zebra: { shell: [0xd8b84a, 0x2a2418], foot: 0x9a9a8e, head: 0x6a6a60, inside: 0x3a2a1a, eye: 0x101010 },
    tiger: { shell: [0xe08a24, 0x3a1c0c], foot: 0xa49a8a, head: 0x726a5c, inside: 0x3a2a1a, eye: 0x101010 },
  },
  mystery: {
    gold: { shell: [0xf2c42a, 0xc89212], foot: 0xe8d8a0, head: 0xc8b070, inside: 0x6a4a18, eye: 0x181818 },
    ivory: { shell: [0xf4eede, 0xd8ceb4], foot: 0xf6f2e4, head: 0xdcd2b8, inside: 0x8a7a5a, eye: 0x181818 },
    blue: { shell: [0x2c4fb8, 0x16286a], foot: 0x7a8aa4, head: 0x4a587a, inside: 0x101a3a, eye: 0x101010 },
    purple: { shell: [0x8a3cc0, 0x4a1a74], foot: 0xb08ac8, head: 0x7a5aa0, inside: 0x28103c, eye: 0x101010 },
  },
  ramshorn: {
    brown: { shell: [0xa86a34, 0x6a3a1c], foot: 0xb8a490, head: 0x6a5a4a, inside: 0x3a2010, eye: 0x101010 },
    red: { shell: [0xd8342a, 0x8a1a14], foot: 0xe0a090, head: 0xa05a4a, inside: 0x4a0e0a, eye: 0x101010 },
    pink: { shell: [0xf08cb4, 0xc85a88], foot: 0xf2c8d4, head: 0xd89ab0, inside: 0x7a2a4a, eye: 0x101010 },
    blue: { shell: [0x3c78d8, 0x1c3e8a], foot: 0x9ab4d8, head: 0x5a7aa8, inside: 0x0e1c40, eye: 0x101010 },
  },
  mts: { trumpet: { shell: [0xb89a68, 0x6a5238], foot: 0xa8a49a, head: 0x6a665c, inside: 0x3a2c1c, eye: 0x101010 } },
  assassin: { assassin: { shell: [0xe8c33c, 0x4a2c14], foot: 0xc8c49a, head: 0x8a8460, inside: 0x3a2610, eye: 0x101010 } },
  pond: { pond: { shell: [0xd8b878, 0xb89050], foot: 0xa0a8a0, head: 0x6a726a, inside: 0x6a4a20, eye: 0x101010 } },
};

function specFor(species: SpeciesId, variant: string): Spec {
  const look = LOOKS[species][variant] ?? Object.values(LOOKS[species])[0];
  const [a, b] = look.shell;
  const mix = (t: number, o: Color) => lerpColor(a, b, t, o);
  switch (species) {
    case "nerite":
      return {
        // a rounded dome: one big whorl and a tiny low spire
        shell: {
          turns: 2.3, r0: 0.19, shrink: 0.3, tube0: 0.2, tubeShrink: 0.38, rise: 1.4, phase: 0.2, dir: 1, inside: look.inside, steps: 40, radial: 12,
          paint: (k, phi, o) => {
            if (variant === "tiger") {
              // orange with thin dark zig-zag stripes running with the growth lines
              mix(smooth(Math.sin(k * 52 + Math.sin(phi * 3) * 1.4), 0.4, 0.75), o);
            } else {
              // zebra: bold stripes across the whorl
              mix(smooth(Math.sin(k * 36 + phi * 0.4), -0.1, 0.3), o);
            }
          },
        },
        place: conical(1.1, 0.2, -0.1),
        foot: [0.2, 0.46],
        eyeTip: false,
        tent: 0,
      };
    case "mystery":
      return {
        shell: {
          turns: 3.2, r0: 0.2, shrink: 0.5, tube0: 0.2, tubeShrink: 0.58, rise: 2.2, phase: 0.2, dir: 1, inside: look.inside, steps: 20, radial: 12,
          paint: (k, phi, o) => {
            mix(0.1 + 0.5 * Math.max(0, Math.sin(phi * 1.0 + 0.5)) * 0.6, o);
            if (Math.abs(Math.sin(k * Math.PI * 2 * 1.0)) > 0.97) mix(1, o); // suture line between whorls
          },
        },
        place: conical(1.1, 0.2, -0.12),
        foot: [0.2, 0.46],
        feelers: true,
        siphon: true,
        eyeTip: false,
        tent: 0.2,
      };
    case "ramshorn":
      return {
        // a flat coil standing on its side, whorls growing out of the middle
        shell: {
          turns: 3.0, r0: 0.34, shrink: 0.5, tube0: 0.1, tubeShrink: 0.62, rise: 0, phase: -1.55, dir: -1, inside: look.inside, steps: 16, radial: 9,
          paint: (k, phi, o) => {
            mix(0.1 + 0.25 * Math.sin(k * 14) ** 2, o);
            if (Math.sin(phi) < -0.6) mix(0.55, o);
          },
        },
        place: planar(0.43, -0.12),
        foot: [0.16, 0.44],
        eyeTip: true,
        tent: 1,
      };
    case "mts":
      return {
        // a tall, slender cone with many tight whorls
        shell: {
          turns: 7.5, r0: 0.105, shrink: 0.86, tube0: 0.085, tubeShrink: 0.865, rise: 1.05, phase: 0.1, dir: 1, inside: look.inside, steps: 16, radial: 8,
          ribs: [0.05, 1],
          paint: (k, phi, o) => {
            mix(0.1 + 0.2 * Math.sin(phi * 2) ** 2, o);
            if (Math.sin(k * 6 + phi) > 0.8) mix(0.9, o);
          },
        },
        place: conical(1.0, 0.1, -0.16),
        foot: [0.13, 0.42],
        eyeTip: true,
        tent: 0.6,
      };
    case "assassin":
      return {
        // a pointed cone with bold yellow & dark-brown spiral bands
        shell: {
          turns: 7.5, r0: 0.115, shrink: 0.85, tube0: 0.1, tubeShrink: 0.855, rise: 1.15, phase: 0.1, dir: 1, inside: look.inside, steps: 16, radial: 8,
          paint: (k, phi, o) => mix(Math.sin(phi * 2 + 0.8) > 0.15 ? 1 : 0, o),
        },
        place: conical(1.0, 0.1, -0.16),
        foot: [0.13, 0.42],
        eyeTip: true,
        tent: 0.6,
      };
    default:
      // pond: a thin honey-colored egg with a pointed spire and a big opening
      return {
        shell: {
          turns: 3.2, r0: 0.15, shrink: 0.42, tube0: 0.16, tubeShrink: 0.5, rise: 2.4, phase: 0.1, dir: 1, inside: look.inside, steps: 18, radial: 10,
          paint: (k, phi, o) => mix(0.15 + 0.35 * Math.sin(k * 9 + phi) ** 2 * 0.5, o),
        },
        place: conical(1.0, 0.15, -0.12),
        foot: [0.15, 0.44],
        eyeTip: true,
        tent: 0.9,
      };
  }
}

const shellCache = new Map<string, BufferGeometry>();
/** Just the empty shell of a snail (what's left when it dies), centred on its middle. Cached per look. */
export function buildEmptyShell(species: SpeciesId, variant: string): BufferGeometry {
  const key = species + ":" + variant;
  let g = shellCache.get(key);
  if (!g) {
    const sp = specFor(species, LOOKS[species][variant] ? variant : Object.keys(LOOKS[species])[0]);
    g = spiralShell(sp.shell, sp.place);
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new Vector3());
    g.translate(-c.x, -c.y, -c.z);
    g.computeBoundingBox();
    shellCache.set(key, g);
  }
  return g;
}
