// Musk turtle: a bottom-walker that rarely leaves the water. It plods along the gravel, rests for long spells,
// and now and then floats up to rest near the surface. With a Basking Platform it walks up its ramp and rests on the deck, half out of the water.
import { MathUtils, Vector3 } from "three";
import { TANK } from "../../../config";
import { Fish } from "../fish";
import type { PetWorld } from "../world";

const _spot = new Vector3();
const _path: Vector3[] = [];

export class MuskTurtle extends Fish {
  /** perks up at feeding time (see the rig for how it shows) */
  protected override get excitement() {
    return this.begging || this.feeding ? 1 : 0;
  }

  /** seconds left resting (still, legs relaxed) and a rest to start on arrival */
  private restT = 0;
  private restPending = 0;
  /** hauled out on a basking platform: the shell sits on the slab, legs splayed and still */
  private basking = false;
  /** 0 not basking, 1 on its way up, 4 resting on the slab; bStep is the stair it is heading for */
  private bPhase = 0;
  private bStep = 0;
  private w: PetWorld | null = null;

  protected override get finAmp() {
    return 0.1;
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
    const last = _path.length; // the slab's middle comes after the stairs
    const goal = this.bStep >= last ? _spot : _path[this.bStep];
    const y = goal.y + this.model.down;
    this.wanderTimer = 90; // don't wander off mid-haul-out
    this.target.set(goal.x, y, goal.z);
    if (this.bStep >= last) {
      if (this.bPhase < 4 && Math.hypot(this.pos.x - goal.x, this.pos.z - goal.z) < 0.15) { this.bPhase = 4; this.restT = this.restPending; this.restPending = 0; }
      if (this.bPhase === 4) this.pos.y += (y - this.pos.y) * Math.min(1, w.dt * 4); // settle onto the slab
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
    const floor = TANK.sand + this.model.down + 0.2;
    const top = TANK.h - this.model.up - 0.4;
    this.basking = false;
    this.bPhase = 0;
    const r = Math.random();
    // with a basking platform in the tank it is the favourite resting place: haul out and stay a good while
    if (r < 0.4 && this.w && this.w.baskingSpot(this.pos, _spot, _path)) {
      this.basking = true;
      this.bPhase = 1;
      this.bStep = 0;
      this.restPending = MathUtils.randFloat(25, 60); // the rest starts once it is up on the slab
      this.wanderTimer = 90;
    } else if (r < 0.45) { this.target.y = floor; this.restPending = MathUtils.randFloat(8, 24); this.wanderTimer = 40; }
    else if (r < 0.52) { this.target.y = top; this.restPending = MathUtils.randFloat(8, 16); this.wanderTimer = 40; } // a rare rest near the surface
    else this.target.y = floor;
  }

  /** a steady, unhurried plod, and still while resting */
  protected override stroke(dt: number) {
    if (this.restPending > 0 && !this.basking && this.pos.distanceTo(this.target) < 0.4) { this.restT = this.restPending; this.restPending = 0; this.wanderTimer = this.restT; }
    if (this.restT > 0) {
      this.restT -= dt;
      if (this.restT <= 0 && this.basking) this.endBask();
      return 0.03;
    }
    return 0.7;
  }

  protected override pose(dt: number, sp: number) {
    // off the bottom it paddles instead of walking
    const swim = this.basking && (this.restT > 0 || this.bStep >= 1) ? 0 : MathUtils.smoothstep(this.pos.y - TANK.sand - this.model.down, 0.35, 0.8);
    this.model.animate?.(dt, this.restT > 0 ? 0 : Math.min(1, sp / 0.5), swim, 0);
    // nose down a touch when walking on the bottom, level at the surface
    const m = this.model;
    m.body.rotation.x = MathUtils.lerp(m.body.rotation.x, 0.08 * Math.min(1, sp / 0.5) * (1 - swim) - 0.12 * swim, Math.min(1, dt * 3));
  }
}
