// Tiny shared shapes for the instanced particle systems (bubbles, food, algae, waste).
import * as THREE from "three";

export const SHARED = {
  bubble: new THREE.IcosahedronGeometry(1, 3),
  pellet: new THREE.IcosahedronGeometry(1, 1),
  flake: new THREE.CircleGeometry(1, 6),
  algae: new THREE.CircleGeometry(1, 9),
  waste: new THREE.SphereGeometry(1, 6, 4),
};
