// Shrimp and snails: pets that crawl on the gravel and the glass instead of swimming.
//   floor  - walking on the gravel (grazing, looking for food)
//   front / back - stuck to the front or back glass, scraping up algae
//   swim   - a short shrimp swim (or the plop down to the gravel after being dropped in)
//   wall / deck - on a day out to a Basking Platform: up the end glass beside it, then wandering on its deck
// They share the Pet stats (hunger, happiness, sickness) so the rest of the game needs no special cases.
// Shrimp and Snail (species/) add what differs between the two.
import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { TANK } from "../../config";
import { floorHeight } from "../../scene/stage";
import type { FishSave } from "../../save";
import { Pet } from "./pet";
import { type BaskDeck, hollowCollide, type PetWorld } from "./world";

export type CrawlMode = "floor" | "front" | "back" | "swim" | "wall" | "deck";
type Task = "wander" | "food" | "graze" | "climb" | "descend" | "tuck" | "bask";

/** feet rest this far off the glass */
const SKIN = 0.02;
// the glass the crawlers climb (read live: the tank size can change without a reload)
const frontZ = () => TANK.d / 2 - SKIN;
const backZ = () => -TANK.d / 2 + SKIN;
const PI = Math.PI;

const _f = new Vector3();
const _n = new Vector3();
const _x = new Vector3();
const _t = new Vector3();
const _d = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler(0, 0, 0, "YXZ");
const _deck: BaskDeck = { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 };

const wrap = (a: number) => (a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export abstract class Critter extends Pet {
  mode: CrawlMode = "floor";
  /** floor: heading about Y (0 = +Z). glass: angle in the glass plane (0 = +X, π/2 = up) */
  hd = Math.random() * PI * 2;
  private goal = new Vector3();
  private task: Task = "wander";
  private rest = 0;
  private stay = 0;
  private swimLeft = 0;
  private scan = 0;
  private stuck = 0;
  private moveAmt = 0;
  /** seconds left alarmed after a tap on the glass nearby */
  private alarmT = 0;
  private swimAmt = 0;
  /** the world as last seen (pickGoal runs outside think) */
  private pw: PetWorld | null = null;
  /** the Basking Platform it is heading for / is on, which side of the deck (z) it climbs by, and seconds left on the deck */
  private deck: BaskDeck = { x0: 0, z0: 0, dir: 1, y: 0, len: 1, hw: 0.5 };
  private baskSign = 1;
  private baskLeft = 0;
  private wallUp = true;
  private base: { scale: number; length: number; total: number; noseZ: number; radius: number; up: number; down: number };

  constructor(s: FishSave) {
    super(s);
    const m = this.model;
    this.base = { scale: m.root.scale.x, length: m.length, total: m.total, noseZ: m.noseZ, radius: m.radius, up: m.up, down: m.down };
  }

  protected place() {
    this.applyGrow();
    // where was it? (saves only keep x / y / z)
    const floor = floorHeight(this.pos.x, this.pos.z);
    if (this.pos.y > floor + 0.45) {
      if (this.pos.z > frontZ() - 0.25) this.mode = "front";
      else if (this.pos.z < backZ() + 0.25) this.mode = "back";
      else this.mode = "swim"; // dropped in from the top: plops to the gravel
    }
    if (this.mode === "swim") this.swimLeft = 0;
    this.hd = this.mode === "front" || this.mode === "back" ? PI / 2 : this.hd;
    this.clampToTank();
    this.pickGoal();
    this.model.root.quaternion.identity();
    this.orient(1, null);
  }

  /** crawlers only bump into others on the same surface (gravel, front glass, back glass, open water) */
  override get surface(): string {
    return this.mode;
  }
  /** pulls into its shell to sleep (snails) */
  protected get withdraws() {
    return false;
  }

  /** put back in the tank from the top: plops down to the gravel */
  dropIn(x: number, z: number) {
    this.mode = "swim";
    this.swimLeft = 0;
    this.pos.set(x, TANK.h - 0.2, z);
    this.vel.set(0, 0, 0);
    this.clampToTank();
    this.pos.y = TANK.h - 0.2;
    this.pickGoal();
  }

  // ------------------------------------------------------------ size
  private applyGrow() {
    const g = this.grow, b = this.base, m = this.model;
    m.root.scale.setScalar(b.scale * g);
    m.length = b.length * g;
    m.total = b.total * g;
    m.noseZ = b.noseZ * g;
    m.radius = b.radius * g;
    m.up = b.up * g;
    m.down = b.down * g;
  }

  protected override get excitement() {
    return this.alarmT > 0 ? 1 : 0;
  }
  /** a tap on the glass close by: crabs raise their claws, snails duck into their shells */
  override tapGlass(at: Vector3, radius: number) {
    if (!this.dead && !this.playerControlled && this.pos.distanceTo(at) < radius) this.alarmT = 2.5;
  }

  /** babies grow up in about three minutes; legs and feelers move */
  override tick(dt: number) {
    if (this.grow < 1) {
      this.grow = Math.min(1, this.grow + dt / 180);
      this.applyGrow();
    }
    const c = this.def.crawl!;
    const sp = this.vel.length();
    this.moveAmt += ((sp > 0.005 ? Math.min(1, sp / (c.speed * 1.6)) : 0) - this.moveAmt) * Math.min(1, dt * 5);
    this.swimAmt += ((this.mode === "swim" ? 1 : 0) - this.swimAmt) * Math.min(1, dt * 4);
    // asleep: feelers and legs barely stir
    // snails withdraw into their shell to sleep
    // ...and part way when ill or stressed, or for a moment when alarmed
    this.alarmT = Math.max(0, this.alarmT - dt);
    const tuck = Math.max(this.sleep, 0.55 * this.model.uniforms.uClamp.value, 0.8 * this.model.uniforms.uFlare.value);
    this.model.animate?.(dt * (1 - 0.75 * this.sleep), this.moveAmt, this.swimAmt, this.withdraws ? tuck : 0);
  }

  override get wallMargin() {
    return Math.max(0.2, this.model.length * 0.5);
  }

  // ------------------------------------------------------------ placement
  private floorAt(w: PetWorld | null, x: number, z: number) {
    return w ? w.floorAt(x, z) : floorHeight(x, z);
  }

  /** x of the end glass the deck hangs on (feet rest on it) */
  private glassX() {
    return -this.deck.dir * (TANK.w / 2 - SKIN);
  }

  override clampToTank(w?: PetWorld) {
    const p = this.pos;
    const m = this.wallMargin;
    if (this.mode !== "wall" && this.mode !== "deck") p.x = MathUtils.clamp(p.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    const edge = TANK.d / 2 - m;
    const fl = this.floorAt(w ?? null, p.x, p.z);
    switch (this.mode) {
      case "floor":
        p.z = MathUtils.clamp(p.z, -edge, edge);
        p.y = this.floorAt(w ?? null, p.x, p.z) + 0.01;
        break;
      case "front":
        p.z = frontZ();
        p.y = MathUtils.clamp(p.y, fl + 0.02, TANK.h - 0.6);
        break;
      case "back":
        p.z = backZ();
        p.y = MathUtils.clamp(p.y, fl + 0.02, TANK.h - 0.6);
        break;
      case "wall":
        p.x = this.glassX();
        p.z = MathUtils.clamp(p.z, -edge, edge);
        p.y = MathUtils.clamp(p.y, fl + 0.02, Math.max(TANK.h - 0.3, this.deck.y + 0.03)); // high enough to step onto the deck
        break;
      case "deck":
        p.y = this.deck.y + 0.01;
        break;
      default:
        p.z = MathUtils.clamp(p.z, -edge, edge);
        p.y = MathUtils.clamp(p.y, this.floorAt(w ?? null, p.x, p.z) + 0.01, TANK.h - 0.35);
    }
  }

  /** hard push out of decor and plants standing on the gravel */
  private collide(w: PetWorld) {
    if (this.mode === "front" || this.mode === "back" || this.mode === "wall" || this.mode === "deck") return;
    const p = this.pos;
    for (const o of w.obstacles) {
      if (this.mode === "swim" && p.y > TANK.sand + o.h + 0.1) continue;
      if (o.walk && this.mode === "floor") continue; // crawls up over it (the floor rises under it)
      if (o.hollow && hollowCollide(o, p, this.model.length * 0.3)) continue;
      const dx = p.x - o.x, dz = p.z - o.z;
      const rr = o.r + this.model.length * 0.3;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const dd = Math.sqrt(d2) || 0.001;
        p.x = o.x + (dx / dd) * rr;
        p.z = o.z + (dz / dd) * rr;
        this.stuck += 0.05;
      }
    }
  }

  // ------------------------------------------------------------ orientation: feet on the surface
  private orient(dt: number, w: PetWorld | null) {
    const p = this.pos;
    if (this.mode === "wall") {
      // on the end glass: the back faces into the tank, the head points the way it is going (up, down or along)
      _n.set(this.deck.dir, 0, 0);
      _f.set(0, Math.sin(this.hd), Math.cos(this.hd));
    } else if (this.mode === "floor" || this.mode === "swim" || this.mode === "deck") {
      if (this.mode === "swim" || this.mode === "deck") {
        _n.set(0, 1, 0);
      } else {
        // lean with the slope of the gravel
        const e = 0.15;
        const h = (x: number, z: number) => this.floorAt(w, x, z);
        _n.set(-(h(p.x + e, p.z) - h(p.x - e, p.z)) / (2 * e), 1, -(h(p.x, p.z + e) - h(p.x, p.z - e)) / (2 * e)).normalize();
      }
      _f.set(Math.sin(this.hd), 0, Math.cos(this.hd));
    } else {
      // on the glass: the back faces into the tank, the foot is on the glass (you see the underside from the front)
      _n.set(0, 0, this.mode === "front" ? -1 : 1);
      _f.set(Math.cos(this.hd), Math.sin(this.hd), 0);
    }
    _f.addScaledVector(_n, -_f.dot(_n)).normalize();
    _x.crossVectors(_n, _f);
    _m.makeBasis(_x, _n, _f);
    _q.setFromRotationMatrix(_m);
    if (dt >= 1) this.model.root.quaternion.copy(_q);
    else this.model.root.quaternion.slerp(_q, Math.min(1, dt * 7));
  }

  // ------------------------------------------------------------ goals
  private pickGoal(allowHop = true) {
    const c = this.def.crawl!;
    const edge = TANK.d / 2 - this.wallMargin;
    if (this.mode !== "floor") return;
    const w = this.pw;
    // a day out: up the end glass onto a Basking Platform
    if (allowHop && c.bask && w && !w.night && this.hunger > 60 && Math.random() < 0.12 && w.baskingDeck(this.pos, this.deck)) {
      this.baskSign = this.deck.z0 > 0 ? -1 : 1;
      this.goal.set(this.glassX() + this.deck.dir * this.wallMargin, 0, MathUtils.clamp(this.deck.z0 + this.baskSign * (this.deck.hw + 0.12), -edge, edge));
      this.task = "bask";
      this.stuck = 0;
      return;
    }
    const r = Math.random();
    if (r < c.climb) {
      // walk to the front or back glass and climb it
      const wall = Math.random() < 0.7 ? 1 : -1;
      this.goal.set(rand(-TANK.w / 2 + 0.6, TANK.w / 2 - 0.6), 0, wall * edge);
      this.task = "climb";
    } else if (allowHop && r < c.climb + c.hop) {
      // a short swim
      this.mode = "swim";
      this.swimLeft = rand(2, 5);
      this.goal.set(rand(-TANK.w / 2 + 0.8, TANK.w / 2 - 0.8), rand(TANK.sand + 0.8, TANK.h * 0.7), rand(-edge, edge));
      this.task = "wander";
    } else {
      this.goal.set(rand(-TANK.w / 2 + 0.5, TANK.w / 2 - 0.5), 0, rand(-edge, edge));
      this.task = "wander";
    }
    this.stuck = 0;
  }

  /** Somewhere quiet on the gravel for the night: at the foot of the nearest plant or beside decor, else a back corner. */
  private tuckSpot(w: PetWorld, out: Vector3) {
    const p = this.pos;
    let bd = 1e9;
    const a = Math.random() * PI * 2;
    if (w.nearestPlant(p, _t)) {
      out.set(_t.x + Math.sin(a) * 0.25, 0, _t.z + Math.cos(a) * 0.25);
      bd = (_t.x - p.x) ** 2 + (_t.z - p.z) ** 2;
    }
    for (const o of w.obstacles) {
      const d2 = (o.x - p.x) ** 2 + (o.z - p.z) ** 2;
      if (d2 >= bd) continue;
      bd = d2;
      // snug against the side facing us
      const l = Math.sqrt(d2) || 1, r = o.r + this.model.length * 0.3 + 0.06;
      out.set(o.x + ((p.x - o.x) / l) * r, 0, o.z + ((p.z - o.z) / l) * r);
    }
    if (bd === 1e9) {
      const m = this.wallMargin + 0.1;
      out.set(Math.sign(p.x || 1) * (TANK.w / 2 - m - Math.random() * 0.4), 0, -(TANK.d / 2 - m));
    }
    const m = this.wallMargin;
    out.x = MathUtils.clamp(out.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    out.z = MathUtils.clamp(out.z, -TANK.d / 2 + m, TANK.d / 2 - m);
  }

  private glassGoal(w: PetWorld) {
    const wall: 1 | -1 = this.mode === "front" ? 1 : -1;
    const z = wall > 0 ? frontZ() : backZ();
    if (this.def.crawl!.climb > 0 && w.algaeNear(this.pos, _t, wall)) {
      this.goal.set(_t.x, _t.y, z);
      this.task = "graze";
    } else {
      this.goal.set(rand(-TANK.w / 2 + 0.6, TANK.w / 2 - 0.6), rand(TANK.sand + 0.6, TANK.h * 0.75), z);
      this.task = "wander";
    }
  }

  private land() {
    this.mode = "floor";
    this.task = "wander";
    this.pickGoal(false); // just landed: no hopping right away
    this.rest = rand(0.4, 1.2);
  }

  // ------------------------------------------------------------ autonomous behaviour
  override think(w: PetWorld) {
    const dt = w.dt;
    this.pw = w;
    const c = this.def.crawl!;
    this.begging = false;
    this.sleeping = false;
    const vig = this.computeVigor(w.temp, w.oxygen);
    this.scan -= dt;
    // night (9 PM-7 AM): off the glass, no swimming about, slow down and tuck in somewhere quiet. Only real hunger wakes them.
    const night = w.night && !this.sick;
    const hungry = night ? 40 : 75;

    if (this.mode === "swim") {
      if (night && this.task !== "food") this.swimLeft = Math.min(this.swimLeft, 0); // drift back down
      this.thinkSwim(w, vig);
      return;
    }
    if (this.rest > 0) {
      this.rest -= dt;
      this.vel.multiplyScalar(0.8);
      this.sleeping = this.task === "tuck";
      this.orient(dt, w);
      return;
    }
    const speed = c.speed * vig * (night ? 0.5 : 1);
    const turn = c.turn * (0.5 + 0.5 * vig);
    if (night && this.task !== "food") {
      if (this.mode !== "floor") this.stay = 0; // climb down off the glass
      else if (this.task !== "tuck") {
        this.tuckSpot(w, this.goal);
        this.task = "tuck";
        this.stuck = 0;
      }
    } else if (!night && this.task === "tuck") {
      // morning: up and about
      this.task = "wander";
      this.pickGoal();
    }

    // hungry: head for food on the gravel (or swim up to floating food, shrimp)
    if (this.scan <= 0) {
      this.scan = 0.6;
      if (this.hunger < hungry && w.nearestSettled(this.pos, _t)) {
        if (this.mode === "floor") {
          this.goal.set(_t.x, 0, _t.z);
          this.task = "food";
        } else if (this.mode === "wall" || this.mode === "deck") this.baskLeft = 0; // off the platform
        else this.stay = 0; // glass: go down
      } else if (!night && this.hunger < 65 && c.hop > 0 && this.mode === "floor" && w.nearestFood(this.pos, _t) && this.pos.distanceTo(_t) < 3.5) {
        this.mode = "swim";
        this.swimLeft = 4;
        this.goal.copy(_t);
        this.task = "food";
      } else if (this.task === "food") {
        this.task = "wander";
        this.rest = rand(0.3, 1);
      }
    }

    if (this.mode === "wall" || this.mode === "deck") {
      // the platform is gone (or moved to another glass), or it is night / mealtime: leave
      if (!w.baskingDeck(this.pos, _deck) || _deck.dir !== this.deck.dir || Math.abs(_deck.z0 - this.deck.z0) > 0.3) { this.mode = "swim"; this.swimLeft = 0; this.task = "wander"; return; }
      this.deck.y = _deck.y;
      if (night || this.hunger < 50) this.baskLeft = 0;
      if (this.mode === "wall") this.walkWall(w, speed, turn);
      else this.walkDeck(w, speed, turn);
    } else if (this.mode === "floor") this.walkFloor(w, speed, turn);
    else this.walkGlass(w, speed, turn);
    this.collide(w);
    this.clampToTank(w);
    this.orient(dt, w);
  }

  private walkFloor(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos;
    const dx = this.goal.x - p.x, dz = this.goal.z - p.z;
    const dist = Math.hypot(dx, dz);
    const arrived = this.task === "climb" ? dist < 0.12 : dist < 0.1;
    if (arrived) {
      if (this.task === "climb") {
        // up the glass
        this.mode = this.goal.z > 0 ? "front" : "back";
        this.hd = PI / 2;
        this.stay = rand(10, 24);
        this.glassGoal(w);
      } else if (this.task === "bask") {
        // at the foot of the end glass beside the deck: up it goes
        this.mode = "wall";
        this.wallUp = true;
        this.baskLeft = rand(25, 50);
        this.hd = PI / 2;
        this.pos.x = this.glassX();
        this.task = "wander";
      } else if (this.task === "tuck") {
        this.rest = rand(8, 16); // asleep in its spot (it may shuffle a little in between)
        this.goal.x += rand(-0.08, 0.08);
        this.goal.z += rand(-0.08, 0.08);
      } else {
        this.rest = this.task === "food" ? 0.6 : rand(0.8, 3); // munch the food / graze the gravel
        this.pickGoal();
      }
      this.vel.set(0, 0, 0);
      return;
    }
    const want = Math.atan2(dx, dz);
    const diff = wrap(want - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * Math.max(0, Math.cos(diff)) * Math.min(1, dist / 0.2 + 0.25);
    this.vel.set(Math.sin(this.hd) * v, 0, Math.cos(this.hd) * v);
    p.addScaledVector(this.vel, dt);
    this.stuck += dt * (v < speed * 0.2 ? 0.5 : 0);
    if (this.stuck > 2.5) {
      this.stuck = 0;
      this.pickGoal();
    }
  }

  /** Up (or down) the end glass beside the deck, then on or off the deck's edge. */
  private walkWall(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos, d = this.deck;
    if (this.baskLeft <= 0) this.wallUp = false;
    const zEdge = MathUtils.clamp(d.z0 + this.baskSign * (d.hw + 0.12), -TANK.d / 2 + 0.3, TANK.d / 2 - 0.3);
    const ty = this.wallUp ? d.y : this.floorAt(w, p.x, p.z) + 0.01;
    const dz = zEdge - p.z, dy = ty - p.y;
    const dist = Math.hypot(dz, dy);
    if (this.wallUp ? dist < 0.08 : p.y <= ty + 0.08) {
      if (this.wallUp) {
        // step off the glass onto the deck's side edge
        this.mode = "deck";
        p.x = d.x0 + d.dir * 0.25;
        p.z = d.z0 + this.baskSign * (d.hw - 0.12);
        p.y = d.y + 0.01;
        this.hd = d.dir > 0 ? PI / 2 : -PI / 2; // heading into the tank
        this.goal.set(p.x + d.dir * 0.4, p.y, d.z0);
        this.rest = rand(0.5, 1.5);
      } else {
        this.mode = "floor";
        this.hd = d.dir > 0 ? PI / 2 : -PI / 2; // heading into the tank
        this.task = "wander";
        this.pickGoal(false);
        this.rest = rand(0.5, 1.5);
      }
      this.vel.set(0, 0, 0);
      return;
    }
    const want = Math.atan2(dy, dz);
    const diff = wrap(want - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * 1.5 * Math.max(0, Math.cos(diff)) * Math.min(1, dist / 0.2 + 0.25);
    this.vel.set(0, Math.sin(this.hd) * v, Math.cos(this.hd) * v);
    p.y += this.vel.y * dt;
    p.z += this.vel.z * dt;
  }

  /** Wandering about on the deck, resting here and there, until it is time to go back down. */
  private walkDeck(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos, d = this.deck;
    this.baskLeft -= dt;
    const inside = d.hw - 0.12;
    // time to go (or night): head for the edge it came up by, then down the glass
    if (this.baskLeft <= 0) {
      this.goal.set(d.x0 + d.dir * 0.25, p.y, d.z0 + this.baskSign * inside);
      const left = Math.hypot(this.goal.x - p.x, this.goal.z - p.z);
      if (left < 0.1) {
        this.mode = "wall";
        this.wallUp = false;
        this.hd = -PI / 2;
        p.x = this.glassX();
        p.z = d.z0 + this.baskSign * (d.hw + 0.12);
        this.vel.set(0, 0, 0);
        return;
      }
    } else if (Math.hypot(this.goal.x - p.x, this.goal.z - p.z) < 0.1) {
      this.rest = rand(2, 7);
      this.goal.set(d.x0 + d.dir * rand(0.3, d.len - 0.3), p.y, d.z0 + rand(-inside, inside));
      this.vel.set(0, 0, 0);
      return;
    }
    const dx = this.goal.x - p.x, dz = this.goal.z - p.z;
    const dist = Math.hypot(dx, dz);
    const diff = wrap(Math.atan2(dx, dz) - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * Math.max(0, Math.cos(diff)) * Math.min(1, dist / 0.2 + 0.25);
    this.vel.set(Math.sin(this.hd) * v, 0, Math.cos(this.hd) * v);
    p.addScaledVector(this.vel, dt);
    // stay on the turf
    p.x = MathUtils.clamp(p.x, Math.min(d.x0 + d.dir * 0.12, d.x0 + d.dir * (d.len - 0.15)), Math.max(d.x0 + d.dir * 0.12, d.x0 + d.dir * (d.len - 0.15)));
    p.z = MathUtils.clamp(p.z, d.z0 - inside, d.z0 + inside);
  }

  private walkGlass(w: PetWorld, speed: number, turn: number) {
    const dt = w.dt, p = this.pos;
    const front = this.mode === "front";
    this.stay -= dt;
    const dx = this.goal.x - p.x, dy = this.goal.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (this.task !== "descend" && this.stay <= 0) {
      this.task = "descend";
      this.goal.set(p.x, 0, front ? frontZ() : backZ());
    }
    if (this.task === "descend") {
      this.goal.y = this.floorAt(w, p.x, p.z) + 0.01;
      if (p.y <= this.goal.y + 0.1) {
        // back onto the gravel, heading into the tank
        this.mode = "floor";
        this.hd = front ? PI : 0;
        this.task = "wander";
        this.pickGoal();
        this.rest = rand(0.3, 1);
        return;
      }
    } else if (dist < 0.1) {
      if (this.task === "graze" && w.graze(p, 0.4)) {
        this.hunger = Math.min(100, this.hunger + 6);
        this.rest = 1.2; // munch
      } else this.rest = rand(0.5, 2);
      this.glassGoal(w);
      this.vel.set(0, 0, 0);
      return;
    }
    const want = Math.atan2(this.goal.y - p.y, this.goal.x - p.x);
    const diff = wrap(want - this.hd);
    this.hd += MathUtils.clamp(diff, -turn * dt, turn * dt);
    const v = speed * Math.max(0, Math.cos(diff)) * Math.min(1, Math.hypot(this.goal.x - p.x, this.goal.y - p.y) / 0.2 + 0.25);
    this.vel.set(Math.cos(this.hd) * v, Math.sin(this.hd) * v, 0);
    p.x += this.vel.x * dt;
    p.y += this.vel.y * dt;
  }

  private thinkSwim(w: PetWorld, vig: number) {
    const dt = w.dt, d = this.def, p = this.pos;
    this.swimLeft -= dt;
    const floor = this.floorAt(w, p.x, p.z);
    const canSwim = d.crawl!.hop > 0;
    let speed = d.speed * vig;
    if (!canSwim || this.swimLeft <= 0) {
      // drift down to the gravel, still heading the way it was going
      if (p.y <= floor + 0.04) {
        this.vel.set(0, 0, 0);
        this.land();
        return;
      }
      _d.set(Math.sin(this.hd) * speed * 0.25, -0.55, Math.cos(this.hd) * speed * 0.25);
    } else {
      if (this.task === "food") {
        if (this.hunger > 90 || !w.nearestFood(p, _t)) this.swimLeft = Math.min(this.swimLeft, 0.5);
        else this.goal.copy(_t);
        speed *= 1.5;
      }
      _d.subVectors(this.goal, p);
      const dist = _d.length();
      if (dist < 0.2 && this.task !== "food") {
        this.goal.set(rand(-TANK.w / 2 + 0.8, TANK.w / 2 - 0.8), rand(TANK.sand + 0.8, TANK.h * 0.7), rand(-TANK.d / 2 + 0.5, TANK.d / 2 - 0.5));
      }
      if (dist > 1e-4) _d.multiplyScalar(Math.min(speed, dist * 1.2 + 0.1) / dist);
      this.avoid(w, _d, speed);
    }
    this.vel.lerp(_d, Math.min(1, 3 * dt));
    if (Math.hypot(this.vel.x, this.vel.z) > 0.03) this.hd = Math.atan2(this.vel.x, this.vel.z);
    this.integrate(w); // moves, collides, faces its heading
    this.collide(w);
  }

  // ------------------------------------------------------------ player control (big shrimp & snails)
  /** `boost` is the speed multiplier (1 normally, more while boosting) */
  override povCrawl(moveY: number, yaw: number, pitch: number, boost: number, w: PetWorld) {
    const dt = w.dt, c = this.def.crawl!, p = this.pos;
    const vig = this.computeVigor(w.temp, w.oxygen);
    this.rest = 0;
    const boosting = boost > 1;
    if (this.mode === "wall" || this.mode === "deck") {
      // taken over mid-trip: drop down to the gravel
      this.mode = "floor";
      p.y = this.floorAt(w, p.x, p.z);
      this.vel.set(0, 0, 0);
    }
    const mv = Math.max(-0.4, moveY);
    const onGlass = this.mode === "front" || this.mode === "back";
    if (onGlass && c.climb > 0 && !boosting) {
      // crawling on the glass: steer in the plane of the glass (turn = sideways, look up/down or turn round = up/down)
      const front = this.mode === "front";
      this.hd = front ? PI / 2 - yaw : yaw - PI / 2;
      const sp = c.speed * 2.4 * vig * boost;
      _d.set(Math.cos(this.hd) * sp * mv, Math.sin(this.hd) * sp * mv, 0);
      this.vel.lerp(_d, Math.min(1, dt * 5));
      p.x += this.vel.x * dt;
      p.y += this.vel.y * dt;
      if (p.y <= this.floorAt(w, p.x, p.z) + 0.05 && this.vel.y < 0) {
        // back down onto the gravel
        this.mode = "floor";
        this.vel.set(0, 0, 0);
        p.z += front ? -0.05 : 0.05;
      }
      this.clampToTank(w);
      this.orient(dt, w);
      return;
    }
    if (onGlass) {
      this.mode = "floor"; // peel off the glass
      p.y = this.floorAt(w, p.x, p.z);
    }
    // walk into the front or back glass and keep going: up the wall
    if (this.mode === "floor" && c.climb > 0 && mv > 0.1) {
      const edge = TANK.d / 2 - this.wallMargin;
      if (p.z >= edge - 0.03 && Math.cos(yaw) > 0.3) this.mode = "front";
      else if (p.z <= -edge + 0.03 && Math.cos(yaw) < -0.3) this.mode = "back";
      if (this.mode === "front" || this.mode === "back") {
        this.vel.set(0, 0, 0);
        this.clampToTank(w);
        this.orient(dt, w);
        return;
      }
    }
    // shrimp: push forward while looking up, or flick the tail (boost), to swim
    if (c.hop > 0 && this.mode === "floor" && (boosting || (moveY > 0.2 && pitch > 0.3))) this.mode = "swim";
    if (this.mode === "swim") {
      _f.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const sp = Math.max(0.9, this.def.speed * 1.8) * vig * boost;
      _d.copy(_f).multiplyScalar(sp * mv);
      if (!(mv > 0.1 && pitch > -0.2)) _d.y -= 0.5; // sink when not paddling up
      this.vel.lerp(_d, Math.min(1, dt * (boosting ? 6 : 3)));
      this.integrate(w);
      this.collide(w);
      _e.set(-pitch * 0.8, yaw, 0);
      _q.setFromEuler(_e);
      this.model.root.quaternion.slerp(_q, Math.min(1, dt * 8));
      this.hd = yaw;
      if (p.y <= this.floorAt(w, p.x, p.z) + 0.04 && this.vel.y <= 0.05) {
        this.mode = "floor";
        this.vel.y = 0;
      }
      return;
    }
    this.hd = yaw;
    // snails plod; shrimp scuttle
    const sp = (c.hop > 0 ? Math.max(0.4, c.speed * 3.2) : c.speed * 2.4) * vig * boost;
    _d.set(Math.sin(yaw) * sp * mv, 0, Math.cos(yaw) * sp * mv);
    this.vel.lerp(_d, Math.min(1, dt * 5));
    p.addScaledVector(this.vel, dt);
    this.collide(w);
    this.clampToTank(w);
    this.orient(dt, w);
  }
}
