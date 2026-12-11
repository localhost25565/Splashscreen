// Algae spots on the glass + fish waste on the gravel. Both are scrubbable from the 2D view.
// Two kinds of algae: green glass algae (too much light; anywhere on the glass; fish and snails graze it) and
// brown diatoms (overfeeding; a dusty film low on the glass that spreads fast; only snails and shrimp eat it).
import { Camera, Color, DoubleSide, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { TANK } from "../config";
import { SHARED } from "../models/particles";
import { floorHeight } from "../scene/stage";

const _m = new Matrix4();
const _q = new Quaternion();
const _s = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _c = new Color();
const _r = new Quaternion();
const _z = new Vector3(0, 0, 1);

const WALL_Q = [
  new Quaternion(), // front (faces +z/-z, circle is in XY plane)
  new Quaternion(),
  new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), // left
  new Quaternion().setFromEuler(new Euler(0, Math.PI / 2, 0)), // right
];

const ALGAE_COLORS = [0x4f8f2f, 0x6aa83a, 0x3f7a35, 0x7fb04a, 0x5b8a3a];
const DIATOM_COLORS = [0x8a6a35, 0x7a5a2c, 0x9a7b3e, 0x6e5230, 0x93733a];

export class CleaningSystem {
  readonly maxAlgae = 110;
  readonly algaeMesh: InstancedMesh;
  algae = 0;
  private ax = new Float32Array(this.maxAlgae);
  private ay = new Float32Array(this.maxAlgae);
  private az = new Float32Array(this.maxAlgae);
  private aw = new Uint8Array(this.maxAlgae);
  private as = new Float32Array(this.maxAlgae); // target size
  private ag = new Float32Array(this.maxAlgae); // growth 0..1
  private ar = new Float32Array(this.maxAlgae); // patch rotation on the glass
  private aa = new Float32Array(this.maxAlgae); // patch stretch (width / height)
  private at = new Uint8Array(this.maxAlgae); // 0 green glass algae, 1 brown diatoms
  /** brown diatoms among the spots */
  get diatoms() {
    let n = 0;
    for (let i = 0; i < this.algae; i++) n += this.at[i];
    return n;
  }

  readonly maxWaste = 70;
  readonly wasteMesh: InstancedMesh;
  waste = 0;
  private wx = new Float32Array(this.maxWaste);
  private wy = new Float32Array(this.maxWaste);
  private wz = new Float32Array(this.maxWaste);
  private wvy = new Float32Array(this.maxWaste);
  private wset = new Uint8Array(this.maxWaste);
  private wk = new Float32Array(this.maxWaste); // size factor: big fish leave big poop (1 = average)
  private dirty = true;
  private spawnCooldown = 0;

  constructor() {
    // Unlit, so a flat colour would read as a sticker next to the lit room and the murk films over it. The patch is shaded
    // in its shader instead: thicker and deeper toward the middle, a mottled surface, a darker rim where it thins to a soft
    // edge, and a wet glint on its upper left.
    const mat = new MeshBasicMaterial({ transparent: true, opacity: 0.86, depthWrite: false, side: DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = "varying vec2 vAUv;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAUv = uv;");
      sh.fragmentShader = "varying vec2 vAUv;\n" + sh.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec2 q = (vAUv - 0.5) * 2.0;
  float r = length(q);
  float seed = dot(diffuseColor.rgb, vec3(37.0, 11.0, 23.0));
  float n = sin(q.x * 9.0 + seed) * sin(q.y * 8.0 - seed * 1.7) * 0.5 + 0.5;
  float n2 = sin(q.x * 21.0 - seed * 2.3 + q.y * 5.0) * sin(q.y * 19.0 + seed) * 0.5 + 0.5;
  float core = 1.0 - smoothstep(0.0, 0.95, r);
  float rim = smoothstep(0.55, 0.92, r) * (1.0 - smoothstep(0.92, 1.0, r));
  diffuseColor.rgb *= 0.62 + 0.5 * core + 0.22 * (n - 0.5) + 0.14 * (n2 - 0.5) - 0.2 * rim;
  diffuseColor.rgb += smoothstep(0.5, 0.1, length(q - vec2(-0.3, 0.32))) * 0.13;
  diffuseColor.a *= (0.78 + 0.22 * core) * smoothstep(1.0, 0.8, r);
}`,
      );
    };
    mat.customProgramCacheKey = () => "algae-patch";
    this.algaeMesh = new InstancedMesh(SHARED.algae, mat, this.maxAlgae);
    this.algaeMesh.count = 0;
    this.algaeMesh.frustumCulled = false;
    this.algaeMesh.renderOrder = 4;
    this.wasteMesh = new InstancedMesh(SHARED.waste, new MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }), this.maxWaste);
    this.wasteMesh.count = 0;
    this.wasteMesh.frustumCulled = false;
    // init instance colors
    for (let i = 0; i < this.maxAlgae; i++) this.algaeMesh.setColorAt(i, _c.setHex(ALGAE_COLORS[i % ALGAE_COLORS.length]));
  }

  /** cleanliness above this shows no algae at all */
  readonly algaeStart = 90;
  /** cleanliness one algae spot stands for (scrubbing it gives this back) */
  get cleanPerAlgae() {
    return this.algaeStart / (this.maxAlgae * 0.9);
  }
  /** Algae spots the current cleanliness implies (≥90 → none, 0 → 90% of the pool). */
  targetAlgae(cleanliness: number) {
    return Math.round((Math.max(0, this.algaeStart - cleanliness) / this.algaeStart) * this.maxAlgae * 0.9);
  }

  private spawnAlgae(grown = false, brownShare = 0) {
    if (this.algae >= this.maxAlgae) return;
    const i = this.algae++;
    const brown = Math.random() < brownShare ? 1 : 0;
    this.at[i] = brown;
    // walls: 0 front, 1 back, 2 left, 3 right. Front is weighted (most visible).
    const r = Math.random();
    const w = r < 0.5 ? 0 : r < 0.75 ? 1 : r < 0.875 ? 2 : 3;
    // diatoms film the lower glass (where the food settles); green algae spreads anywhere the light reaches
    const y = TANK.sand + 0.25 + (brown ? Math.pow(Math.random(), 1.6) * 0.5 : Math.pow(Math.random(), 0.7)) * (TANK.h - TANK.sand - 0.4);
    const hw = TANK.w / 2, hd = TANK.d / 2;
    const e = 0.02;
    if (w < 2) {
      this.ax[i] = (Math.random() - 0.5) * (TANK.w - 0.4);
      this.az[i] = w === 0 ? hd - e : -hd + e;
    } else {
      this.ax[i] = w === 2 ? -hw + e : hw - e;
      this.az[i] = (Math.random() - 0.5) * (TANK.d - 0.4);
    }
    this.ay[i] = TANK.h - y + TANK.sand; // more algae near the bottom & sides
    this.aw[i] = w;
    this.as[i] = brown ? 0.09 + Math.random() * 0.14 : 0.07 + Math.random() * 0.16;
    this.ag[i] = grown ? 1 : 0;
    this.ar[i] = Math.random() * Math.PI * 2;
    this.aa[i] = brown ? 0.9 + Math.random() * 0.9 : 0.55 + Math.random() * 0.9; // diatoms smear out wide
    this.dirty = true;
  }

  private removeAlgae(i: number) {
    const j = --this.algae;
    this.ax[i] = this.ax[j]; this.ay[i] = this.ay[j]; this.az[i] = this.az[j];
    this.aw[i] = this.aw[j]; this.as[i] = this.as[j]; this.ag[i] = this.ag[j];
    this.ar[i] = this.ar[j]; this.aa[i] = this.aa[j]; this.at[i] = this.at[j];
    this.dirty = true;
  }

  /** Nearest grown algae spot within `range` of p; writes its position to `out`. */
  nearestAlgae(p: Vector3, out: Vector3, range: number): boolean {
    let best = -1, bd = range * range;
    for (let i = 0; i < this.algae; i++) {
      if (this.ag[i] < 0.5 || this.at[i]) continue; // fish leave the brown film to snails and shrimp
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 + (this.az[i] - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) return false;
    out.set(this.ax[best], this.ay[best], this.az[best]);
    return true;
  }

  /** A fish nibbles the closest algae spot within `r` of p. Returns where it was, or false. */
  nibbleAlgae(p: Vector3, r: number, out: Vector3): boolean {
    let best = -1, bd = r * r;
    for (let i = 0; i < this.algae; i++) {
      if (this.at[i]) continue;
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 + (this.az[i] - p.z) ** 2;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) return false;
    out.set(this.ax[best], this.ay[best], this.az[best]);
    this.removeAlgae(best);
    return true;
  }

  /** Flattened algae for the save file: x, y, z, wall (+4 for diatoms), size, growth, rotation, stretch per spot. */
  toSave(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.algae; i++) {
      out.push(+this.ax[i].toFixed(2), +this.ay[i].toFixed(2), +this.az[i].toFixed(2), this.aw[i] + this.at[i] * 4, +this.as[i].toFixed(3), +this.ag[i].toFixed(2), +this.ar[i].toFixed(2), +this.aa[i].toFixed(2));
    }
    return out;
  }

  /** empty the tank of algae and waste (switching tanks; the new tank's are loaded after) */
  clear() {
    this.algae = 0;
    this.waste = 0;
    this.algaeMesh.count = 0;
    this.wasteMesh.count = 0;
    this.dirty = true;
  }

  /**
   * Keep spot i on its own pane of the tank as it is now: saved spots come back at the positions they had, which were
   * on the glass of whatever size the tank was then. After an upgrade (or from an older save) they would hang in the
   * water, so each one is pressed back onto its pane and kept inside it and below the water line.
   */
  private onGlass(i: number) {
    const hw = TANK.w / 2, hd = TANK.d / 2, e = 0.02, w = this.aw[i];
    const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
    if (w < 2) {
      this.ax[i] = clamp(this.ax[i], hw - 0.2);
      this.az[i] = w === 0 ? hd - e : -hd + e;
    } else {
      this.ax[i] = w === 2 ? -hw + e : hw - e;
      this.az[i] = clamp(this.az[i], hd - 0.2);
    }
    this.ay[i] = Math.max(TANK.sand + 0.15, Math.min(TANK.h - 0.2, this.ay[i]));
  }

  /** Put saved algae back exactly as it was (same spots, sizes and growth). */
  load(a: number[]) {
    for (let k = 0; k + 7 < a.length && this.algae < this.maxAlgae; k += 8) {
      const i = this.algae++;
      this.ax[i] = a[k]; this.ay[i] = a[k + 1]; this.az[i] = a[k + 2];
      const w = Math.max(0, Math.min(7, a[k + 3] | 0));
      this.aw[i] = w & 3;
      this.at[i] = w >> 2;
      this.as[i] = a[k + 4]; this.ag[i] = a[k + 5]; this.ar[i] = a[k + 6]; this.aa[i] = a[k + 7];
      this.onGlass(i);
    }
    this.dirty = true;
  }

  /** Instantly set algae to match cleanliness (on load). */
  syncAlgae(cleanliness: number, brownShare = 0) {
    const t = this.targetAlgae(cleanliness);
    while (this.algae < t) this.spawnAlgae(true, brownShare);
  }

  addWaste(x: number, y: number, z: number, k = 1) {
    if (this.waste >= this.maxWaste) return;
    const i = this.waste++;
    this.wx[i] = x; this.wy[i] = y; this.wz[i] = z;
    this.wvy[i] = 0;
    this.wset[i] = 0;
    this.wk[i] = k;
    this.dirty = true;
  }

  private removeWaste(i: number) {
    const j = --this.waste;
    this.wx[i] = this.wx[j]; this.wy[i] = this.wy[j]; this.wz[i] = this.wz[j];
    this.wvy[i] = this.wvy[j]; this.wset[i] = this.wset[j]; this.wk[i] = this.wk[j];
    this.dirty = true;
  }

  wastePositions(): number[] {
    const out: number[] = [];
    for (let i = 0; i < this.waste; i++) out.push(+this.wx[i].toFixed(2), +this.wz[i].toFixed(2));
    return out;
  }

  wasteSizes(): number[] {
    return Array.from(this.wk.subarray(0, this.waste), (k) => +k.toFixed(2));
  }

  /** how big an algae spot is, 0.5 (tiny) .. 1.5 (large): bigger spots pay and clean more */
  private algaeK(i: number) {
    return this.as[i] / 0.15;
  }

  /** `brownShare` (0..1): how much of the new growth is diatoms rather than green algae (overfed vs over-lit) */
  update(dt: number, cleanliness: number, brownShare = 0) {
    // grow toward the algae count implied by cleanliness
    this.spawnCooldown -= dt;
    const target = this.targetAlgae(cleanliness);
    if (this.algae < target && this.spawnCooldown <= 0) {
      this.spawnAlgae(false, brownShare);
      this.spawnCooldown = 2;
    }
    for (let i = 0; i < this.algae; i++) {
      if (this.ag[i] < 1) {
        this.ag[i] = Math.min(1, this.ag[i] + dt * (this.at[i] ? 0.07 : 0.04));
        this.dirty = true;
      }
    }
    // sinking waste
    for (let i = 0; i < this.waste; i++) {
      if (this.wset[i]) continue;
      this.wvy[i] = Math.min(this.wvy[i] + dt * 0.5, 0.35);
      this.wy[i] -= this.wvy[i] * dt;
      const fy = floorHeight(this.wx[i], this.wz[i]) + 0.025;
      if (this.wy[i] <= fy) {
        this.wy[i] = fy;
        this.wset[i] = 1;
      }
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    for (let i = 0; i < this.algae; i++) {
      this.onGlass(i);
      const g = this.ag[i];
      const k = this.as[i] * (0.25 + 0.75 * g);
      _s.set(k * this.aa[i], k / this.aa[i], 1);
      _p.set(this.ax[i], this.ay[i], this.az[i]);
      this.algaeMesh.setMatrixAt(i, _m.compose(_p, _q.copy(WALL_Q[this.aw[i]]).multiply(_r.setFromAxisAngle(_z, this.ar[i])), _s));
      this.algaeMesh.setColorAt(i, _c.setHex((this.at[i] ? DIATOM_COLORS : ALGAE_COLORS)[(i * 7 + this.aw[i]) % ALGAE_COLORS.length]));
    }
    this.algaeMesh.count = this.algae;
    this.algaeMesh.instanceMatrix.needsUpdate = true;
    if (this.algaeMesh.instanceColor) this.algaeMesh.instanceColor.needsUpdate = true;
    _q.identity();
    for (let i = 0; i < this.waste; i++) {
      _p.set(this.wx[i], this.wy[i], this.wz[i]);
      _s.set(0.06, 0.03, 0.045).multiplyScalar(this.wk[i]);
      this.wasteMesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    this.wasteMesh.count = this.waste;
    this.wasteMesh.instanceMatrix.needsUpdate = true;
  }

  /** nearest grown algae spot on the front (+1) or back (-1) glass; writes its position */
  nearestAlgaeOn(p: Vector3, out: Vector3, wall: 1 | -1, maxDist = 4): boolean {
    const w = wall > 0 ? 0 : 1;
    let best = maxDist * maxDist, found = -1;
    for (let i = 0; i < this.algae; i++) {
      if (this.aw[i] !== w || this.ag[i] < 0.3) continue;
      const d2 = (this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2;
      if (d2 < best) {
        best = d2;
        found = i;
      }
    }
    if (found < 0) return false;
    out.set(this.ax[found], this.ay[found], this.az[found]);
    return true;
  }

  /** a snail or shrimp scrapes algae off the glass: removes one spot within r (in the glass plane) */
  eatAlgae(p: Vector3, r: number): boolean {
    for (let i = this.algae - 1; i >= 0; i--) {
      if (this.aw[i] > 1 || this.ag[i] < 0.15) continue;
      if ((this.ax[i] - p.x) ** 2 + (this.ay[i] - p.y) ** 2 < r * r && Math.abs(this.az[i] - p.z) < 0.3) {
        this.removeAlgae(i);
        return true;
      }
    }
    return false;
  }

  /**
   * Scrub at a screen point. Removes algae & settled waste whose projections fall
   * inside the brush. Returns counts removed.
   */
  scrub(px: number, py: number, radius: number, camera: Camera, w: number, h: number) {
    let algae = 0, waste = 0, algaeK = 0, wasteK = 0;
    const r2 = radius * radius;
    for (let i = this.algae - 1; i >= 0; i--) {
      if (this.ag[i] < 0.15) continue;
      _v.set(this.ax[i], this.ay[i], this.az[i]).project(camera);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      const rr = radius + this.as[i] * 40;
      if ((sx - px) ** 2 + (sy - py) ** 2 < rr * rr) {
        algaeK += this.algaeK(i);
        this.removeAlgae(i);
        algae++;
      }
    }
    for (let i = this.waste - 1; i >= 0; i--) {
      if (!this.wset[i]) continue; // only settled waste can be scrubbed up
      _v.set(this.wx[i], this.wy[i], this.wz[i]).project(camera);
      const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h;
      if ((sx - px) ** 2 + (sy - py) ** 2 < r2 * 1.5) {
        wasteK += this.wk[i];
        this.removeWaste(i);
        waste++;
      }
    }
    return { algae, waste, algaeK, wasteK };
  }
}
