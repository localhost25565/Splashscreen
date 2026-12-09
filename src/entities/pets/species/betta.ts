// Betta: a territorial loner. Chases other bettas (and tank mates that swim too close), and gulps air at the
// surface, over a plant when there is one (a bubble nest).
import { Vector3 } from "three";
import { TANK } from "../../../config";
import { Fish } from "../fish";
import type { PetWorld } from "../world";

const _tmp = new Vector3();

export class Betta extends Fish {
  private surfaceT = 0;
  private surfaceCool = 20 + Math.random() * 30;
  private gulped = false;
  private gulpSpot = new Vector3();

  protected override cool(dt: number) {
    this.surfaceCool -= dt;
  }
  protected override interrupt() {
    this.surfaceT = 0;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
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
      if (rival) { this.startChase(rival, true); return true; }
    }
    return false;
  }
}
