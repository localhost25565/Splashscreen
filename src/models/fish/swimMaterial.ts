// Fish material: smooth vertex-colored standard material with a swim-wave vertex shader.
// The whole fish bends as one piece (no hinged tail), and pectoral fins flutter.
import * as THREE from "three";

export interface FishUniforms {
  uPhase: { value: number };
  uAmp: { value: number };
  uPec: { value: number };
  /** wave starts at this z (just behind the head)… */
  uZ0: { value: number };
  /** …and is strongest at the tail tip */
  uZ1: { value: number };
}

const baseMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.75,
  metalness: 0,
  side: THREE.FrontSide,
});

/** A per-fish material sharing one compiled program; uniforms are per fish. */
export function swimMaterial(u: FishUniforms) {
  const m = baseMaterial.clone();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uPhase; uniform float uAmp; uniform float uPec; uniform float uZ0; uniform float uZ1;
        attribute float aPec;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        // body wave: 0 at the head, growing smoothly toward the tail tip
        float sw = clamp((uZ0 - position.z) / (uZ0 - uZ1), 0.0, 1.0);
        float sw2 = sw * sw;
        transformed.x += sin(uPhase - sw * 2.4) * uAmp * sw2;
        // pectoral flutter
        transformed.x += aPec * uPec * (0.5 + 0.5 * sin(uPhase * 0.8)) * 0.05;`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        {
          float nw = clamp((uZ0 - position.z) / (uZ0 - uZ1), 0.0, 1.0);
          // tilt normals with the local slope of the wave so shading follows the bend
          float slope = (cos(uPhase - nw * 2.4) * -2.4 * nw * nw + sin(uPhase - nw * 2.4) * 2.0 * nw) * uAmp / (uZ1 - uZ0);
          objectNormal.z -= slope * objectNormal.x;
        }`,
      );
  };
  m.customProgramCacheKey = () => "fishSwim";
  return m;
}
