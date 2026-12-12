// African dwarf frog: swims like a fish as far as the game is concerned, but kicks and glides, is nocturnal
// (busy at night, dozing by day), noses along the gravel for food, and kicks up to the surface to gulp air.
// Now and then it hauls out onto a Basking Platform: up the ramp, a rest on the deck, and back into the water.
import { MathUtils, Vector3 } from "three";
import { TANK } from "../../../config";
import { Fish } from "../fish";
import type { PetWorld } from "../world";

const _spot = new Vector3();
const _path: Vector3[] = [];

export class DwarfFrog extends Fish {
  /** perks up at feeding time (see the rig for how it shows) */
  protected override get excitement() {
    return this.begging || this.feeding ? 1 : 0;
  }

  /** seconds left resting on the bottom or floating at the surface (still, legs relaxed) */
  private restT = 0;
  /** a rest to start once it reaches its spot */
  private restPending = 0;
  /** nose-down foraging along the gravel (seconds left), and the wait before the next one */
  private sniffT = 0;
  private sniffCool = 10 + Math.random() * 20;
  /** position in its kick cycle, 0..1 (a strong push, a long glide, then the legs draw up) */
  private kickP = 0;
  /** coming up for air */
  private surfaceT = 0;
  private surfaceCool = 20 + Math.random() * 30;
  private gulped = false;
  private gulpSpot = new Vector3();
  /** hauled out on a basking platform: bStep is the point of the way up it is heading for, bPhase 4 = resting on the deck */
  private basking = false;
  private bPhase = 0;
  private bStep = 0;
  private w: PetWorld | null = null;

  /** nocturnal: it never "sleeps" at night */
  protected override get sleepsAtNight() {
    return false;
  }
  /** its legs barely ripple like fins */
  protected override get finAmp() {
    return 0.2;
  }
  protected override cool(dt: number) {
    this.surfaceCool -= dt;
  }
  protected override interrupt() {
    this.surfaceT = 0;
  }

  /** on the ramp or the deck the body rises above the water line */
  protected override get surfaceReach() {
    return this.basking && this.bStep >= 1 ? 0.6 : 0;
  }

  override think(w: PetWorld) {
    this.w = w;
    if (this.basking) this.hauloutStep(w);
    super.think(w);
  }

  /** Haul out onto the basking platform: swim to the foot of the ramp, walk up it and settle on the deck. */
  private hauloutStep(w: PetWorld) {
    if (this.playerControlled || this.dead || !w.baskingSpot(this.pos, _spot, _path)) { this.endBask(); return; }
    const last = _path.length; // the deck's middle comes after the ramp
    const goal = this.bStep >= last ? _spot : _path[this.bStep];
    const y = goal.y + this.model.down;
    this.wanderTimer = 90; // don't wander off mid-haul-out
    this.target.set(goal.x, y, goal.z);
    if (this.bStep >= last) {
      if (this.bPhase < 4 && Math.hypot(this.pos.x - goal.x, this.pos.z - goal.z) < 0.15) { this.bPhase = 4; this.restT = this.restPending; this.restPending = 0; }
      if (this.bPhase === 4) this.pos.y += (y - this.pos.y) * Math.min(1, w.dt * 4); // settle onto the deck
    } else if (Math.hypot(this.pos.x - goal.x, this.pos.z - goal.z) < 0.18 && Math.abs(this.pos.y - y) < 0.25) {
      this.bStep++;
    }
  }

  private endBask() {
    this.basking = false;
    this.bPhase = 0;
    this.bStep = 0;
    this.restT = 0;
    this.restPending = 0;
    this.wanderTimer = 0;
  }

  override pickWander() {
    if (this.basking && this.bPhase > 0) return; // mid haul-out: keep going (hauloutStep gives up if the platform goes)
    super.pickWander();
    if (this.playerControlled) return;
    this.basking = false;
    this.bPhase = 0;
    // with a basking platform in the tank, now and then it hauls out for a rest
    if (Math.random() < 0.12 && this.w && this.w.baskingSpot(this.pos, _spot, _path)) {
      this.basking = true;
      this.bPhase = 1;
      this.bStep = 0;
      this.restPending = MathUtils.randFloat(15, 35); // the rest starts once it is up on the deck
      this.restT = 0;
      this.wanderTimer = 90;
      return;
    }
    // frogs spend a lot of time doing nothing: resting on the gravel, or hanging at the surface ("zen")
    const floor = TANK.sand + this.model.down + 0.2;
    const top = TANK.h - this.model.up - 0.15;
    const r = Math.random();
    // nocturnal: by day it mostly dozes (a rest 65% of the time), at night it is busy (15%)
    const rest = this.nightNow ? 0.15 : 0.65;
    if (r < rest) { this.target.y = floor; this.restPending = MathUtils.randFloat(6, 16); this.wanderTimer = 30; }
    else if (r < rest + 0.1) { this.target.y = top; this.restPending = MathUtils.randFloat(5, 10); this.wanderTimer = 30; }
  }

  /** kicks and glides: a strong push, then a long drift (and still while resting) */
  protected override stroke(dt: number) {
    if (this.restPending > 0 && !this.basking && this.pos.distanceTo(this.target) < 0.4) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    if (this.restT > 0) {
      this.restT -= dt;
      if (this.restT <= 0 && this.basking) this.endBask();
      return 0.04;
    }
    this.kickP = (this.kickP + dt * 0.7) % 1;
    const p = this.kickP;
    return p < 0.16 ? 0.1 + 2.4 * Math.sin((p / 0.16) * Math.PI) : 0.08;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.basking) return false; // on its way to (or resting on) the platform: no sniffing or gulping for now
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

  /** a kicking frog tips its nose up; gliding, it levels out */
  protected override pose(dt: number, sp: number) {
    const m = this.model;
    // under player control stroke() isn't running, so drive the kick cycle from the swim speed: kicking faster the
    // faster you go, treading water when you stop
    if (this.playerControlled) {
      if (sp > 0.15) this.kickP = (this.kickP + dt * (0.7 + sp * 0.9)) % 1;
      else this.kickP = 0.85; // stopped: coiled, ready to kick again
      m.animate?.(dt, sp > 0.15 ? this.kickP : -1, 0, 0);
    } else m.animate?.(dt, this.restT > 0 && sp < 0.15 ? -1 : this.kickP, 0, 0);
    m.body.rotation.x = MathUtils.lerp(m.body.rotation.x, this.sniffT > 0 ? 0.32 : -0.3 * Math.min(1, sp / 0.6) * (1 - this.sleep), Math.min(1, dt * 4));
  }
}
