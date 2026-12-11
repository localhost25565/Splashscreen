// Musk turtle: a bottom-walker that rarely leaves the water. It plods along the gravel, rests for long spells,
// and now and then floats up to rest near the surface (a stand-in for a haul-out branch). It never comes out.
import { MathUtils } from "three";
import { TANK } from "../../../config";
import { Fish } from "../fish";

export class MuskTurtle extends Fish {
  /** perks up at feeding time (see the rig for how it shows) */
  protected override get excitement() {
    return this.begging || this.feeding ? 1 : 0;
  }

  /** seconds left resting (still, legs relaxed) and a rest to start on arrival */
  private restT = 0;
  private restPending = 0;

  protected override get finAmp() {
    return 0.1;
  }

  override pickWander() {
    super.pickWander();
    if (this.playerControlled) return;
    const floor = TANK.sand + this.model.down + 0.2;
    const top = TANK.h - this.model.up - 0.4;
    const r = Math.random();
    if (r < 0.45) { this.target.y = floor; this.restPending = MathUtils.randFloat(8, 24); this.wanderTimer = 40; }
    else if (r < 0.52) { this.target.y = top; this.restPending = MathUtils.randFloat(8, 16); this.wanderTimer = 40; } // a rare rest near the surface
    else this.target.y = floor;
  }

  /** a steady, unhurried plod, and still while resting */
  protected override stroke(dt: number) {
    if (this.restPending > 0 && this.pos.distanceTo(this.target) < 0.4) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    if (this.restT > 0) {
      this.restT -= dt;
      return 0.03;
    }
    return 0.7;
  }

  protected override pose(dt: number, sp: number) {
    // off the bottom it paddles instead of walking
    const swim = MathUtils.smoothstep(this.pos.y - TANK.sand - this.model.down, 0.35, 0.8);
    this.model.animate?.(dt, this.restT > 0 ? 0 : Math.min(1, sp / 0.5), swim, 0);
    // nose down a touch when walking on the bottom, level at the surface
    const m = this.model;
    m.body.rotation.x = MathUtils.lerp(m.body.rotation.x, 0.08 * Math.min(1, sp / 0.5) * (1 - swim) - 0.12 * swim, Math.min(1, dt * 3));
  }
}
