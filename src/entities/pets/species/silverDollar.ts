// Silver dollar: a peaceful shoaler with a taste for plants. Hovers at one for a few seconds taking bites, and,
// like any shoal, scatters when a fast fish swoops close.
import { Fish } from "../fish";
import type { PetWorld } from "../world";

export class SilverDollar extends Fish {
  protected override speciesLife(w: PetWorld, dt: number): boolean {
    return this.nibbleRoutine(w, dt, false, 25, 25) || this.startledBy(w, dt, 1.2, 1.1);
  }
}
