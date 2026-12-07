// A pet fish: model + stats + autonomous steering AI. Player control lives in controls/player.ts.
import * as THREE from "three";
import { SPECIES, TANK, type SpeciesDef, type SpeciesId, normalizeVariant } from "../config";
import { buildFish, releaseFish, type FishModel } from "../models/fish";
import type { FishSave } from "../save";

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  h: number;
}

export interface FishWorld {
  temp: number;
  oxygen: number;
  dt: number;
  time: number;
  obstacles: Obstacle[];
  floorAt(x: number, z: number): number;
  /** nearest food position within range, or null */
  nearestFood(p: THREE.Vector3, out: THREE.Vector3): boolean;
  schoolCenter(species: SpeciesId, out: THREE.Vector3): number;
}

// scratch objects (shared, never allocated in the loop)
const _desired = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _origin = new THREE.Vector3();
const _look = new THREE.Vector3();
const _deadTint = new THREE.Color(0.55, 0.57, 0.62);

export class Fish {
  readonly id: number;
  readonly def: SpeciesDef;
  readonly variant: string;
  /** pattern seed: makes each koi betta one of a kind */
  readonly seed: number;
  name: string;
  model: FishModel;
  hunger: number;
  happiness: number;
  health: number;
  readonly pos: THREE.Vector3;
  readonly vel = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  playerControlled = false;
  wanderTimer = 0;
  phase = Math.random() * 10;
  private lastYaw = 0;
  private bank = 0;
  private beatT = 0;
  private beatSeed = Math.random();
  /** pending digestion timers (seconds until waste drops) */
  digest: number[] = [];
  /** current fraction of cruising speed due to environment */
  vigor = 1;
  sick = false;
  /** died of neglect: floats belly-up until removed */
  dead = false;
  /** seconds spent at zero health (death only comes after a long, warned stretch) */
  critical = 0;
  warned = false;
  deadFor = 0;
  private deadQ = new THREE.Quaternion();
  begging = false;
  private paleTint = new THREE.Color(1, 1, 1);

  constructor(s: FishSave) {
    this.id = s.id;
    this.def = SPECIES[s.species];
    this.variant = normalizeVariant(s.species, s.variant); // bettas: tail + pattern; others: one fixed look
    this.name = s.name;
    this.hunger = s.hunger;
    this.happiness = s.happiness;
    this.health = s.health;
    this.seed = s.seed ?? s.id; // fish saved before seeds existed keep their id-based look
    this.model = buildFish(s.species, this.variant, this.seed);
    this.pos = this.model.root.position;
    this.pos.set(s.x, s.y, s.z);
    this.clampToTank();
    this.pickWander();
    if (s.dead) this.die(true);
  }

  /** body radius used for decor collisions */
  get radius() {
    return this.model.length * 0.5;
  }

  /** how far the fish center must stay from the side glass so fins never poke through */
  get wallMargin() {
    return Math.min(Math.max(TANK.margin, this.model.radius * 0.95), TANK.d / 2 - 0.25);
  }

  toSave(): FishSave {
    return {
      id: this.id,
      species: this.def.id,
      variant: this.variant,
      seed: this.seed,
      name: this.name,
      hunger: this.hunger,
      happiness: this.happiness,
      health: this.health,
      dead: this.dead || undefined,
      x: +this.pos.x.toFixed(2),
      y: +this.pos.y.toFixed(2),
      z: +this.pos.z.toFixed(2),
    };
  }

  pickWander() {
    const [lo, hi] = this.def.depth;
    const m = this.wallMargin + 0.2;
    const floor = TANK.sand + this.model.down + 0.2;
    const top = TANK.h - this.model.up - 0.15;
    const band = (v: number) => floor + (top - floor) * v;
    this.target.set(
      THREE.MathUtils.randFloat(-TANK.w / 2 + m, TANK.w / 2 - m),
      THREE.MathUtils.randFloat(band(lo), band(hi)),
      THREE.MathUtils.randFloat(-TANK.d / 2 + m, TANK.d / 2 - m),
    );
    this.wanderTimer = THREE.MathUtils.randFloat(3, 8);
  }

  /** Environmental speed multiplier: cold = slow, low O2 = sluggish, sick = slow. */
  computeVigor(temp: number, oxygen: number) {
    const d = this.def;
    let v = 1;
    if (temp < d.tempMin) v *= THREE.MathUtils.clamp(1 - (d.tempMin - temp) * 0.12, 0.35, 1);
    if (temp > d.tempMax) v *= THREE.MathUtils.clamp(1 + (temp - d.tempMax) * 0.05, 1, 1.25); // jittery when hot
    if (oxygen < 40) v *= THREE.MathUtils.clamp(0.4 + oxygen / 66, 0.4, 1);
    if (this.sick) v *= 0.45;
    v *= 0.6 + 0.4 * (this.health / 100);
    this.vigor = v;
    return v;
  }

  /** Autonomous swim AI. */
  think(w: FishWorld) {
    const dt = w.dt;
    const d = this.def;
    this.wanderTimer -= dt;
    let speed = d.speed * this.computeVigor(w.temp, w.oxygen);
    let urgency = 1;
    this.begging = false;

    if (this.hunger < 80 && w.nearestFood(this.pos, _tmp)) {
      this.target.copy(_tmp);
      speed *= 1.5;
      urgency = 2.2;
    } else if (w.oxygen < 30) {
      // gasp near the surface
      if (this.wanderTimer <= 0 || this.target.y < TANK.h - 0.7) {
        this.pickWander();
        this.target.y = TANK.h - 0.35 - Math.random() * 0.2;
      }
      speed *= 0.7;
    } else if (this.hunger < 35 && !this.sick) {
      // beg at the top front of the tank
      this.begging = true;
      if (this.wanderTimer <= 0 || this.target.y < TANK.h - 0.9) {
        this.target.set((Math.random() - 0.5) * TANK.w * 0.6, TANK.h - 0.45, TANK.d / 2 - 0.6);
        this.wanderTimer = 2 + Math.random() * 2;
      }
    } else {
      if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.25) this.pickWander();
      if (d.schooling) {
        const n = w.schoolCenter(d.id, _tmp);
        if (n > 1) this.target.lerp(_tmp, 0.35 * dt * 3);
      }
    }

    // seek
    _desired.subVectors(this.target, this.pos);
    const dist = _desired.length();
    if (dist > 0.0001) _desired.multiplyScalar(Math.min(speed, dist * 1.2 + 0.1) / dist);
    // walls & floor & obstacles
    this.avoid(w, _desired, speed);
    const k = Math.min(1, d.turn * urgency * dt);
    this.vel.lerp(_desired, k);
    this.integrate(w);
  }

  avoid(w: FishWorld, desired: THREE.Vector3, speed: number) {
    const m = this.wallMargin + 0.4;
    const p = this.pos;
    const hw = TANK.w / 2, hd = TANK.d / 2;
    if (p.x > hw - m) desired.x -= ((p.x - (hw - m)) / m) * speed * 2;
    if (p.x < -hw + m) desired.x += ((-hw + m - p.x) / m) * speed * 2;
    if (p.z > hd - m) desired.z -= ((p.z - (hd - m)) / m) * speed * 2;
    if (p.z < -hd + m) desired.z += ((-hd + m - p.z) / m) * speed * 2;
    const floor = w.floorAt(p.x, p.z) + this.model.down;
    if (p.y < floor + 0.3) desired.y += speed;
    if (p.y > TANK.h - this.model.up - 0.15) desired.y -= speed;
    for (const o of w.obstacles) {
      const dx = p.x - o.x, dz = p.z - o.z;
      const rr = o.r + this.radius + 0.15;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && p.y < TANK.sand + o.h + 0.2) {
        const dd = Math.sqrt(d2) || 0.001;
        const push = (1 - dd / rr) * speed * 3;
        desired.x += (dx / dd) * push;
        desired.z += (dz / dd) * push;
        desired.y += push * 0.4;
      }
    }
  }

  /** Move, collide, orient, animate. Shared by AI and player control. */
  integrate(w: FishWorld) {
    const dt = w.dt;
    this.pos.addScaledVector(this.vel, dt);
    // hard collision with decor columns
    for (const o of w.obstacles) {
      const dx = this.pos.x - o.x, dz = this.pos.z - o.z;
      const rr = o.r + this.radius * 0.5;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && this.pos.y < TANK.sand + o.h) {
        const dd = Math.sqrt(d2) || 0.001;
        this.pos.x = o.x + (dx / dd) * rr;
        this.pos.z = o.z + (dz / dd) * rr;
      }
    }
    this.clampToTank(w);

    // orient toward velocity (keep mostly level, like real fish)
    const sp = this.vel.length();
    if (sp > 0.03) {
      _look.copy(this.vel);
      _look.y = THREE.MathUtils.clamp(_look.y, -sp * 0.55, sp * 0.55);
      _m.lookAt(_look, _origin, _up); // object lookAt convention: +Z faces the direction
      _q.setFromRotationMatrix(_m);
      this.model.root.quaternion.slerp(_q, Math.min(1, dt * 5));
    }

    // bank into turns (roll toward the inside of the curve), like real fish
    const yaw = Math.atan2(this.vel.x, this.vel.z);
    let dyaw = yaw - this.lastYaw;
    if (dyaw > Math.PI) dyaw -= Math.PI * 2;
    else if (dyaw < -Math.PI) dyaw += Math.PI * 2;
    this.lastYaw = yaw;
    const turn = sp > 0.05 && dt > 0 ? dyaw / dt : 0;
    this.bank += (THREE.MathUtils.clamp(-turn * 0.12, -0.4, 0.4) - this.bank) * Math.min(1, dt * 3);

    // swim animation: one smooth body wave (vertex shader) + fin ripple + pectoral flutter.
    // Beat rate drifts slowly so fish alternate between cruising and gliding instead of ticking like metronomes.
    this.beatT += dt;
    const glide = 0.8 + 0.35 * Math.sin(this.beatT * 0.6 + this.beatSeed * 7) + 0.1 * Math.sin(this.beatT * 1.7 + this.beatSeed * 3);
    const freq = ((this.def.id === "tetra" || this.def.id === "guppy" ? 8 : 4.5) + sp * 6) * glide;
    this.phase += dt * freq;
    const u = this.model.uniforms;
    u.uPhase.value = this.phase;
    const target = (0.06 + Math.min(sp, 2.2) * 0.06) * (0.75 + 0.25 * glide) + Math.abs(this.bank) * 0.08;
    u.uAmp.value += (target - u.uAmp.value) * Math.min(1, dt * 4);
    u.uPec.value = 1 - Math.min(1, sp * 0.5);
    // sick fish list to one side
    const m = this.model;
    m.body.rotation.z = THREE.MathUtils.lerp(m.body.rotation.z, this.sick ? 0.7 : this.bank, Math.min(1, dt * 4));
  }

  clampToTank(w?: FishWorld) {
    const m = this.wallMargin;
    const p = this.pos;
    p.x = THREE.MathUtils.clamp(p.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    p.z = THREE.MathUtils.clamp(p.z, -TANK.d / 2 + m, TANK.d / 2 - m);
    // keep fins out of the gravel and below the water surface (tilting raises the nose/tail)
    _tmp.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    // banking rolls the fins sideways-up, and the fin ripple lifts tips a little
    const tilt = Math.abs(_tmp.y) * this.model.radius + Math.abs(this.bank) * this.model.radius * 0.45;
    const floor = (w ? w.floorAt(p.x, p.z) : TANK.sand) + Math.max(0.2, this.model.down * 0.85 + tilt * 0.5, tilt * 0.9);
    const top = TANK.h - Math.max(0.15, this.model.up * 1.05 + tilt * 0.7 + 0.05, tilt + 0.05);
    p.y = THREE.MathUtils.clamp(p.y, Math.min(floor, top), top);
  }

  /** Pass away: stop swimming and drift up belly-up. `instant` snaps the pose (used when loading a save). */
  die(instant = false) {
    this.dead = true;
    this.sick = false;
    this.begging = false;
    this.playerControlled = false;
    this.vel.set(0, 0, 0);
    // keep the current heading, roll onto the back
    _look.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    const yaw = Math.atan2(_look.x, _look.z);
    this.deadQ.setFromAxisAngle(_up, yaw).multiply(_q.setFromAxisAngle(_look.set(0, 0, 1), Math.PI));
    if (instant) {
      this.model.root.quaternion.copy(this.deadQ);
      this.pos.y = TANK.h - this.model.up - 0.25;
      this.model.material.color.setRGB(0.55, 0.57, 0.62);
      this.clampToTank();
    }
    const u = this.model.uniforms;
    u.uAmp.value = 0;
    u.uPec.value = 0;
  }

  /** Per-frame update for a dead fish. */
  updateDead(w: FishWorld) {
    const dt = w.dt;
    this.deadFor += dt;
    this.model.root.quaternion.slerp(this.deadQ, Math.min(1, dt * 2));
    this.model.body.rotation.z *= 1 - Math.min(1, dt * 4);
    this.pos.y += 0.28 * dt; // buoyant: drifts to the surface
    this.pos.x += Math.sin(w.time * 0.4 + this.beatSeed * 6) * 0.03 * dt;
    this.model.material.color.lerp(_deadTint, Math.min(1, dt * 0.8));
    this.clampToTank();
  }

  /** Visual tint for health: sick fish look pale. */
  updateTint() {
    const t = this.sick ? 0.55 : this.health < 60 ? 0.85 : 1;
    this.paleTint.setRGB(t, t, t + (1 - t) * 0.5);
    this.model.material.color.lerp(this.paleTint, 0.05);
  }

  dispose() {
    this.model.root.removeFromParent();
    releaseFish(this.model);
  }
}
