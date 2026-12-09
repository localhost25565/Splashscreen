// Goldfish: a messy bottom-feeder. Pecks the gravel (kicking up sand and waste, sometimes digging up a plant)
// and keeps duckweed in check.
import { Fish } from "../fish";
import type { PetWorld } from "../world";

export class Goldfish extends Fish {
  private peckT = 0;
  private peckCool = 6 + Math.random() * 10;
  private peckTick = 0;

  protected override cool(dt: number) {
    this.peckCool -= dt;
  }
  protected override interrupt() {
    this.peckT = 0;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
    // goldfish keep duckweed in check, too
    if (this.nibbleRoutine(w, dt, true, 35, 40)) return true;
    if (this.peckT > 0) {
      this.peckT -= dt;
      this.paceMul = 0.6;
      if (this.pos.distanceToSquared(this.target) < 0.5 * 0.5) {
        this.peckTick -= dt;
        if (this.peckTick <= 0) {
          this.peckTick = 0.7;
          w.digGravel(this);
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
