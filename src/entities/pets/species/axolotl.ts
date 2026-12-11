// Axolotl: slow and gentle. Its tail, gills and little legs sway with how fast it swims.
import { Fish } from "../fish";

export class Axolotl extends Fish {
  /** perks up at feeding time (see the rig for how it shows) */
  protected override get excitement() {
    return this.begging || this.feeding ? 1 : 0;
  }

  protected override pose(dt: number, sp: number) {
    this.model.animate?.(dt, sp, 0, 0);
  }
}
