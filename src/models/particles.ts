// Tiny shared shapes for the instanced particle systems (bubbles, food, algae, waste).
import { CircleGeometry, IcosahedronGeometry, SphereGeometry } from "three";

export const SHARED = {
  bubble: new IcosahedronGeometry(1, 3),
  pellet: new IcosahedronGeometry(1, 1),
  flake: new CircleGeometry(1, 6),
  algae: new CircleGeometry(1, 9),
  waste: new SphereGeometry(1, 6, 4),
};
