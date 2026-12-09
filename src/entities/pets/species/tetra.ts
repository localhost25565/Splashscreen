// Neon tetra: schools tightly, and a fast fish swooping close startles the school.
import { Fish } from "../fish";
import type { PetWorld } from "../world";

export class Tetra extends Fish {
  protected override speciesLife(w: PetWorld, dt: number): boolean {
    return this.startledBy(w, dt, 2, 1.3);
  }
}
