// Shared materials + small shader patches (sway for plants, caustics for the floor).
import * as THREE from "three";

export const timeUniform = { value: 0 };

/** Flat-shaded vertex-colored material used by rocks, decor, gear. */
export const decorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8 });

/** Plants sway in the vertex shader based on height (attribute-free: uses local y). */
export const plantMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: false,
  roughness: 0.7,
  side: THREE.DoubleSide,
});
plantMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniform;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uTime;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      float h = max(position.y, 0.0);
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = modelMatrix[3].xyz;
      #endif
      float ph = ip.x * 1.7 + ip.z * 2.3;
      float k = h * h * 0.06;
      transformed.x += sin(uTime * 1.3 + ph + h * 0.9) * k;
      transformed.z += cos(uTime * 1.1 + ph * 1.3 + h * 0.7) * k * 0.6;`,
    );
};
plantMat.customProgramCacheKey = () => "plantSway";

/** Gravel floor with animated caustic light ripples. */
export const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.95 });
export const causticStrength = { value: 0.2 };
floorMat.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = timeUniform;
  shader.uniforms.uCaustic = causticStrength;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
    .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nuniform float uTime;\nuniform float uCaustic;")
    .replace(
      "#include <dithering_fragment>",
      `float c1 = sin(vWPos.x * 3.1 + uTime * 0.9 + sin(vWPos.z * 2.3 + uTime * 0.6));
       float c2 = sin(vWPos.z * 3.7 - uTime * 0.7 + sin(vWPos.x * 2.1 - uTime * 0.5));
       float c = pow(clamp(1.0 - abs(c1 + c2) * 0.5, 0.0, 1.0), 6.0);
       gl_FragColor.rgb += c * uCaustic * vec3(0.75, 0.95, 1.0);
       #include <dithering_fragment>`,
    );
};
floorMat.customProgramCacheKey = () => "floorCaustic";
