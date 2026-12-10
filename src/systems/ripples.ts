// Ripples that spread over the water surface: food landing, bubbles popping, a fish gulping at the top.
// Each splash is one soft wave packet drawn in a shader: a bright crest with a faint shadow just inside it, then a few
// fading wavelets trailing behind. The packet rides the same rolling surface as the water mesh (surfaceWave in
// scene/stage.ts), stops at the glass, and bounces back off it as a fainter mirrored ring.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, DoubleSide, Vector3 } from "three";
import { TANK } from "../config";

const _m = new Matrix4();
const _q = new Quaternion();
const _s = new Vector3();
const _p = new Vector3();

/** how strongly a ring that reaches the glass bounces back (0..1) */
const BOUNCE = 0.55;

const vertexShader = /* glsl */ `
  attribute vec4 aRip; // crest radius (world), band width (world), strength, quad half-size (world)
  uniform float uTime;
  varying vec2 vLocal;
  varying vec3 vWorld;
  varying vec4 vRip;
  void main() {
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    // ride the water surface: the same rolling wave the surface mesh uses (scene/stage.ts surfaceWave)
    wp.y += sin(wp.x * 1.6 + uTime * 1.4) * 0.035 + cos(wp.z * 2.1 + uTime * 1.1) * 0.03 + 0.008;
    vLocal = position.xz;
    vWorld = wp.xyz;
    vRip = aRip;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec2 uHalf; // inner half-width and half-depth of the tank: ripples stop at the glass
  varying vec2 vLocal;
  varying vec3 vWorld;
  varying vec4 vRip;
  void main() {
    if (abs(vWorld.x) > uHalf.x || abs(vWorld.z) > uHalf.y || vRip.z <= 0.0) discard;
    float d = length(vLocal) * vRip.w;
    float x = (vRip.x - d) / vRip.y; // 0 on the crest, positive inside it
    // ahead of the crest the water is still (sharp fall-off); behind it a few wavelets ring down
    float ahead = exp(-x * x * 4.0);
    float behind = cos(x * 3.1) * exp(-x * 0.3);
    float p = x < 0.0 ? ahead : behind;
    p *= smoothstep(0.0, vRip.y * 1.5, d); // no blob in the middle
    float a = p > 0.0 ? p * vRip.z : -p * vRip.z * 0.7;
    if (a < 0.004) discard;
    // crests catch the light; troughs are a faint shadow, so the ring reads as a real wave, not a drawn line
    vec3 col = p > 0.0 ? vec3(1.0) : vec3(0.0, 0.1, 0.18);
    gl_FragColor = vec4(col, min(a, 0.85));
  }
`;

export class RippleSystem {
  readonly max = 160;
  private cursor = 0;
  readonly mesh: InstancedMesh;
  private n = 0;
  private x = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private age = new Float32Array(this.max);
  private life = new Float32Array(this.max);
  private size = new Float32Array(this.max);
  private power = new Float32Array(this.max);
  private rip: InstancedBufferAttribute;
  private mat: ShaderMaterial;

  constructor() {
    // a little subdivided so the packet bends with the rolling surface
    const g = new PlaneGeometry(2, 2, 12, 12);
    g.rotateX(-Math.PI / 2);
    this.rip = new InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    this.rip.setUsage(DynamicDrawUsage);
    g.setAttribute("aRip", this.rip);
    this.mat = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uTime: { value: 0 }, uHalf: { value: [TANK.w / 2 - 0.01, TANK.d / 2 - 0.01] } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide, // seen from below too, in the fish cam
    });
    this.mesh = new InstancedMesh(g, this.mat, this.max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }

  /** the tank size changed: rings stop at the new glass; any rings still spreading are dropped */
  resize() {
    this.mat.uniforms.uHalf.value = [TANK.w / 2 - 0.01, TANK.d / 2 - 0.01];
    this.n = 0;
    this.mesh.count = 0;
  }

  /** a splash at (x, z) on the surface. `size` is how far the ring spreads, `power` its brightness (0..1) */
  emit(x: number, z: number, size = 0.5, power = 0.5) {
    this.ring(x, z, size, power);
    // near the glass the ring bounces back: a mirrored copy behind the glass, clipped, shows only the reflected part
    const hw = TANK.w / 2, hd = TANK.d / 2;
    const p = power * BOUNCE;
    if (hw - x < size) this.ring(2 * hw - x, z, size, p);
    if (x + hw < size) this.ring(-2 * hw - x, z, size, p);
    if (hd - z < size) this.ring(x, 2 * hd - z, size, p);
    if (z + hd < size) this.ring(x, -2 * hd - z, size, p);
  }

  private ring(x: number, z: number, size: number, power: number) {
    const i = this.n < this.max ? this.n++ : this.cursor++ % this.max; // when full, recycle slots in turn
    this.x[i] = x;
    this.z[i] = z;
    this.age[i] = 0;
    this.life[i] = 1.3 + size * 1.6;
    this.size[i] = size;
    this.power[i] = Math.min(1.2, power * 2.2);
  }

  /** `t` is the play time, so the rings ride the same waves as the surface mesh */
  update(dt: number, t: number) {
    this.mat.uniforms.uTime.value = t;
    for (let i = this.n - 1; i >= 0; i--) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        const j = --this.n;
        if (i !== j) {
          this.x[i] = this.x[j]; this.z[i] = this.z[j]; this.age[i] = this.age[j];
          this.life[i] = this.life[j]; this.size[i] = this.size[j]; this.power[i] = this.power[j];
        }
      }
    }
    const a = this.rip.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      const k = this.age[i] / this.life[i];
      const size = this.size[i];
      const r = size * (1 - Math.pow(1 - k, 2.2)); // fast at first, then slows
      const w = 0.022 + size * 0.03 + r * 0.05; // the packet broadens a little as it spreads
      const strength = this.power[i] * Math.pow(1 - k, 1.6) * Math.min(1, k * 12);
      const half = size + w * 2; // quad big enough for the crest at full size
      _p.set(this.x[i], TANK.h, this.z[i]);
      _s.set(half, 1, half);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q.identity(), _s));
      a[i * 4] = r;
      a[i * 4 + 1] = w;
      a[i * 4 + 2] = strength;
      a[i * 4 + 3] = half;
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.rip.needsUpdate = true;
  }
}
