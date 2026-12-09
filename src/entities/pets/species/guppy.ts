// Guppy: playful and zippy. Darts off in quick bursts and plays tag with other guppies.
import { Fish } from "../fish";
import type { PetWorld } from "../world";

export class Guppy extends Fish {
  private dartT = 0;
  private dartCool = 4 + Math.random() * 8;

  protected override cool(dt: number) {
    this.dartCool -= dt;
  }

  protected override speciesLife(w: PetWorld, dt: number): boolean {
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
      const mate = this.nearestOther(w, this.def.id, 2.6);
      if (mate) { this.startChase(mate, false); return true; }
    }
    return false;
  }
}
