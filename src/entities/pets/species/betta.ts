// Betta: a territorial loner. Chases other bettas (and tank mates that swim too close), and gulps air at the
// surface, over a plant when there is one (a bubble nest).
import { MathUtils, Quaternion, Vector3 } from "three";
import { TANK } from "../../../config";
import { Fish } from "../fish";
import type { Pet } from "../pet";
import type { PetWorld } from "../world";

const _tmp = new Vector3();
const _face = new Quaternion();
const _up = new Vector3(0, 1, 0);
/** a whole flare: face on with gills out, then side on beating the tail */
const DISPLAY = 3.2, FRONTAL = 1.4;

export class Betta extends Fish {
  private surfaceT = 0;
  private surfaceCool = 20 + Math.random() * 30;
  private gulped = false;
  private gulpSpot = new Vector3();
  /** flaring at a rival (seconds left), and whether it charges afterwards or only answers */
  private displayT = 0;
  private charge = false;
  private rival: Pet | null = null;

  protected override cool(dt: number) {
    this.surfaceCool -= dt;
    if (this.nightNow) this.displayT = 0; // dozing off ends a stand-off
  }
  protected override interrupt() {
    this.surfaceT = 0;
    this.displayT = 0;
  }
  protected override get excitement() {
    return this.displayT > 0 ? 1 : super.excitement;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    if (this.displayT > 0 && this.rival) {
      // flare: hang in place by the rival, then charge it
      this.displayT -= dt;
      const near = this.pos.distanceTo(this.rival.pos) < 1.7;
      this.target.copy(near ? this.pos : this.rival.pos);
      this.paceMul = near ? 0 : 1.3;
      if (this.rival.dead) this.displayT = 0;
      else if (this.displayT <= 0 && this.charge) this.startChase(this.rival, true);
      return true;
    }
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
      const rival = this.nearestOther(w, this.def.id, 3.5) ?? (Math.random() < 0.6 ? this.nearestRival(w, 2.4) : null);
      if (rival) {
        this.flareAt(rival, true);
        if (rival instanceof Betta) rival.flareAt(this, false); // another betta flares back
        return true;
      }
    }
    return false;
  }

  private flareAt(rival: Pet, charge: boolean) {
    if (this.dead || this.sick) return;
    this.rival = rival;
    this.charge = charge;
    this.displayT = DISPLAY;
    this.chaseCool = 16;
    this.surfaceT = 0;
  }

  protected override pose(dt: number) {
    const u = this.model.uniforms;
    const on = this.displayT > 0 && !!this.rival && !this.playerControlled;
    const frontal = on && this.displayT > DISPLAY - FRONTAL;
    if (u.uGill) u.uGill.value = MathUtils.damp(u.uGill.value, on ? (frontal ? 1 : 0.65) : 0, 9, dt);
    if (!on) return;
    // face the rival, then swing side on to look as big as possible
    _tmp.subVectors(this.rival!.pos, this.pos);
    const yaw = Math.atan2(_tmp.x, _tmp.z) + (frontal ? 0.1 : 0.55);
    this.model.root.quaternion.slerp(_face.setFromAxisAngle(_up, yaw), Math.min(1, dt * 9));
    this.vel.multiplyScalar(0.85);
    // quick, stiff tail beats in bursts
    const burst = Math.max(0, Math.sin(this.displayT * 7));
    this.phase += dt * 14 * burst;
    u.uAmp.value = 0.05 + 0.11 * burst;
  }
}
