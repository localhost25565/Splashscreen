// Soft rings that spread over the water surface: food landing, bubbles popping, a fish gulping at the top.
import { AdditiveBlending, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, RingGeometry, Vector3 } from "three";
import { TANK } from "../config";

const _m = new Matrix4();
const _q = new Quaternion();
const _s = new Vector3();
const _p = new Vector3();
const _c = new Color();

export class RippleSystem {
  readonly max = 40;
  readonly mesh: InstancedMesh;
  private n = 0;
  private x = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private age = new Float32Array(this.max);
  private life = new Float32Array(this.max);
  private size = new Float32Array(this.max);
  private power = new Float32Array(this.max);

  constructor() {
    const g = new RingGeometry(0.86, 1, 40);
    g.rotateX(-Math.PI / 2);
    // additive and colour-faded, so a ring melts into the water instead of popping out
    const mat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide });
    this.mesh = new InstancedMesh(g, mat, this.max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.setColorAt(0, _c.setScalar(0)); // allocate the colour buffer
  }

  /** a ring at (x, z) on the surface; `size` is its final radius, `power` its brightness (0..1) */
  emit(x: number, z: number, size = 0.5, power = 0.5) {
    const i = this.n < this.max ? this.n++ : 0; // when full, reuse the oldest slot
    this.x[i] = x;
    this.z[i] = z;
    this.age[i] = 0;
    this.life[i] = 1.1 + size * 1.2;
    this.size[i] = size;
    this.power[i] = power;
  }

  update(dt: number) {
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
    for (let i = 0; i < this.n; i++) {
      const k = this.age[i] / this.life[i];
      const r = this.size[i] * (1 - Math.pow(1 - k, 2.2)); // fast at first, then slows
      _p.set(this.x[i], TANK.h + 0.012, this.z[i]);
      _s.set(Math.max(r, 0.001), 1, Math.max(r, 0.001));
      this.mesh.setMatrixAt(i, _m.compose(_p, _q.identity(), _s));
      this.mesh.setColorAt(i, _c.setScalar(this.power[i] * Math.pow(1 - k, 1.6) * Math.min(1, k * 14)));
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
