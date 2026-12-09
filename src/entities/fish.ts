// A pet fish: model + stats + autonomous steering AI. Player control lives in controls/player.ts.
import { Color, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { SPECIES, TANK, type SpeciesDef, type SpeciesId, normalizeVariant } from "../config";
import { buildFish, releaseFish, type FishModel } from "../models/fish";
import type { FishSave } from "../save";

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  h: number;
  /** low enough for snails and shrimp to climb onto (they walk over it instead of round it) */
  walk?: boolean;
  /** hollow decor: the room inside (world centre, radius, height) and its doorway (direction, half-width, height) */
  hollow?: { x: number; z: number; r: number; h: number; dx: number; dz: number; w: number; dh: number };
}

/** In the doorway channel of a hollow obstacle: the strip running from the room's centre out through its door. */
export function inDoorway(o: Obstacle, x: number, z: number, y: number, pr: number) {
  const h = o.hollow;
  if (!h) return false;
  const rx = x - h.x, rz = z - h.z;
  const along = rx * h.dx + rz * h.dz;
  const across = Math.abs(rx * h.dz - rz * h.dx);
  return along > -0.05 && across < h.w - pr * 0.6 && y < TANK.sand + h.dh - pr * 0.4;
}

/** Inside the room of a hollow obstacle. */
export function inRoom(o: Obstacle, x: number, z: number, y: number) {
  const h = o.hollow;
  return !!h && (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r && y < TANK.sand + h.h;
}

/**
 * Collision with a hollow obstacle. In the doorway: free to pass. In the room: kept inside its wall and under its roof.
 * Returns false when p is outside, so the caller treats the obstacle as solid.
 */
export function hollowCollide(o: Obstacle, p: Vector3, pr: number): boolean {
  const h = o.hollow;
  if (!h) return false;
  if (inDoorway(o, p.x, p.z, p.y, pr)) return true;
  if (!inRoom(o, p.x, p.z, p.y)) return false;
  const rx = p.x - h.x, rz = p.z - h.z;
  const d = Math.hypot(rx, rz);
  const lim = Math.max(0.02, h.r - pr * 0.6);
  if (d > lim) {
    p.x = h.x + (rx / d) * lim;
    p.z = h.z + (rz / d) * lim;
  }
  const roof = TANK.sand + h.h - pr * 0.5;
  if (p.y > roof) p.y = roof;
  return true;
}

export interface FishWorld {
  temp: number;
  oxygen: number;
  dt: number;
  time: number;
  obstacles: Obstacle[];
  floorAt(x: number, z: number): number;
  /** nearest food position within range, or null */
  nearestFood(p: Vector3, out: Vector3): boolean;
  schoolCenter(species: SpeciesId, out: Vector3): number;
  /** after dark fish rest by plants */
  night: boolean;
  /** the fish the player is swimming as in 3D mode (others get curious about it) */
  player: Fish | null;
  /** nearest grown algae spot within range (position written to out) */
  nearestAlgae(p: Vector3, out: Vector3): boolean;
  /** nibble algae near p; true if a spot was eaten */
  nibbleAlgae(p: Vector3): boolean;
  /** position of a running bubbler, or false */
  bubblerSpot(out: Vector3): boolean;
  /** nearest plant to rest in */
  nearestPlant(p: Vector3, out: Vector3): boolean;
  /** nearest floating plant: writes a spot just under it */
  nearestFloater(p: Vector3, out: Vector3): boolean;
  /** every fish in the tank (for flocking, chasing, territory) */
  fish: readonly Fish[];
  /** a little burst of bubbles */
  puff(x: number, y: number, z: number): void;
  /** a goldfish pecks the gravel: kicks up sand, leaves waste, may dig up a plant */
  goldfishDig(f: Fish): void;
  /** a silver dollar takes a bite of a plant: leaf bits, a little waste, may uproot it */
  nibblePlant(f: Fish, floating: boolean): void;
  /** nearest food lying on the gravel within reach (for crawlers) */
  nearestSettled(p: Vector3, out: Vector3): boolean;
  /** nearest algae spot on the front (+1) or back (-1) glass, or false when there is none */
  algaeNear(p: Vector3, out: Vector3, wall: 1 | -1): boolean;
  /** nibble algae within r of p; true if some was eaten */
  graze(p: Vector3, r: number): boolean;
}

/** how readily each species investigates the player's fish */

// scratch objects (shared, never allocated in the loop)
const _desired = new Vector3();
const _tmp = new Vector3();
const _tmp2 = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _up = new Vector3(0, 1, 0);
const _origin = new Vector3();
const _look = new Vector3();
const _c1 = new Vector3();
const _c2 = new Vector3();
const _door = new Vector3();
const _deadTint = new Color(0.55, 0.57, 0.62);

export class Fish {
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
  private lastYaw = 0;
  private bank = 0;
  /** smoothed body bend into a turn (shader C-curve) */
  private bend = 0;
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
  /** seconds of medicine left (sick fish only heal while treated) */
  treated = 0;
  /** curious about the player's fish for a moment */
  private curiousT = 0;
  private curiousCool = Math.random() * 6;
  /** drawn to a spot (where you just fed): drifts there and hovers a moment */
  private noticeT = 0;
  private noticeSpot = new Vector3();
  /** gentle idle activity: nibbling algae or playing by the bubbler */
  private idleKind: "" | "nibble" | "bubbler" = "";
  private idleT = 0;
  private idleCool = 8 + Math.random() * 10;
  private idleSpot = new Vector3();
  /** 0..1 how well the tank suits this species (set by the game each frame) */
  need = 1;
  /** settled at its night-time resting spot this frame (set by think) */
  sleeping = false;
  /** 0..1 eased sleepiness: drives the sleep pose (still fins, faded colours) */
  sleep = 0;

  /** ease the sleep pose toward `sleeping`: falls asleep over a few seconds, wakes a bit quicker */
  updateSleep(dt: number) {
    const to = this.sleeping ? 1 : 0;
    this.sleep += (to - this.sleep) * Math.min(1, dt * (to ? 0.5 : 1.2));
  }
  /** why the fish is unhappy right now, if it is */
  note: string | null = null;
  /** frightened: swims away from `fleeFrom` */
  fleeT = 0;
  private fleeFrom = new Vector3();
  /** glancing at a tap on the glass: turns toward `glanceSpot` and hangs there for a moment */
  private glanceT = 0;
  private glanceSpot = new Vector3();
  private chaseTarget: Fish | null = null;
  private chaseT = 0;
  private chaseCool = 4 + Math.random() * 10;
  private chaseHostile = false;
  private surfaceT = 0;
  private surfaceCool = 20 + Math.random() * 30;
  private gulped = false;
  private gulpSpot = new Vector3();
  private peckT = 0;
  private peckCool = 6 + Math.random() * 10;
  private peckTick = 0;
  private nibT = 0;
  private nibCool = 8 + Math.random() * 14;
  private nibTick = 0;
  private nibFloat = false;
  private dartT = 0;
  private dartCool = 4 + Math.random() * 8;
  private deadQ = new Quaternion();
  begging = false;
  private paleTint = new Color(1, 1, 1);

  constructor(s: FishSave) {
    this.id = s.id;
    this.def = SPECIES[s.species];
    this.variant = normalizeVariant(s.species, s.variant); // bettas: tail + pattern; others: one fixed look
    this.name = s.name;
    this.hunger = s.hunger;
    this.happiness = s.happiness;
    this.health = s.health;
    this.seed = s.seed ?? s.id; // fish saved before seeds existed keep their id-based look
    this.grow = s.grow ?? 1;
    this.bred = !!s.bred;
    this.model = buildFish(s.species, this.variant, this.seed);
    this.pos = this.model.root.position;
    this.pos.set(s.x, s.y, s.z);
    // shrimp & snails (Critter) place themselves once their own fields exist
    if (this.def.kind === "fish") {
      this.clampToTank();
      this.pickWander();
    }
    if (s.dead) this.die(true);
  }

  /** how much this pet counts toward the tank's population (babies count less) */
  get bioload() {
    return this.def.bioload * (0.35 + 0.65 * this.grow);
  }

  /** big fish, shrimp and snails can be controlled */
  get rideable() {
    return this.def.kind === "fish" || !!this.def.rideable;
  }

  /** per-frame upkeep that runs for every pet (growing up, leg animation) */
  tick(_dt: number) {}

  /** player control for crawlers (see Critter); fish use CameraRig.drive */
  povCrawl(_moveY: number, _yaw: number, _pitch: number, _boost: number, _w: FishWorld) {}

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
      ...(this.grow < 1 ? { grow: +this.grow.toFixed(2) } : {}),
      ...(this.bred ? { bred: true } : {}),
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
      MathUtils.randFloat(-TANK.w / 2 + m, TANK.w / 2 - m),
      MathUtils.randFloat(band(lo), band(hi)),
      MathUtils.randFloat(-TANK.d / 2 + m, TANK.d / 2 - m),
    );
    this.wanderTimer = MathUtils.randFloat(3, 8);
    if (this.def.id === "dwarf" && !this.playerControlled) {
      // frogs spend a lot of time doing nothing: resting on the gravel, or hanging at the surface ("zen")
      const r = Math.random();
      // nocturnal: by day it mostly dozes (a rest 65% of the time), at night it is busy (15%)
      const rest = this.nightNow ? 0.15 : 0.65;
      if (r < rest) { this.target.y = floor; this.restPending = MathUtils.randFloat(6, 16); this.wanderTimer = 30; }
      else if (r < rest + 0.1) { this.target.y = top; this.restPending = MathUtils.randFloat(5, 10); this.wanderTimer = 30; }
    }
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

  /** Autonomous swim AI. */
  think(w: FishWorld) {
    const dt = w.dt;
    const d = this.def;
    this.wanderTimer -= dt;
    this.sleeping = false;
    this.nightNow = w.night;
    let speed = d.speed * this.computeVigor(w.temp, w.oxygen);
    let urgency = 1;
    this.begging = false;

    if (this.hunger < 80 && w.nearestFood(this.pos, _tmp)) {
      this.target.copy(_tmp);
      // food on the sand: hover just above it (eating reaches down), never dive into the gravel
      this.target.y = Math.max(this.target.y, w.floorAt(_tmp.x, _tmp.z) + this.model.down * 0.85 + 0.22);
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
      this.relaxed(w, d, dt);
      speed *= this.paceMul;
    }

    // frogs kick and glide: a strong push, then a long drift
    if (d.id === "dwarf") {
      if (this.restPending > 0 && this.pos.distanceTo(this.target) < 0.4) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
      speed *= this.kick(dt);
    }
    // seek
    _desired.subVectors(this.target, this.pos);
    const dist = _desired.length();
    if (dist > 0.0001) _desired.multiplyScalar(Math.min(speed, dist * 1.2 + 0.1) / dist);
    // walls & floor & obstacles
    this.avoid(w, _desired, speed);
    if (d.schooling && urgency === 1 && this.fleeT <= 0 && !this.sick && this.nibT <= 0) this.flock(w, _desired, speed);
    const k = Math.min(1, d.turn * urgency * dt);
    this.vel.lerp(_desired, k);
    this.integrate(w);
  }

  /** frog: seconds left resting on the bottom or floating at the surface (still, legs relaxed) */
  private restT = 0;
  /** frog: nose-down foraging along the gravel (seconds left), and the wait before the next one */
  private sniffT = 0;
  private sniffCool = 10 + Math.random() * 20;
  /** frogs are nocturnal: busy at night, mostly resting by day */
  private nightNow = false;
  /** frog: a rest to start once it reaches its spot */
  private restPending = 0;
  /** frog: position in its kick cycle, 0..1 (a strong push, a long glide, then the legs draw up) */
  private kickP = 0;

  /** frog: speed multiplier from the kick cycle, and advances it */
  kick(dt: number) {
    if (this.restT > 0) {
      this.restT -= dt;
      return 0.04;
    }
    this.kickP = (this.kickP + dt * 0.7) % 1;
    const p = this.kickP;
    return p < 0.16 ? 0.1 + 2.4 * Math.sin((p / 0.16) * Math.PI) : 0.08;
  }

  /** speed multiplier chosen by the relaxed-time behaviour this frame */
  private paceMul = 1;

  /** Calm-time behaviour: curiosity, night rest, idle play, else wander. Returns true when it set paceMul. */
  private relaxed(w: FishWorld, d: SpeciesDef, dt: number): boolean {
    this.paceMul = 1;
    this.idleCool -= dt;
    this.curiousCool -= dt;
    const sleepy = w.night && !this.sick && d.id !== "dwarf"; // frogs are nocturnal: they never "sleep" at night
    const pl = w.player;
    this.chaseCool -= dt;
    this.surfaceCool -= dt;
    this.peckCool -= dt;
    this.nibCool -= dt;
    this.dartCool -= dt;

    // 0. frightened: bolt away from whatever scared us
    if (this.fleeT > 0) {
      this.fleeT -= dt;
      _tmp.subVectors(this.pos, this.fleeFrom);
      _tmp.y *= 0.4;
      const l = _tmp.length() || 1;
      this.target.copy(this.pos).addScaledVector(_tmp, 2.4 / l);
      this.keepTargetInside(w);
      this.paceMul = 1.9;
      return true;
    }
    // 0-. a tap on the glass caught its eye: drift a little toward it and look
    if (this.glanceT > 0) {
      this.glanceT -= dt;
      if (sleepy || this.sick) this.glanceT = 0;
      else {
        _tmp.subVectors(this.glanceSpot, this.pos);
        _tmp.y *= 0.5;
        const l = _tmp.length() || 1;
        this.target.copy(this.pos).addScaledVector(_tmp, 0.5 / l);
        this.keepTargetInside(w);
        this.paceMul = 0.3;
        return true;
      }
    }
    // 0a. something just landed on the surface: swim over and hover under it
    if (this.noticeT > 0) {
      this.noticeT -= dt;
      if (sleepy || this.sick) this.noticeT = 0;
      else {
        this.target.copy(this.noticeSpot);
        this.keepTargetInside(w);
        this.paceMul = 1.25;
        return true;
      }
    }
    // 0b. species-specific life: territory, gulping air, pecking, darting…
    if (!sleepy && !this.sick && this.speciesLife(w, d, dt)) return true;

    // 1. curiosity: for a moment, loosely trail the player's fish
    if (!pl || pl === this || pl.dead || this.sick) this.curiousT = 0;
    else if (this.curiousT <= 0 && this.curiousCool <= 0 && !sleepy && this.pos.distanceToSquared(pl.pos) < 2.8 * 2.8 && Math.random() < dt * 0.5 * (d.curiosity ?? 1)) {
      this.curiousT = 4 + Math.random() * 5;
      this.curiousCool = 12 + Math.random() * 12;
      this.idleKind = "";
    }
    if (this.curiousT > 0 && pl) {
      this.curiousT -= dt;
      const a = w.time * 0.8 + this.beatSeed * 6.28;
      const r = 0.6 + pl.radius * 0.5 + this.radius * 0.5;
      this.target.set(pl.pos.x + Math.cos(a) * r, pl.pos.y + Math.sin(a * 1.3) * 0.25, pl.pos.z + Math.sin(a) * r);
      this.keepTargetInside(w);
      this.paceMul = 1.15;
      return true;
    }

    // 2. current idle activity
    if (this.idleKind) {
      this.idleT -= dt;
      let done = this.idleT <= 0;
      if (this.idleKind === "nibble" && this.pos.distanceTo(this.idleSpot) < this.wallMargin + 0.35) {
        w.nibbleAlgae(this.pos);
        done = true;
      }
      if (this.idleKind === "bubbler" && this.wanderTimer <= 0 && w.bubblerSpot(_tmp)) {
        // dart around the stream
        this.target.set(_tmp.x + (Math.random() - 0.5) * 0.8, _tmp.y + 0.5 + Math.random() * 1.6, _tmp.z + (Math.random() - 0.5) * 0.6);
        this.keepTargetInside(w);
        this.wanderTimer = 0.8 + Math.random() * 0.8;
      }
      if (done) {
        this.idleKind = "";
        this.idleCool = 18 + Math.random() * 20;
        this.wanderTimer = 0;
      }
      return false;
    }

    // 3. night: settle down and rest among the plants, else tucked behind decor, else low over the gravel
    if (sleepy) {
      if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.04) {
        if (w.nearestPlant(this.pos, _tmp)) {
          this.target.set(_tmp.x + (Math.random() - 0.5) * 0.7, _tmp.y + (Math.random() - 0.5) * 0.5, _tmp.z + (Math.random() - 0.5) * 0.5);
        } else if (w.nearestFloater(this.pos, _tmp)) {
          // no standing plant: rest under the duckweed
          this.target.set(_tmp.x + (Math.random() - 0.5) * 0.6, _tmp.y + (Math.random() - 0.5) * 0.3, _tmp.z + (Math.random() - 0.5) * 0.4);
        } else if (this.hideSpot(w, _tmp)) {
          this.target.set(_tmp.x + (Math.random() - 0.5) * 0.3, _tmp.y + Math.random() * 0.2, _tmp.z + (Math.random() - 0.5) * 0.15);
        } else {
          // nowhere to hide: sink down to just over the gravel, near where it is
          this.target.set(this.pos.x + (Math.random() - 0.5) * 0.6, 0, this.pos.z + (Math.random() - 0.5) * 0.4);
          this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down + 0.4;
        }
        this.keepTargetInside(w);
        this.wanderTimer = 5 + Math.random() * 5;
      }
      this.paceMul = 0.25;
      this.sleeping = this.pos.distanceToSquared(this.target) < 0.7 * 0.7;
      return true;
    }

    // 4. ordinary wandering (+ schooling)
    if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.25) this.pickWander();
    if (d.schooling) {
      const n = w.schoolCenter(d.id, _tmp);
      if (n > 1) this.target.lerp(_tmp, 0.35 * dt * 3);
    }

    // maybe start something to do
    if (this.idleCool <= 0 && this.hunger > 40 && !this.sick && Math.random() < dt * 0.06) {
      if (w.bubblerSpot(_tmp) && Math.random() < 0.5) {
        this.idleKind = "bubbler";
        this.idleT = 6 + Math.random() * 4;
        this.wanderTimer = 0;
      } else if (w.nearestAlgae(this.pos, this.idleSpot)) {
        this.idleKind = "nibble";
        this.idleT = 9;
        // swim to the glass beside the spot
        const hw = TANK.w / 2, hd = TANK.d / 2, m = this.wallMargin + 0.05;
        this.target.copy(this.idleSpot);
        if (Math.abs(this.idleSpot.z) > hd - 0.1) this.target.z = Math.sign(this.idleSpot.z) * (hd - m);
        else this.target.x = Math.sign(this.idleSpot.x) * (hw - m);
        this.keepTargetInside(w);
      } else this.idleCool = 12;
    }
    return false;
  }

  /** Something happened at (x, z) on the surface (food landed): a nearby fish may swim over and look. */
  notice(x: number, z: number) {
    if (this.dead || this.sick || this.def.kind !== "fish" || this.fleeT > 0 || this.noticeT > 0) return;
    if (Math.hypot(this.pos.x - x, this.pos.z - z) > 6) return;
    if (Math.random() > 0.6 * (this.def.curiosity ?? 1)) return;
    this.noticeT = 3 + Math.random() * 3;
    this.idleKind = "";
    this.curiousT = 0;
    this.noticeSpot.set(x + (Math.random() - 0.5) * 0.9, TANK.h - 0.7 - Math.random() * 0.7, z + (Math.random() - 0.5) * 0.6);
  }

  /** A finger tapped the front glass at `at`: a fish close to it flicks away or glances at it. */
  tapGlass(at: Vector3, radius: number) {
    if (this.dead || this.sick || this.def.kind !== "fish" || this.playerControlled || this.sleeping || this.fleeT > 0) return;
    const d = this.pos.distanceTo(at);
    if (d > radius) return;
    // the closer it is, the more likely it bolts instead of just looking
    const spooked = Math.random() < 0.25 + 0.6 * (1 - d / radius);
    this.idleKind = "";
    this.curiousT = 0;
    this.noticeT = 0;
    if (spooked) this.scare(at, 0.6 + Math.random() * 0.5);
    else {
      this.glanceT = 0.9 + Math.random() * 1.1;
      this.glanceSpot.copy(at);
    }
  }

  /** Frighten this fish: it bolts away from `from` for a few seconds. */
  scare(from: Vector3, secs: number) {
    this.fleeT = Math.max(this.fleeT, secs);
    this.fleeFrom.copy(from);
    this.idleKind = "";
    this.curiousT = 0;
    this.chaseT = 0;
    this.surfaceT = 0;
    this.peckT = 0;
  }

  private nearestOther(w: FishWorld, species: SpeciesId, maxD: number): Fish | null {
    let best: Fish | null = null, bd = maxD * maxD;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.id !== species) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd) { bd = d2; best = o; }
    }
    return best;
  }

  /** nearest living fish of any other species */
  private nearestRival(w: FishWorld, maxD: number): Fish | null {
    let best: Fish | null = null, bd = maxD * maxD;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.id === this.def.id) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd) { bd = d2; best = o; }
    }
    return best;
  }

  private startChase(t: Fish, hostile: boolean) {
    this.chaseTarget = t;
    this.chaseHostile = hostile;
    this.chaseT = 3 + Math.random() * 2.5;
    this.chaseCool = 14 + Math.random() * 12;
  }

  /**
   * What each species does when nothing urgent is going on.
   * betta: territorial + gulps air · guppy: darts & plays tag · tetra: scatters when startled · goldfish: pecks gravel.
   * Returns true when it has set the swim target this frame.
   */
  private speciesLife(w: FishWorld, d: SpeciesDef, dt: number): boolean {
    // an ongoing chase (hostile bettas, playful guppies)
    if (this.chaseT > 0) {
      const t = this.chaseTarget;
      if (!t || t.dead || !w.fish.includes(t)) this.chaseT = 0;
      else {
        this.chaseT -= dt;
        this.target.copy(t.pos);
        this.paceMul = this.chaseHostile ? 1.9 : 1.6;
        if (this.chaseHostile && this.pos.distanceTo(t.pos) < this.radius + t.radius * 0.5 + 0.3) {
          // flare! the victim bolts, and any schooling fish nearby scatter too
          t.scare(this.pos, 2.5);
          // ...and a nip: fin damage and stress, like a real betta
          t.health = Math.max(0, t.health - 7);
          t.happiness = Math.max(0, t.happiness - 12);
          for (const o of w.fish) if (o !== this && o !== t && o.def.schooling && o.pos.distanceToSquared(t.pos) < 1.8 * 1.8) o.scare(this.pos, 1.6);
          w.puff(this.pos.x, this.pos.y, this.pos.z);
          this.chaseT = 0;
        }
        return true;
      }
    }

    switch (d.id) {
      case "dwarf": {
        this.sniffCool -= dt;
        // coming up for air: frogs have lungs, so every minute or so one kicks to the surface, gulps and sinks back
        if (this.surfaceT > 0) {
          this.surfaceT -= dt;
          this.restT = 0; this.restPending = 0; this.sniffT = 0;
          this.target.set(this.gulpSpot.x, TANK.h - this.model.up - 0.2, this.gulpSpot.z);
          this.paceMul = 1.3;
          if (!this.gulped && this.pos.y > TANK.h - this.model.up - 0.5) {
            this.gulped = true;
            w.puff(this.pos.x, this.pos.y, this.pos.z);
            this.surfaceT = Math.min(this.surfaceT, 1.6); // a moment at the top, then back down
          }
          if (this.surfaceT <= 0) {
            this.surfaceCool = 40 + Math.random() * 50;
            this.pickWander();
            this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down + 0.25;
          }
          return true;
        }
        if (this.surfaceCool <= 0 && !this.begging) {
          this.surfaceT = 14;
          this.gulped = false;
          this.gulpSpot.set(this.pos.x, 0, this.pos.z);
          return true;
        }
        // sniffing about: they find food by smell and touch, so they nose slowly along the bottom
        if (this.sniffT > 0) {
          this.sniffT -= dt;
          if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.04) {
            this.target.set(this.pos.x + (Math.random() - 0.5) * 1.4, 0, this.pos.z + (Math.random() - 0.5) * 0.9);
            this.keepTargetInside(w);
            this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down + 0.2;
            this.wanderTimer = 1.5 + Math.random() * 1.5;
          }
          this.paceMul = 0.6;
          return true;
        }
        if (this.sniffCool <= 0 && this.restT <= 0 && this.restPending <= 0 && Math.random() < dt * (this.nightNow ? 0.3 : 0.1)) {
          this.sniffT = 8 + Math.random() * 6;
          this.sniffCool = 25 + Math.random() * 30;
          this.wanderTimer = 0;
          return true;
        }
        return false;
      }
      case "betta": {
        if (this.surfaceT > 0) {
          this.surfaceT -= dt;
          this.target.set(this.gulpSpot.x, TANK.h - this.model.up - 0.2, this.gulpSpot.z);
          this.paceMul = 0.8;
          if (!this.gulped && this.pos.y > TANK.h - this.model.up - 0.5) {
            this.gulped = true;
            w.puff(this.pos.x, this.pos.y, this.pos.z); // a small bubble nest
          }
          if (this.surfaceT <= 0) this.surfaceCool = 45 + Math.random() * 45;
          return true;
        }
        if (this.surfaceCool <= 0 && Math.random() < dt * 0.1) {
          // gulp air at the surface, over a plant when there is one (bubble nest)
          this.surfaceT = 6;
          this.gulped = false;
          if (w.nearestPlant(this.pos, _tmp) || w.nearestFloater(this.pos, _tmp)) this.gulpSpot.set(_tmp.x, 0, _tmp.z);
          else this.gulpSpot.set(this.pos.x, 0, this.pos.z);
          return true;
        }
        if (this.chaseCool <= 0 && Math.random() < dt * 0.8) {
          // territorial: another betta first, otherwise any tank mate that swims too close
          const rival = this.nearestOther(w, "betta", 3.5) ?? (Math.random() < 0.6 ? this.nearestRival(w, 2.4) : null);
          if (rival) { this.startChase(rival, true); return true; }
        }
        return false;
      }
      case "guppy": {
        if (this.dartT > 0) {
          this.dartT -= dt;
          this.paceMul = 2.2;
          return true;
        }
        if (this.dartCool <= 0) {
          this.dartT = 0.7 + Math.random() * 0.5;
          this.dartCool = 5 + Math.random() * 9;
          const a = Math.random() * Math.PI * 2;
          this.target.set(this.pos.x + Math.cos(a) * 1.8, this.pos.y + (Math.random() - 0.5) * 0.8, this.pos.z + Math.sin(a) * 1.8);
          this.keepTargetInside(w);
          this.paceMul = 2.2;
          return true;
        }
        if (this.chaseCool <= 0 && Math.random() < dt * 0.3) {
          const mate = this.nearestOther(w, "guppy", 2.6);
          if (mate) { this.startChase(mate, false); return true; }
        }
        return false;
      }
      case "tetra": {
        // a fast fish swooping close startles the school
        const pl = w.player;
        if (pl && pl !== this && pl.vel.lengthSq() > 1.8 * 1.8 && pl.pos.distanceToSquared(this.pos) < 1.6 * 1.6 && Math.random() < dt * 2) {
          this.scare(pl.pos, 1.3);
          return true;
        }
        return false;
      }
      case "silver": {
        // peaceful shoaler with a taste for plants: hovers at one for a few seconds, taking bites
        if (this.nibbleRoutine(w, dt, false, 25, 25)) return true;
        // otherwise the pack-and-scatter flavour of a shoal: a fast fish swooping close startles it
        const pl = w.player;
        if (pl && pl !== this && pl.vel.lengthSq() > 1.8 * 1.8 && pl.pos.distanceToSquared(this.pos) < 1.6 * 1.6 && Math.random() < dt * 1.2) {
          this.scare(pl.pos, 1.1);
          return true;
        }
        return false;
      }
      case "goldfish": {
        // goldfish keep duckweed in check, too
        if (this.nibbleRoutine(w, dt, true, 35, 40)) return true;
        if (this.peckT > 0) {
          this.peckT -= dt;
          this.paceMul = 0.6;
          if (this.pos.distanceToSquared(this.target) < 0.5 * 0.5) {
            this.peckTick -= dt;
            if (this.peckTick <= 0) {
              this.peckTick = 0.7;
              w.goldfishDig(this);
            }
          }
          if (this.peckT <= 0) {
            this.peckCool = 18 + Math.random() * 18;
            this.wanderTimer = 0;
          }
          return true;
        }
        if (this.peckCool <= 0 && this.hunger > 25 && Math.random() < dt * 0.12) {
          this.peckT = 7;
          this.peckTick = 0.3;
          this.target.set(this.pos.x + (Math.random() - 0.5) * 2.4, 0, this.pos.z + (Math.random() - 0.5) * 1.6);
          this.keepTargetInside(w);
          this.target.y = w.floorAt(this.target.x, this.target.z) + this.model.down + 0.18;
          return true;
        }
        return false;
      }
    }
    return false;
  }

  /**
   * Nibbling a plant: swim to it, hover about 6 s and take a bite every 0.8 s. `floatOnly` = duckweed only.
   * Returns true while it is busy (it set the swim target).
   */
  private nibbleRoutine(w: FishWorld, dt: number, floatOnly: boolean, coolMin: number, coolSpan: number): boolean {
    if (this.nibT > 0) {
      this.nibT -= dt;
      this.paceMul = 0.5;
      if (this.pos.distanceToSquared(this.target) < 0.8 * 0.8) {
        this.nibTick -= dt;
        if (this.nibTick <= 0) {
          this.nibTick = 0.8;
          w.nibblePlant(this, this.nibFloat);
        }
      }
      if (this.nibT <= 0) this.nibCool = coolMin + Math.random() * coolSpan;
      return true;
    }
    if (this.nibCool > 0 || this.hunger >= 80 || Math.random() >= dt * 0.15) return false;
    // duckweed is a favourite when there is some; otherwise a rooted plant
    const haveFloater = w.nearestFloater(this.pos, _tmp);
    const floater = haveFloater && (floatOnly || Math.random() < 0.6 || !w.nearestPlant(this.pos, _tmp2));
    if (!floater) {
      if (floatOnly || !w.nearestPlant(this.pos, _tmp)) return false;
    } else w.nearestFloater(this.pos, _tmp);
    this.nibFloat = floater;
    this.nibT = 6;
    this.nibTick = 0.4;
    this.target.set(_tmp.x + (Math.random() - 0.5) * 0.4, _tmp.y + (floater ? 0 : 0.15), _tmp.z + (Math.random() - 0.5) * 0.3);
    this.keepTargetInside(w);
    return true;
  }

  /** Schooling: match headings with neighbours, stay together, keep a little space. */
  private flock(w: FishWorld, desired: Vector3, speed: number) {
    let n = 0;
    _c1.set(0, 0, 0);
    _c2.set(0, 0, 0);
    const sep = 0.42;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.id !== this.def.id) continue;
      const dx = o.pos.x - this.pos.x, dy = o.pos.y - this.pos.y, dz = o.pos.z - this.pos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 2.8 * 2.8) continue;
      n++;
      _c1.add(o.vel);
      _c2.add(o.pos);
      if (d2 < sep * sep && d2 > 1e-6) {
        const dd = Math.sqrt(d2), push = (1 - dd / sep) * speed * 1.6;
        desired.x -= (dx / dd) * push;
        desired.y -= (dy / dd) * push;
        desired.z -= (dz / dd) * push;
      }
    }
    if (!n) return;
    desired.addScaledVector(_c1, 0.45 / n);
    _c2.multiplyScalar(1 / n).sub(this.pos);
    const l = _c2.length();
    if (l > 0.9) desired.addScaledVector(_c2, (speed * 0.3) / l);
  }

  /** A quiet spot low down behind (or beside) the nearest decor, out of view. Writes it to `out`. */
  private hideSpot(w: FishWorld, out: Vector3): boolean {
    let best: Obstacle | null = null, bd = 1e9;
    for (const o of w.obstacles) {
      const d2 = (o.x - this.pos.x) ** 2 + (o.z - this.pos.z) ** 2;
      if (d2 < bd) { bd = d2; best = o; }
    }
    if (!best) return false;
    const hw = best.hollow;
    if (hw && this.fitsIn(best)) {
      out.set(hw.x, 0, hw.z);
      out.y = Math.min(w.floorAt(out.x, out.z) + this.model.down + 0.15, TANK.sand + hw.dh - this.model.up - 0.05);
      return true;
    }
    const gap = best.r + this.radius + 0.25;
    const back = -TANK.d / 2 + this.wallMargin;
    // behind it (toward the back glass) when there's room, else beside it on the side we're on
    if (best.z - gap > back) out.set(best.x, 0, best.z - gap);
    else out.set(best.x + Math.sign(this.pos.x - best.x || 1) * gap, 0, best.z);
    out.y = w.floorAt(out.x, out.z) + this.model.down + 0.4;
    return true;
  }

  /** small enough to swim through this hollow decor's door */
  fitsIn(o: Obstacle) {
    const h = o.hollow;
    return !!h && this.radius < h.w * 0.85 && this.model.up + this.model.down < h.dh * 0.8;
  }

  /** Keep a swim target inside the water, off the glass and floor. */
  private keepTargetInside(w: FishWorld) {
    const m = this.wallMargin;
    const t = this.target;
    t.x = MathUtils.clamp(t.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    t.z = MathUtils.clamp(t.z, -TANK.d / 2 + m, TANK.d / 2 - m);
    t.y = MathUtils.clamp(t.y, w.floorAt(t.x, t.z) + this.model.down + 0.3, TANK.h - this.model.up - 0.2);
    for (const o of w.obstacles)
      if (o.hollow && inRoom(o, t.x, t.z, TANK.sand + 0.05) && this.fitsIn(o)) {
        t.y = MathUtils.clamp(t.y, w.floorAt(t.x, t.z) + this.model.down + 0.08, TANK.sand + o.hollow.dh - this.model.up - 0.05);
      }
  }

  avoid(w: FishWorld, desired: Vector3, speed: number) {
    const m = this.wallMargin + (this.idleKind === "nibble" ? 0.02 : 0.4);
    const p = this.pos;
    const hw = TANK.w / 2, hd = TANK.d / 2;
    if (p.x > hw - m) desired.x -= ((p.x - (hw - m)) / m) * speed * 2;
    if (p.x < -hw + m) desired.x += ((-hw + m - p.x) / m) * speed * 2;
    if (p.z > hd - m) desired.z -= ((p.z - (hd - m)) / m) * speed * 2;
    if (p.z < -hd + m) desired.z += ((-hd + m - p.z) / m) * speed * 2;
    const floor = w.floorAt(p.x, p.z) + this.model.down;
    // ease off the floor and surface: cancel the dive, then push back harder the deeper in we are,
    // so seeking and avoiding never cancel out into a stuck, shaking fish
    const lo = floor + 0.3, hi = TANK.h - this.model.up - 0.15;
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
  integrate(w: FishWorld) {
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
    const bendTarget = this.sick ? 0 : MathUtils.clamp(turn * 0.05, -0.16, 0.16);
    this.bend += (bendTarget - this.bend) * Math.min(1, dt * 6);
    this.model.uniforms.uBend.value = this.bend;
    if (!this.playerControlled) this.vel.multiplyScalar(1 - Math.min(0.3, Math.abs(turn) * 0.04) * Math.min(1, dt * 5));

    // swim animation: one smooth body wave (vertex shader) + fin ripple + pectoral flutter.
    // Beat rate drifts slowly so fish alternate between cruising and gliding instead of ticking like metronomes.
    this.beatT += dt;
    const glide = 0.8 + 0.35 * Math.sin(this.beatT * 0.6 + this.beatSeed * 7) + 0.1 * Math.sin(this.beatT * 1.7 + this.beatSeed * 3);
    const sl = this.sleep;
    const freq = ((this.def.id === "tetra" || this.def.id === "guppy" ? 8 : 4.5) + sp * 6) * glide * (1 - 0.6 * sl);
    this.phase += dt * freq;
    const u = this.model.uniforms;
    u.uPhase.value = this.phase;
    // asleep: fins held almost still, just a slow breathing ripple
    const target = ((0.06 + Math.min(sp, 2.2) * 0.06) * (0.75 + 0.25 * glide) + Math.abs(this.bank) * 0.08) * (1 - 0.8 * sl);
    u.uAmp.value += (target * (this.def.id === "dwarf" ? 0.2 : 1) - u.uAmp.value) * Math.min(1, dt * 4);
    u.uPec.value = (1 - Math.min(1, sp * 0.5)) * (1 - 0.75 * sl);
    // sick fish list to one side
    const m = this.model;
    m.body.rotation.z = MathUtils.lerp(m.body.rotation.z, this.sick ? 0.7 : this.bank, Math.min(1, dt * 4));
    // a kicking frog tips its nose up; gliding, it levels out
    // under player control kick() isn't running, so drive the kick cycle from the swim speed: kicking faster the
    // faster you go, treading water when you stop
    if (this.def.id === "dwarf" && this.playerControlled) {
      if (sp > 0.15) this.kickP = (this.kickP + dt * (0.7 + sp * 0.9)) % 1;
      else this.kickP = 0.85; // stopped: coiled, ready to kick again
      m.animate?.(dt, sp > 0.15 ? this.kickP : -1, 0, 0);
    } else if (this.def.id === "dwarf") m.animate?.(dt, this.restT > 0 && sp < 0.15 ? -1 : this.kickP, 0, 0);
    if (this.def.id === "dwarf") m.body.rotation.x = MathUtils.lerp(m.body.rotation.x, this.sniffT > 0 ? 0.32 : -0.3 * Math.min(1, sp / 0.6) * (1 - sl), Math.min(1, dt * 4));
  }

  clampToTank(w?: FishWorld) {
    const m = this.wallMargin;
    const p = this.pos;
    p.x = MathUtils.clamp(p.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    p.z = MathUtils.clamp(p.z, -TANK.d / 2 + m, TANK.d / 2 - m);
    // keep fins out of the gravel and below the water surface (tilting raises the nose/tail)
    _tmp.set(0, 0, 1).applyQuaternion(this.model.root.quaternion);
    // banking rolls the fins sideways-up, and the fin ripple lifts tips a little
    const tilt = Math.abs(_tmp.y) * this.model.radius + Math.abs(this.bank) * this.model.radius * 0.45;
    const floor = (w ? w.floorAt(p.x, p.z) : TANK.sand) + Math.max(0.2, this.model.down * 0.85 + tilt * 0.5, tilt * 0.9);
    const top = TANK.h - Math.max(0.15, this.model.up * 1.05 + tilt * 0.7 + 0.05, tilt + 0.05);
    p.y = MathUtils.clamp(p.y, Math.min(floor, top), top);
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
    // asleep: colours fade to a dull, cool grey, like real fish at night
    const s = this.sleep;
    this.paleTint.setRGB(t * (1 - 0.42 * s), t * (1 - 0.38 * s), (t + (1 - t) * 0.5) * (1 - 0.24 * s));
    this.model.material.color.lerp(this.paleTint, 0.05);
    // ...and a faint grey glow on top washes the colours out (paler, not just darker)
    this.model.material.emissive.setRGB(0.05 * s, 0.055 * s, 0.065 * s);
  }

  dispose() {
    this.model.root.removeFromParent();
    releaseFish(this.model);
  }
}
