// African dwarf frog: swims like a fish as far as the game is concerned, but kicks and glides, is nocturnal
// (busy at night, dozing by day), noses along the gravel for food, and kicks up to the surface to gulp air.
import { MathUtils, Vector3 } from "three";
import { TANK } from "../../../config";
import { Fish } from "../fish";
import type { PetWorld } from "../world";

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

  override pickWander() {
    super.pickWander();
    if (this.playerControlled) return;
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
    if (this.restPending > 0 && this.pos.distanceTo(this.target) < 0.4) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    if (this.restT > 0) {
      this.restT -= dt;
      return 0.04;
    }
    this.kickP = (this.kickP + dt * 0.7) % 1;
    const p = this.kickP;
    return p < 0.16 ? 0.1 + 2.4 * Math.sin((p / 0.16) * Math.PI) : 0.08;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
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
