// Fish: a pet that swims freely. The autonomous swim AI every fish shares: chasing food, begging, gasping for air,
// fleeing, curiosity, idle play, schooling and resting at night. Player control lives in controls/player.ts.
//
// Species with habits of their own (territory, darting, digging…) extend this class in species/ and override the
// protected hooks: speciesLife, cool, interrupt, stroke, sleepsAtNight, pickWander, pose and finAmp.
import { MathUtils, Vector3 } from "three";
import { TANK, stressFrom, type SpeciesId } from "../../config";
import { Pet } from "./pet";
import { inRoom, type Obstacle, type PetWorld } from "./world";

// scratch objects (shared, never allocated in the loop)
const _desired = new Vector3();
const _tmp = new Vector3();
const _tmp2 = new Vector3();
const _c1 = new Vector3();
const _c2 = new Vector3();

export class Fish extends Pet {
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
  /** frightened: swims away from `fleeFrom` */
  fleeT = 0;
  private fleeFrom = new Vector3();
  /** glancing at a tap on the glass: turns toward `glanceSpot` and hangs there for a moment */
  private glanceT = 0;
  private glanceSpot = new Vector3();
  /** chasing another pet: hostile (a betta) or playful (guppies) */
  private chaseTarget: Pet | null = null;
  private chaseT = 0;
  protected chaseCool = 4 + Math.random() * 10;
  private chaseHostile = false;
  private chaseBit = false;
  /** what a hostile chase's bite costs: health and happiness (a betta's hurts most) */
  private biteHp = 7;
  private biteMood = 12;
  /** seconds left bolting from an attack, and an all-out swimming speed for this frame (0 = normal) */
  private boltT = 0;
  private boltSpeed = 0;
  protected rush = 0;
  /** heading for food this frame */
  protected feeding = false;
  /** plant nibbling (see nibbleRoutine) */
  protected nibT = 0;
  protected nibCool = 8 + Math.random() * 14;
  private nibTick = 0;
  private nibFloat = false;
  /** it is night right now (set each frame by think) */
  protected nightNow = false;
  /** speed multiplier chosen by the relaxed-time behaviour this frame */
  protected paceMul = 1;

  override get swims() {
    return true;
  }
  override get breathesBubbles() {
    return true;
  }
  override get rideable() {
    return true;
  }
  protected override get glassGap() {
    return this.idleKind === "nibble" ? 0.02 : 0.4;
  }

  protected place() {
    this.clampToTank();
    this.pickWander();
  }

  // ------------------------------------------------------------ hooks for species
  /** rests among the plants after dark (the nocturnal frog doesn't) */
  protected get sleepsAtNight() {
    return true;
  }
  /** count down the species' own cooldowns (runs every calm frame, whatever the fish ends up doing) */
  protected cool(_dt: number) {}
  /** what this species does when nothing urgent is going on; true when it set the swim target this frame */
  protected speciesLife(_w: PetWorld, _dt: number): boolean {
    return false;
  }
  /** a fright cuts short whatever the species was busy with */
  protected interrupt() {}
  /** speed multiplier from the way it swims (the frog's kick and glide) */
  protected stroke(_dt: number) {
    return 1;
  }

  /** A new random spot in the species' depth band to swim to. */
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
  }

  /** Autonomous swim AI. */
  think(w: PetWorld) {
    const dt = w.dt;
    const d = this.def;
    this.wanderTimer -= dt;
    this.sleeping = false;
    this.nightNow = w.night;
    let speed = d.speed * this.computeVigor(w.temp, w.oxygen);
    let urgency = 1;
    this.begging = false;
    this.feeding = false;
    this.rush = 0;
    this.boltT -= dt;

    if (this.hunger < 80 && w.nearestFood(this.pos, _tmp, d.diet)) {
      this.target.copy(_tmp);
      // food on the sand: hover just above it (eating reaches down), never dive into the gravel
      this.target.y = Math.max(this.target.y, w.floorAt(_tmp.x, _tmp.z) + this.model.down * 0.85 + 0.22);
      speed *= 1.5;
      urgency = 2.2;
      this.feeding = true;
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
      this.relaxed(w, dt);
      speed *= this.paceMul;
    }

    speed *= this.stroke(dt);
    // an attack or an escape is a sprint: top speed all the way, no easing in on arrival
    if (this.rush) {
      speed = this.rush * this.vigor;
      urgency = 3;
    }
    // seek
    _desired.subVectors(this.target, this.pos);
    const dist = _desired.length();
    if (dist > 0.0001) _desired.multiplyScalar(Math.min(speed, dist * (this.rush ? 8 : 1.2) + 0.1) / dist);
    // walls & floor & obstacles
    this.avoid(w, _desired, speed);
    if (d.schooling && urgency === 1 && this.fleeT <= 0 && !this.sick && this.nibT <= 0) this.flock(w, _desired, speed);
    const k = Math.min(1, d.turn * urgency * dt);
    this.vel.lerp(_desired, k);
    this.integrate(w);
  }

  /** Calm-time behaviour: fright, curiosity, species habits, night rest, idle play, else wander. */
  private relaxed(w: PetWorld, dt: number) {
    const d = this.def;
    this.paceMul = 1;
    this.idleCool -= dt;
    this.curiousCool -= dt;
    const sleepy = w.night && !this.sick && this.sleepsAtNight;
    const pl = w.player;
    this.chaseCool -= dt;
    this.nibCool -= dt;
    this.cool(dt);

    // 0. frightened: bolt away from whatever scared us
    if (this.fleeT > 0) {
      this.fleeT -= dt;
      if (this.boltT > 0) {
        // dart across the tank: a far corner away from the attacker, then another
        if (this.wanderTimer <= 0 || this.pos.distanceToSquared(this.target) < 0.5) {
          let best = -1;
          for (let i = 0; i < 6; i++) {
            this.pickWander();
            const far = this.target.distanceToSquared(this.fleeFrom);
            if (far > best) { best = far; _c1.copy(this.target); }
          }
          this.target.copy(_c1);
          this.wanderTimer = 0.9;
        }
        this.rush = this.boltSpeed;
        return;
      }
      _tmp.subVectors(this.pos, this.fleeFrom);
      _tmp.y *= 0.4;
      const l = _tmp.length() || 1;
      this.target.copy(this.pos).addScaledVector(_tmp, 2.4 / l);
      this.keepTargetInside(w);
      this.paceMul = 1.9;
      return;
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
        return;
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
        return;
      }
    }
    // 0b. species-specific life: territory, gulping air, pecking, darting…
    if (!sleepy && !this.sick && (this.chase(w, dt) || this.speciesLife(w, dt) || this.nip(w, dt))) return;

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
      return;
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
      return;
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
      return;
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
  }

  /** Something happened at (x, z) on the surface (food landed): a nearby fish may swim over and look. */
  override notice(x: number, z: number) {
    if (this.dead || this.sick || this.fleeT > 0 || this.noticeT > 0) return;
    if (Math.hypot(this.pos.x - x, this.pos.z - z) > 6) return;
    if (Math.random() > 0.6 * (this.def.curiosity ?? 1)) return;
    this.noticeT = 3 + Math.random() * 3;
    this.idleKind = "";
    this.curiousT = 0;
    this.noticeSpot.set(x + (Math.random() - 0.5) * 0.9, TANK.h - 0.7 - Math.random() * 0.7, z + (Math.random() - 0.5) * 0.6);
  }

  /** A finger tapped the front glass at `at`: a fish close to it flicks away or glances at it. */
  override tapGlass(at: Vector3, radius: number) {
    if (this.dead || this.sick || this.playerControlled || this.sleeping || this.fleeT > 0) return;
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
  override scare(from: Vector3, secs: number) {
    this.fleeT = Math.max(this.fleeT, secs);
    this.fleeFrom.copy(from);
    this.idleKind = "";
    this.curiousT = 0;
    this.chaseT = 0;
    this.interrupt();
  }

  /** fins spread while chasing: fully in a fight, partly in a game of tag */
  protected override get excitement() {
    return this.chaseT > 0 ? (this.chaseHostile ? 1 : 0.7) : 0;
  }

  /** chased: sprint away for `secs` */
  bolt(from: Vector3, secs: number, speed = 2.7) {
    this.scare(from, secs);
    this.boltT = secs;
    this.boltSpeed = speed;
    this.wanderTimer = 0;
  }

  // ------------------------------------------------------------ helpers for species
  /** nearest living pet of a species */
  protected nearestOther(w: PetWorld, species: SpeciesId, maxD: number): Pet | null {
    let best: Pet | null = null, bd = maxD * maxD;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.id !== species) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd) { bd = d2; best = o; }
    }
    return best;
  }

  /** nearest living pet of any other species */
  protected nearestRival(w: PetWorld, maxD: number): Pet | null {
    let best: Pet | null = null, bd = maxD * maxD;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.id === this.def.id) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd) { bd = d2; best = o; }
    }
    return best;
  }

  /** Start chasing `t`: a hostile chase ends in a nip, a playful one is just tag. */
  protected startChase(t: Pet, hostile: boolean, hp = 7, mood = 12) {
    this.chaseTarget = t;
    this.biteHp = hp;
    this.biteMood = mood;
    this.chaseHostile = hostile;
    this.chaseBit = false;
    this.chaseT = 3 + Math.random() * 2.5;
    this.chaseCool = 14 + Math.random() * 12;
    // the other one makes a run for it (a little slower in a game of tag)
    if (t instanceof Fish) t.bolt(this.pos, this.chaseT, hostile ? 2.7 : 2);
  }

  /**
   * A fin nipper (tiger barbs) picks on a fish it stresses (see config/species/interactions.ts) that swims close: it chases it
   * and bites once. A gang of fewer than five is twice as quick to start trouble. True when it set off after someone.
   */
  private nip(w: PetWorld, dt: number): boolean {
    const n = this.def.nips;
    if (!n || this.chaseCool > 0) return false;
    let own = 0;
    for (const o of w.fish) if (o.def.id === this.def.id && !o.dead) own++;
    if (Math.random() > dt * n.rate * (own < 5 ? 2 : 1)) return false;
    const mine = { [this.def.id]: own } as Record<SpeciesId, number>;
    let victim: Pet | null = null, bd = 2.6 * 2.6;
    for (const o of w.fish) {
      if (o === this || o.dead || o.def.kind !== "fish" || o.def.id === this.def.id) continue;
      const d2 = o.pos.distanceToSquared(this.pos);
      if (d2 < bd && stressFrom(this.def.id, o.def, mine) > 0.2) { bd = d2; victim = o; }
    }
    if (!victim) {
      this.chaseCool = 4 + Math.random() * 4; // nobody worth the trouble: look again in a few seconds
      return false;
    }
    this.startChase(victim, true, n.dmg, n.mood);
    return true;
  }

  /** An ongoing chase (hostile bettas, playful guppies). True while it is chasing. */
  private chase(w: PetWorld, dt: number): boolean {
    if (this.chaseT <= 0) return false;
    const t = this.chaseTarget;
    if (!t || t.dead || !w.fish.includes(t)) {
      this.chaseT = 0;
      return false;
    }
    this.chaseT -= dt;
    this.target.copy(t.pos);
    this.paceMul = 1.6;
    this.rush = this.chaseHostile ? 3.2 : 2.4;
    if (this.chaseHostile && !this.chaseBit && this.pos.distanceTo(t.pos) < this.radius + t.radius * 0.5 + 0.3) {
      // the bite: the victim bolts, and any schooling fish nearby scatter too
      if (t instanceof Fish) t.bolt(this.pos, 1.8);
      // ...fin damage and stress, like a real betta (once per chase; it keeps after them a moment)
      t.health = Math.max(0, t.health - this.biteHp);
      t.happiness = Math.max(0, t.happiness - this.biteMood);
      for (const o of w.fish) if (o !== this && o !== t && o.def.schooling && o.pos.distanceToSquared(t.pos) < 1.8 * 1.8) o.scare(this.pos, 1.6);
      w.puff(this.pos.x, this.pos.y, this.pos.z);
      this.chaseBit = true;
      this.chaseT = Math.min(this.chaseT, 1.4);
    }
    return true;
  }

  /** A fast fish (the player's) swooping close startles this one. `rate` is the chance per second. */
  protected startledBy(w: PetWorld, dt: number, rate: number, secs: number): boolean {
    const pl = w.player;
    if (pl && pl !== this && pl.vel.lengthSq() > 1.8 * 1.8 && pl.pos.distanceToSquared(this.pos) < 1.6 * 1.6 && Math.random() < dt * rate) {
      this.scare(pl.pos, secs);
      return true;
    }
    return false;
  }

  /**
   * Nibbling a plant: swim to it, hover about 6 s and take a bite every 0.8 s. `floatOnly` = duckweed only.
   * Returns true while it is busy (it set the swim target).
   */
  protected nibbleRoutine(w: PetWorld, dt: number, floatOnly: boolean, coolMin: number, coolSpan: number): boolean {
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
  private flock(w: PetWorld, desired: Vector3, speed: number) {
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
  private hideSpot(w: PetWorld, out: Vector3): boolean {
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

  /** Keep a swim target inside the water, off the glass and floor. */
  protected keepTargetInside(w: PetWorld) {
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
}
