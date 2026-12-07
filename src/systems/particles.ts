// Instanced, allocation-free particle pools: food (flakes + pellets) and bubbles.
import * as THREE from "three";
import { TANK, type FoodType } from "../config";
import { SHARED } from "../models/particles";
import { floorHeight } from "../scene/stage";

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

// ---------------------------------------------------------------- food
interface FoodPool {
  mesh: THREE.InstancedMesh;
  max: number;
  n: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  vx: Float32Array;
  vz: Float32Array;
  age: Float32Array;
  float: Float32Array; // seconds left floating on the surface
  spin: Float32Array;
  settled: Uint8Array;
}

function foodPool(geo: THREE.BufferGeometry, color: number, max: number, scale: number): FoodPool {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.scale = scale;
  return {
    mesh, max, n: 0,
    x: new Float32Array(max), y: new Float32Array(max), z: new Float32Array(max),
    vx: new Float32Array(max), vz: new Float32Array(max),
    age: new Float32Array(max), float: new Float32Array(max), spin: new Float32Array(max),
    settled: new Uint8Array(max),
  };
}

export class FoodSystem {
  readonly flakes = foodPool(SHARED.flake, 0xe8873a, 90, 0.07);
  readonly pellets = foodPool(SHARED.pellet, 0x9b4d2c, 40, 0.06);
  readonly group = new THREE.Group();
  /** called when food rots on the floor -> becomes waste */
  onRot: (x: number, z: number) => void = () => {};

  constructor() {
    this.group.add(this.flakes.mesh, this.pellets.mesh);
  }

  get count() {
    return this.flakes.n + this.pellets.n;
  }

  drop(type: FoodType, x: number, z: number) {
    const pool = type === "flake" ? this.flakes : this.pellets;
    const pieces = type === "flake" ? 4 : 1;
    for (let k = 0; k < pieces && pool.n < pool.max; k++) {
      const i = pool.n++;
      pool.x[i] = THREE.MathUtils.clamp(x + (Math.random() - 0.5) * 0.5, -TANK.w / 2 + 0.2, TANK.w / 2 - 0.2);
      pool.z[i] = THREE.MathUtils.clamp(z + (Math.random() - 0.5) * 0.6, -TANK.d / 2 + 0.2, TANK.d / 2 - 0.2);
      pool.y[i] = TANK.h + 0.02;
      pool.vx[i] = (Math.random() - 0.5) * 0.15;
      pool.vz[i] = (Math.random() - 0.5) * 0.15;
      pool.age[i] = 0;
      pool.float[i] = type === "flake" ? 1.5 + Math.random() * 2.5 : 0;
      pool.spin[i] = Math.random() * 6;
      pool.settled[i] = 0;
    }
  }

  private remove(pool: FoodPool, i: number) {
    const j = --pool.n;
    if (i !== j) {
      pool.x[i] = pool.x[j]; pool.y[i] = pool.y[j]; pool.z[i] = pool.z[j];
      pool.vx[i] = pool.vx[j]; pool.vz[i] = pool.vz[j];
      pool.age[i] = pool.age[j]; pool.float[i] = pool.float[j];
      pool.spin[i] = pool.spin[j]; pool.settled[i] = pool.settled[j];
    }
  }

  update(dt: number, t: number) {
    this.step(this.flakes, dt, t, 0.16, true);
    this.step(this.pellets, dt, t, 0.55, false);
  }

  private step(pool: FoodPool, dt: number, t: number, sink: number, flake: boolean) {
    const s = pool.mesh.userData.scale as number;
    for (let i = pool.n - 1; i >= 0; i--) {
      pool.age[i] += dt;
      if (pool.settled[i]) {
        if (pool.age[i] > 30) {
          this.onRot(pool.x[i], pool.z[i]);
          this.remove(pool, i);
        }
        continue;
      }
      if (pool.float[i] > 0) {
        pool.float[i] -= dt;
        pool.y[i] = TANK.h + Math.sin(t * 2 + i) * 0.02;
        pool.x[i] += pool.vx[i] * dt;
        pool.z[i] += pool.vz[i] * dt;
      } else {
        pool.y[i] -= sink * dt;
        if (flake) {
          pool.x[i] += Math.sin(t * 2.3 + i * 1.7) * 0.15 * dt;
          pool.z[i] += Math.cos(t * 1.9 + i) * 0.1 * dt;
        }
        const fy = floorHeight(pool.x[i], pool.z[i]) + 0.03;
        if (pool.y[i] <= fy) {
          pool.y[i] = fy;
          pool.settled[i] = 1;
          pool.age[i] = 0;
        }
      }
    }
    for (let i = 0; i < pool.n; i++) {
      const spin = pool.settled[i] ? 0 : t * 1.5 + pool.spin[i];
      _e.set(flake ? -Math.PI / 2 + Math.sin(spin) * 0.6 : spin, spin * 0.7, 0);
      _q.setFromEuler(_e);
      _s.setScalar(s);
      _p.set(pool.x[i], pool.y[i], pool.z[i]);
      pool.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    pool.mesh.count = pool.n;
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  /** nearest food to p (any type). Returns true and writes position. */
  nearest(p: THREE.Vector3, out: THREE.Vector3, maxDist = 99, settledOnly = false): boolean {
    let best = maxDist * maxDist;
    let found = false;
    for (const pool of [this.flakes, this.pellets]) {
      for (let i = 0; i < pool.n; i++) {
        if (settledOnly && !pool.settled[i]) continue;
        const dx = pool.x[i] - p.x, dy = pool.y[i] - p.y, dz = pool.z[i] - p.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < best) {
          best = d2;
          out.set(pool.x[i], pool.y[i], pool.z[i]);
          found = true;
        }
      }
    }
    return found;
  }

  /** Try to eat any food within r of p. Returns the type eaten or null. */
  eatAt(p: THREE.Vector3, r: number): FoodType | null {
    const r2 = r * r;
    for (const [pool, type] of [[this.pellets, "pellet"], [this.flakes, "flake"]] as const) {
      for (let i = 0; i < pool.n; i++) {
        const dx = pool.x[i] - p.x, dy = pool.y[i] - p.y, dz = pool.z[i] - p.z;
        if (dx * dx + dy * dy + dz * dz < r2) {
          this.remove(pool, i);
          return type;
        }
      }
    }
    return null;
  }

  /** count of food lying on the floor (dirties the water) */
  settledCount() {
    let n = 0;
    for (const pool of [this.flakes, this.pellets]) for (let i = 0; i < pool.n; i++) n += pool.settled[i];
    return n;
  }
}

// ---------------------------------------------------------------- bubbles
export class BubbleSystem {
  readonly max = 220;
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  private x = new Float32Array(this.max);
  private y = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private vy = new Float32Array(this.max);
  private r = new Float32Array(this.max);
  private ph = new Float32Array(this.max);

  constructor() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe9fbff,
      roughness: 0.1,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      emissive: 0x335566,
    });
    this.mesh = new THREE.InstancedMesh(SHARED.bubble, mat, this.max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  emit(x: number, y: number, z: number, size = 0.05, spread = 0.05, speed = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.x[i] = x + (Math.random() - 0.5) * spread;
    this.y[i] = y;
    this.z[i] = z + (Math.random() - 0.5) * spread;
    this.r[i] = size * (0.6 + Math.random() * 0.8);
    this.vy[i] = (0.6 + Math.random() * 0.5) * speed;
    this.ph[i] = Math.random() * 6.28;
  }

  update(dt: number, t: number) {
    for (let i = this.n - 1; i >= 0; i--) {
      this.y[i] += this.vy[i] * dt;
      this.vy[i] = Math.min(this.vy[i] + dt * 0.6, 2.2);
      this.x[i] += Math.sin(t * 6 + this.ph[i]) * 0.12 * dt;
      if (this.y[i] > TANK.h) {
        const j = --this.n;
        this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.z[i] = this.z[j];
        this.vy[i] = this.vy[j]; this.r[i] = this.r[j]; this.ph[i] = this.ph[j];
      }
    }
    for (let i = 0; i < this.n; i++) {
      _p.set(this.x[i], this.y[i], this.z[i]);
      _s.setScalar(this.r[i]);
      _q.identity();
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export { _c };
