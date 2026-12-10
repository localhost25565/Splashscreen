// Instanced, allocation-free particle pools: food (flakes + pellets) and bubbles.
import { BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from "three";
import { TANK, type FoodType } from "../config";
import { SHARED } from "../models/particles";
import { floorHeight } from "../scene/stage";

const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _s = new Vector3();
const _p = new Vector3();
const _c = new Color();

// ---------------------------------------------------------------- food
interface FoodPool {
  mesh: InstancedMesh;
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

function foodPool(geo: BufferGeometry, color: number, max: number, scale: number): FoodPool {
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: DoubleSide });
  const mesh = new InstancedMesh(geo, mat, max);
  mesh.setColorAt(0, _c.setHex(color)); // allocate the per-piece colour buffer
  mesh.userData.color = color;
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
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
  readonly group = new Group();
  /** called when food rots on the floor -> becomes waste */
  onRot: (x: number, z: number) => void = () => {};

  constructor() {
    this.group.add(this.flakes.mesh, this.pellets.mesh);
  }

  get count() {
    return this.flakes.n + this.pellets.n;
  }

  /** empty the tank of food (switching tanks) */
  clear() {
    for (const p of [this.flakes, this.pellets]) {
      p.n = 0;
      p.mesh.count = 0;
    }
  }

  drop(type: FoodType, x: number, z: number) {
    const pool = type === "flake" ? this.flakes : this.pellets;
    const pieces = type === "flake" ? 4 : 1;
    for (let k = 0; k < pieces && pool.n < pool.max; k++) {
      const i = pool.n++;
      pool.x[i] = MathUtils.clamp(x + (Math.random() - 0.5) * 0.5, -TANK.w / 2 + 0.2, TANK.w / 2 - 0.2);
      pool.z[i] = MathUtils.clamp(z + (Math.random() - 0.5) * 0.6, -TANK.d / 2 + 0.2, TANK.d / 2 - 0.2);
      pool.y[i] = TANK.h + 0.02;
      pool.vx[i] = (Math.random() - 0.5) * 0.15;
      pool.vz[i] = (Math.random() - 0.5) * 0.15;
      pool.age[i] = 0;
      pool.float[i] = type === "flake" ? 1.5 + Math.random() * 2.5 : 0;
      pool.spin[i] = Math.random() * 6;
      pool.settled[i] = 0;
    }
  }

  /** every piece of food, flattened 7 numbers each: type (0 flake, 1 pellet), x, y, z, settled, age, float time left */
  toSave(): number[] {
    const out: number[] = [];
    [this.flakes, this.pellets].forEach((pool, type) => {
      for (let i = 0; i < pool.n; i++) {
        out.push(type, +pool.x[i].toFixed(2), +pool.y[i].toFixed(2), +pool.z[i].toFixed(2), pool.settled[i], +pool.age[i].toFixed(1), +pool.float[i].toFixed(1));
      }
    });
    return out;
  }

  /** put saved food back. `away` seconds passed while the game was closed: by then it has all sunk, and may have rotted */
  load(data: number[], away = 0) {
    for (let k = 0; k + 6 < data.length; k += 7) {
      const pool = data[k] === 1 ? this.pellets : this.flakes;
      if (pool.n >= pool.max) continue;
      const i = pool.n++;
      // a saved game can hold anything: keep every piece inside the water
      pool.x[i] = MathUtils.clamp(data[k + 1], -TANK.w / 2 + 0.2, TANK.w / 2 - 0.2);
      pool.z[i] = MathUtils.clamp(data[k + 3], -TANK.d / 2 + 0.2, TANK.d / 2 - 0.2);
      pool.vx[i] = pool.vz[i] = 0;
      pool.spin[i] = Math.random() * 6;
      const settled = data[k + 4] === 1 || away > 0;
      pool.settled[i] = settled ? 1 : 0;
      pool.y[i] = settled ? floorHeight(pool.x[i], pool.z[i]) + 0.03 : MathUtils.clamp(data[k + 2], 0, TANK.h + 0.02);
      // food that had to sink while you were away starts rotting from when it landed (about now - away)
      pool.age[i] = data[k + 4] === 1 ? data[k + 5] + away : away;
      pool.float[i] = settled ? 0 : data[k + 6];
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
      // every piece is a little different: its own size and shade, picked from its random seed
      const r1 = (pool.spin[i] * 7.13) % 1, r2 = (pool.spin[i] * 13.37) % 1;
      _s.setScalar(s * (flake ? 0.6 + 0.9 * r1 : 0.8 + 0.45 * r1));
      _p.set(pool.x[i], pool.y[i], pool.z[i]);
      pool.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      _c.setHex(pool.mesh.userData.color as number);
      _c.offsetHSL(flake ? (r2 - 0.5) * 0.07 : (r2 - 0.5) * 0.02, 0, (r2 - 0.5) * (flake ? 0.22 : 0.16));
      pool.mesh.setColorAt(i, _c);
    }
    if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
    pool.mesh.count = pool.n;
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  /** nearest food to p (any type). Returns true and writes position. */
  nearest(p: Vector3, out: Vector3, maxDist = 99, settledOnly = false, diet?: FoodType): boolean {
    let best = maxDist * maxDist;
    let found = false;
    for (const pool of diet === "pellet" ? [this.pellets] : diet === "flake" ? [this.flakes] : [this.flakes, this.pellets]) {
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
  eatAt(p: Vector3, r: number, reachDown = 0, diet?: FoodType): FoodType | null {
    const r2 = r * r;
    for (const [pool, type] of [[this.pellets, "pellet"], [this.flakes, "flake"]] as const) {
      if (diet && diet !== type) continue;
      for (let i = 0; i < pool.n; i++) {
        let dy = pool.y[i] - p.y;
        // food on the sand: a fish hovering just above can dip down and pick it up
        if (pool.settled[i] && dy < 0) dy = Math.min(0, dy + reachDown);
        const dx = pool.x[i] - p.x, dz = pool.z[i] - p.z;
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
  readonly mesh: InstancedMesh;
  n = 0;
  /** a bubble just reached the surface at (x, z) with radius r */
  onSurface: (x: number, z: number, r: number) => void = () => {};
  private x = new Float32Array(this.max);
  private y = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private vy = new Float32Array(this.max);
  private r = new Float32Array(this.max);
  private ph = new Float32Array(this.max);
  private vmax = new Float32Array(this.max); // terminal rise speed: bigger bubbles rise faster

  constructor() {
    // a soap-bubble look: clear in the middle, bright rim (fresnel), little window-light glint
    const mat = new MeshStandardMaterial({ color: 0xe9fbff, transparent: true, depthWrite: false });
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        {
          vec3 bn = normalize(vNormal);
          vec3 bv = normalize(vViewPosition);
          float rim = pow(1.0 - abs(dot(bn, bv)), 2.2);
          float glint = pow(max(dot(bn, normalize(vec3(-0.45, 0.65, 0.6))), 0.0), 36.0);
          float glint2 = pow(max(dot(bn, normalize(vec3(0.5, -0.55, 0.5))), 0.0), 18.0) * 0.35;
          vec3 tint = mix(vec3(0.62, 0.86, 0.95), vec3(1.0), rim);
          gl_FragColor = vec4(tint + glint + glint2, clamp(0.07 + rim * 0.65 + glint + glint2, 0.0, 0.95));
        }`,
      );
    };
    this.mesh = new InstancedMesh(SHARED.bubble, mat, this.max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }

  clear() {
    this.n = 0;
    this.mesh.count = 0;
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
    this.vmax[i] = 0.35 + this.r[i] * 9;
  }

  update(dt: number, t: number) {
    for (let i = this.n - 1; i >= 0; i--) {
      this.y[i] += this.vy[i] * dt;
      // ease toward terminal speed (initial burst speeds bleed off smoothly instead of streaking up)
      this.vy[i] += (this.vmax[i] - this.vy[i]) * Math.min(1, dt * 1.6);
      this.x[i] += Math.sin(t * 5 + this.ph[i]) * 0.1 * dt;
      this.z[i] += Math.cos(t * 4.3 + this.ph[i] * 1.3) * 0.06 * dt;
      if (this.y[i] > TANK.h) {
        this.onSurface(this.x[i], this.z[i], this.r[i]);
        const j = --this.n;
        this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.z[i] = this.z[j];
        this.vy[i] = this.vy[j]; this.r[i] = this.r[j]; this.ph[i] = this.ph[j]; this.vmax[i] = this.vmax[j];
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

// ---------------------------------------------------------------- silt (sand & debris kicked up by moving things)
export class SiltSystem {
  readonly max = 320;
  readonly mesh: InstancedMesh;
  n = 0;
  private x = new Float32Array(this.max);
  private y = new Float32Array(this.max);
  private z = new Float32Array(this.max);
  private vx = new Float32Array(this.max);
  private vy = new Float32Array(this.max);
  private vz = new Float32Array(this.max);
  private r = new Float32Array(this.max);
  private age = new Float32Array(this.max);
  private life = new Float32Array(this.max);
  private alpha = new Float32Array(this.max);
  private alphaAttr = new InstancedBufferAttribute(this.alpha, 1);
  // soft camera-facing puffs: a radial falloff, no hard edge (so it reads as a cloud of sand, not a bubble)
  private mat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uColor: { value: new Color(0xe8d3a2) } },
    vertexShader: `
      attribute float aAlpha;
      varying vec2 vUv;
      varying float vA;
      void main() {
        vUv = uv;
        vA = aAlpha;
        vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        c.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vA;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float a = 1.0 - smoothstep(0.0, 1.0, d);
        a *= a;
        gl_FragColor = vec4(uColor, a * vA);
      }`,
  });

  constructor() {
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), this.mat, this.max);
    this.mesh.geometry.setAttribute("aAlpha", this.alphaAttr);
    this.alphaAttr.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  }

  /** tint the cloud (the substrate colour) */
  clear() {
    this.n = 0;
    this.mesh.count = 0;
  }

  setColor(hex: number) {
    (this.mat.uniforms.uColor.value as Color).setHex(hex).lerp(_c.setHex(0xffffff), 0.1);
  }

  /** a soft puff at (x, y, z): drifts outward, then settles back down */
  /** `spread` = footprint radius to puff out of, `power` scales the outward/upward kick (bigger things throw more sand) */
  emit(x: number, y: number, z: number, count = 2, size = 0.3, spread = 0.1, power = 1) {
    for (let k = 0; k < count && this.n < this.max; k++) {
      const i = this.n++;
      const a = Math.random() * Math.PI * 2, sp = (0.1 + Math.random() * 0.25) * power;
      this.x[i] = x + (Math.random() - 0.5) * 2 * spread;
      this.y[i] = y + 0.05 + Math.random() * 0.2 * power;
      this.z[i] = z + (Math.random() - 0.5) * 2 * spread * 0.6;
      this.vx[i] = Math.cos(a) * sp;
      this.vz[i] = Math.sin(a) * sp * 0.6;
      this.vy[i] = (0.1 + Math.random() * 0.25) * power;
      this.r[i] = size * (0.6 + Math.random() * 0.9);
      this.age[i] = 0;
      this.life[i] = 1.4 + Math.random() * 0.9;
    }
  }

  update(dt: number) {
    const drag = Math.max(0, 1 - dt * 2.2);
    for (let i = this.n - 1; i >= 0; i--) {
      this.age[i] += dt;
      this.vx[i] *= drag;
      this.vz[i] *= drag;
      this.vy[i] += (-0.12 - this.vy[i]) * Math.min(1, dt * 1.8); // rises a touch, then sinks slowly
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      const floor = floorHeight(this.x[i], this.z[i]);
      if (this.y[i] < floor) this.y[i] = floor;
      if (this.age[i] >= this.life[i]) {
        const j = --this.n;
        this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.z[i] = this.z[j];
        this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j];
        this.r[i] = this.r[j]; this.age[i] = this.age[j]; this.life[i] = this.life[j];
      }
    }
    for (let i = 0; i < this.n; i++) {
      const u = this.age[i] / this.life[i];
      // grows into a cloud, then thins away
      _p.set(this.x[i], this.y[i], this.z[i]);
      _s.setScalar(this.r[i] * 2 * (0.7 + u * 1.1));
      _q.identity();
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      this.alpha[i] = 0.85 * Math.min(1, u * 10) * (1 - u) * (1 - u);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }
}

export { _c };
