// Pet: what every animal in the tank has in common, whatever it is. Stats (hunger, happiness, health, sickness,
// death), saving, its 3D model, and the basic swimming physics (shrimp use it for their hops too).
//
// Kinds of pet extend this: Fish (free swimmers, fish.ts) and Critter (crawlers on gravel and glass, critter.ts),
// and species with their own habits extend those (species/). Always make pets with createPet() (index.ts), never
// with `new`: it picks the right class and places the pet once every subclass field exists.
import { Color, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { SPECIES, TANK, type SpeciesDef, normalizeVariant } from "../../config";
import { buildFish, releaseFish, type FishModel } from "../../models/fish";
import type { FishSave } from "../../save";
import { hollowCollide, inDoorway, inRoom, type Obstacle, type PetWorld } from "./world";

/** What is left behind when a pet dies: a body that floats up (fish), an empty shell (snails), or nothing (shrimp). */
export type Remains = "corpse" | "shell" | "dissolve";

// scratch objects (shared, never allocated in the loop)
const _tmp = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _origin = new Vector3();
const _look = new Vector3();
const _door = new Vector3();
const _deadTint = new Color(0.55, 0.57, 0.62);

export abstract class Pet {
  readonly id: number;
  readonly def: SpeciesDef;
  readonly variant: string;
  /** pattern seed: makes each koi betta one of a kind */
  readonly seed: number;
  /** babies are small: 0.4 .. 1 of full size (shrimp & snails) */
  grow = 1;
  /** hatched in the player's tank, not bought */
  bred = false;
  name: string;
  model: FishModel;
  hunger: number;
  happiness: number;
  health: number;
  readonly pos: Vector3;
  readonly vel = new Vector3();
  readonly target = new Vector3();
  playerControlled = false;
  wanderTimer = 0;
  phase = Math.random() * 10;
  protected lastYaw = 0;
  protected bank = 0;
  /** smoothed body bend into a turn (shader C-curve) */
  protected bend = 0;
  /** the head turns first (headBend); the tail follows on a loose spring and swings a little past */
  private headBend = 0;
  private bendVel = 0;
  protected beatT = 0;
  protected beatSeed = Math.random();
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
  /** seconds of medicine left (sick fish only heal while treated) */
  treated = 0;
  /** 0..1 how well the tank suits this species (set by the game each frame) */
  need = 1;
  /** why the pet is unhappy right now, if it is */
  note: string | null = null;
  /** settled at its night-time resting spot this frame (set by think) */
  sleeping = false;
  /** 0..1 eased sleepiness: drives the sleep pose (still fins, faded colours) */
  sleep = 0;
  /** 0..1 eased low happiness: drives the washed-out stress colours */
  stress = 0;
  /** hungry and asking for food at the top front of the tank */
  begging = false;
  private deadQ = new Quaternion();
  private paleTint = new Color(1, 1, 1);

  constructor(s: FishSave) {
    this.id = s.id;
    this.def = SPECIES[s.species];
    this.variant = normalizeVariant(s.species, s.variant);
    this.name = s.name;
    this.hunger = s.hunger;
    this.happiness = s.happiness;
    this.health = s.health;
    this.seed = s.seed ?? s.id; // fish saved before seeds existed keep their id-based look
    this.grow = s.grow ?? 1;
    this.bred = !!s.bred;
    this.sick = !!s.sick && !s.dead;
    this.critical = s.health <= 0 && !s.dead ? Math.max(0, s.critical ?? 0) : 0;
    this.model = buildFish(s.species, this.variant, this.seed);
    this.pos = this.model.root.position;
    this.pos.set(s.x, s.y, s.z);
  }

  /** Called once by createPet() after construction, when every subclass field exists. */
  init(s: FishSave) {
    this.place();
    if (s.dead) this.die(true);
  }

  /** Put a freshly made pet somewhere sensible in the tank and give it something to do. */
  protected abstract place(): void;

  /** Autonomous behaviour for one frame. */
  abstract think(w: PetWorld): void;

  // ------------------------------------------------------------ traits the game asks about
  /** swims freely in open water (fish) rather than crawling on surfaces */
  get swims() {
    return false;
  }
  /** what the player can do when controlling it: dash (fish, shrimp) or not (snails) */
  get canBoost() {
    return true;
  }
  /** what is left when it dies */
  get remains(): Remains {
    return "corpse";
  }
  /** lets out the odd breath of bubbles */
  get breathesBubbles() {
    return false;
  }
  /** which surface it moves on: pets only bump into others on the same one */
  get surface(): string {
    return "water";
  }
  /** can be swum / crawled as by the player */
  get rideable() {
    return !!this.def.rideable;
  }

  /** how much this pet counts toward the tank's population (babies count less) */
  get bioload() {
    return this.def.bioload * (0.35 + 0.65 * this.grow);
  }

  /** body radius used for decor collisions */
  get radius() {
    return this.model.length * 0.5;
  }

  /** how far the centre must stay from the side glass so fins never poke through */
  get wallMargin() {
    return Math.min(Math.max(TANK.margin, this.model.radius * 0.95), TANK.d / 2 - 0.25);
  }

  // ------------------------------------------------------------ events (kinds that care override these)
  /** per-frame upkeep that runs for every pet (growing up, leg animation) */
  tick(_dt: number) {}
  /** player control for crawlers (see Critter); swimmers use CameraRig.drive */
  povCrawl(_moveY: number, _yaw: number, _pitch: number, _boost: number, _w: PetWorld) {}
  /** something happened at (x, z) on the surface (food landed) */
  notice(_x: number, _z: number) {}
  /** a finger tapped the front glass at `at` */
  tapGlass(_at: Vector3, _radius: number) {}
  /** frightened: bolts away from `from` for a few seconds */
  scare(_from: Vector3, _secs: number) {}

  /** ease the sleep pose toward `sleeping`: falls asleep over a few seconds, wakes a bit quicker */
  updateSleep(dt: number) {
    const to = this.sleeping ? 1 : 0;
    this.sleep += (to - this.sleep) * Math.min(1, dt * (to ? 0.5 : 1.2));
  }

  toSave(): FishSave {
    return {
      id: this.id,
      species: this.def.id,
      variant: this.variant,
      seed: this.seed,
      ...(this.grow < 1 ? { grow: +this.grow.toFixed(2) } : {}),
      ...(this.bred ? { bred: true } : {}),
      name: this.name,
      hunger: this.hunger,
      happiness: this.happiness,
      health: this.health,
      sick: this.sick || undefined,
      dead: this.dead || undefined,
      ...(this.critical > 0 && !this.dead ? { critical: +this.critical.toFixed(1) } : {}),
      x: +this.pos.x.toFixed(2),
      y: +this.pos.y.toFixed(2),
      z: +this.pos.z.toFixed(2),
    };
  }

  /** Environmental speed multiplier: cold = slow, low O2 = sluggish, sick = slow. */
  computeVigor(temp: number, oxygen: number) {
    const d = this.def;
    let v = 1;
    if (temp < d.tempMin) v *= MathUtils.clamp(1 - (d.tempMin - temp) * 0.12, 0.35, 1);
    if (temp > d.tempMax) v *= MathUtils.clamp(1 + (temp - d.tempMax) * 0.05, 1, 1.25); // jittery when hot
    if (oxygen < 40) v *= MathUtils.clamp(0.4 + oxygen / 66, 0.4, 1);
    if (this.sick) v *= 0.45;
    v *= 0.6 + 0.4 * (this.health / 100);
    this.vigor = v;
    return v;
  }

  /** small enough to swim through this hollow decor's door */
  fitsIn(o: Obstacle) {
    const h = o.hollow;
    return !!h && this.radius < h.w * 0.85 && this.model.up + this.model.down < h.dh * 0.8;
  }

  // ------------------------------------------------------------ swimming physics
  /** extra gap kept from the glass while steering (a fish nibbling algae hugs it) */
  protected get glassGap() {
    return 0.4;
  }
  /** how far above the water line the pet may rise (a turtle or frog hauled out onto a Basking Platform's deck) */
  protected get surfaceReach() {
    return 0;
  }
  /** scale of the fin wave (a frog's legs barely ripple) */
  protected get finAmp() {
    return 1;
  }
  /** species-specific pose after each move (the frog's kick and nose tilt) */
  protected pose(_dt: number, _speed: number) {}

  /** Steer `desired` away from the glass, the floor, the surface and decor. */
  avoid(w: PetWorld, desired: Vector3, speed: number) {
    const m = this.wallMargin + this.glassGap;
    const p = this.pos;
    const hw = TANK.w / 2, hd = TANK.d / 2;
    if (p.x > hw - m) desired.x -= ((p.x - (hw - m)) / m) * speed * 2;
    if (p.x < -hw + m) desired.x += ((-hw + m - p.x) / m) * speed * 2;
    if (p.z > hd - m) desired.z -= ((p.z - (hd - m)) / m) * speed * 2;
    if (p.z < -hd + m) desired.z += ((-hd + m - p.z) / m) * speed * 2;
    const floor = w.floorAt(p.x, p.z) + this.model.down;
    // ease off the floor and surface: cancel the dive, then push back harder the deeper in we are,
    // so seeking and avoiding never cancel out into a stuck, shaking fish
    const lo = floor + 0.3, hi = TANK.h + this.surfaceReach - this.model.up - 0.15;
    if (p.y < lo) desired.y = Math.max(desired.y, 0) + speed * Math.min(1.5, (lo - p.y) / 0.3);
    if (p.y > hi) desired.y = Math.min(desired.y, 0) - speed * Math.min(1.5, (p.y - hi) / 0.3);
    for (const o of w.obstacles) {
      if (o.hollow) {
        const h = o.hollow;
        if (inDoorway(o, p.x, p.z, p.y, this.radius) || inRoom(o, p.x, p.z, p.y)) continue;
        // heading for a spot inside: go round to the doorway first, low enough to fit under its top
        if (this.fitsIn(o) && inRoom(o, this.target.x, this.target.z, this.target.y)) {
          const reach = o.r + this.radius + 0.35;
          _door.set(h.x + h.dx * reach, Math.min(p.y, TANK.sand + h.dh * 0.45), h.z + h.dz * reach);
          if ((p.x - _door.x) ** 2 + (p.z - _door.z) ** 2 > 0.04) {
            desired.subVectors(_door, p).setLength(speed);
            continue;
          }
          // at the door: line up with it and swim straight in
          desired.set(-h.dx * speed, Math.min(0, TANK.sand + h.dh * 0.45 - p.y), -h.dz * speed);
          continue;
        }
      }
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
  integrate(w: PetWorld) {
    const dt = w.dt;
    this.pos.addScaledVector(this.vel, dt);
    // hard collision with decor columns
    for (const o of w.obstacles) {
      if (o.hollow && hollowCollide(o, this.pos, this.radius)) continue;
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
      _look.y = MathUtils.clamp(_look.y, -sp * 0.55, sp * 0.55);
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
    this.bank += (MathUtils.clamp(-turn * 0.12, -0.4, 0.4) - this.bank) * Math.min(1, dt * 3);
    // the body curves into the turn (head leads, tail trails), and a hard turn costs a little speed
    const bendTarget = this.sick ? 0 : MathUtils.clamp(turn * 0.15, -0.28, 0.28);
    const step = Math.min(dt, 0.05);
    this.headBend += (bendTarget - this.headBend) * Math.min(1, step * 9);
    this.bendVel += ((this.headBend - this.bend) * 55 - this.bendVel * 8) * step;
    this.bend += this.bendVel * step;
    this.model.uniforms.uBend.value = this.bend;
    if (this.model.uniforms.uHead) this.model.uniforms.uHead.value = this.headBend;
    if (!this.playerControlled) this.vel.multiplyScalar(1 - Math.min(0.3, Math.abs(turn) * 0.04) * Math.min(1, dt * 5));

    // swim animation: one smooth body wave (vertex shader) + fin ripple + pectoral flutter.
    // Beat rate drifts slowly so fish alternate between cruising and gliding instead of ticking like metronomes.
    this.beatT += dt;
    const glide = 0.8 + 0.35 * Math.sin(this.beatT * 0.6 + this.beatSeed * 7) + 0.1 * Math.sin(this.beatT * 1.7 + this.beatSeed * 3);
    const sl = this.sleep;
    const freq = ((this.def.finBeat ?? 4.5) + sp * 6) * glide * (1 - 0.6 * sl);
    this.phase += dt * freq;
    const u = this.model.uniforms;
    u.uPhase.value = this.phase;
    // asleep: fins held almost still, just a slow breathing ripple
    const target = ((0.06 + Math.min(sp, 2.2) * 0.06) * (0.75 + 0.25 * glide) + Math.abs(this.bank) * 0.08 + Math.abs(this.bend) * 0.2) * (1 - 0.8 * sl);
    u.uAmp.value += (target * this.finAmp - u.uAmp.value) * Math.min(1, dt * 4);
    u.uPec.value = (1 - Math.min(1, sp * 0.5)) * (1 - 0.75 * sl);
    // sick fish list to one side
    const m = this.model;
    m.body.rotation.z = MathUtils.lerp(m.body.rotation.z, this.sick ? 0.7 : this.bank, Math.min(1, dt * 4));
    this.pose(dt, sp);
  }

  /** Keep the pet inside the water, off the glass and floor. */
  clampToTank(w?: PetWorld) {
    const m = this.wallMargin;
    const p = this.pos;
    p.x = MathUtils.clamp(p.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    p.z = MathUtils.clamp(p.z, -TANK.d / 2 + m, TANK.d / 2 - m);
    // keep fins out of the gravel and below the water surface (tilting raises the nose/tail)
    _tmp.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    // banking rolls the fins sideways-up, and the fin ripple lifts tips a little
    const tilt = Math.abs(_tmp.y) * this.model.radius + Math.abs(this.bank) * this.model.radius * 0.45;
    const floor = (w ? w.floorAt(p.x, p.z) : TANK.sand) + Math.max(0.2, this.model.down * 0.85 + tilt * 0.5, tilt * 0.9);
    const top = TANK.h + this.surfaceReach - Math.max(0.15, this.model.up * 1.05 + tilt * 0.7 + 0.05, tilt + 0.05);
    p.y = MathUtils.clamp(p.y, Math.min(floor, top), top);
  }

  // ------------------------------------------------------------ mood (shown by the body, no UI)
  /** 0..1 how worked up it is right now: a flare, a threat display, begging for food */
  protected get excitement() {
    return 0;
  }

  /** ease the mood poses: stress from low happiness, clamped fins when ill, flare when excited */
  updateMood(dt: number) {
    if (this.dead) return;
    const u = this.model.uniforms;
    const stress = MathUtils.clamp((50 - this.happiness) / 35, 0, 1);
    this.stress += (stress - this.stress) * Math.min(1, dt * 0.8);
    const clamp = this.sick ? 1 : this.health < 60 ? 0.5 : this.stress * 0.3;
    u.uClamp.value += (clamp - u.uClamp.value) * Math.min(1, dt * 1.5);
    const flare = this.sick ? 0 : this.excitement;
    u.uFlare.value += (flare - u.uFlare.value) * Math.min(1, dt * 7);
  }

  // ------------------------------------------------------------ health & death
  /** Pass away: stop moving and drift up belly-up. `instant` snaps the pose (used when loading a save). */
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
    u.uClamp.value = 0;
    u.uFlare.value = 0;
    // no half-finished turn or raised gill covers on the way up
    u.uBend.value = this.bend = this.headBend = this.bendVel = 0;
    if (u.uHead) u.uHead.value = 0;
    if (u.uGill) u.uGill.value = 0;
    this.stress = 0;
    this.model.material.emissive.setRGB(0, 0, 0);
  }

  /** Per-frame update for a dead pet. */
  updateDead(w: PetWorld) {
    const dt = w.dt;
    this.deadFor += dt;
    this.model.root.quaternion.slerp(this.deadQ, Math.min(1, dt * 2));
    this.model.body.rotation.z *= 1 - Math.min(1, dt * 4);
    this.pos.y += 0.28 * dt; // buoyant: drifts to the surface
    this.pos.x += Math.sin(w.time * 0.4 + this.beatSeed * 6) * 0.03 * dt;
    this.model.material.color.lerp(_deadTint, Math.min(1, dt * 0.8));
    this.clampToTank();
  }

  /** Visual tint for health: sick pets look pale. */
  updateTint() {
    const t = this.sick ? 0.55 : this.health < 60 ? 0.85 : 1;
    // asleep: colours fade to a dull, cool grey, like real fish at night
    const s = this.sleep;
    const k = 1 - 0.35 * this.stress;
    this.paleTint.setRGB(t * k * (1 - 0.42 * s), t * k * (1 - 0.38 * s), (t + (1 - t) * 0.5) * k * (1 - 0.24 * s));
    this.model.material.color.lerp(this.paleTint, 0.05);
    // ...and a faint grey glow on top washes the colours out (paler, not just darker)
    // the same grey wash, stronger, for a stressed pet
    const g = this.stress;
    this.model.material.emissive.setRGB(0.05 * s + 0.09 * g, 0.055 * s + 0.09 * g, 0.065 * s + 0.095 * g);
  }

  dispose() {
    this.model.root.removeFromParent();
    releaseFish(this.model);
  }
}
