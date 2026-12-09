// Axolotl: slow and gentle. Its tail, gills and little legs sway with how fast it swims.
import { Fish } from "../fish";

export class Axolotl extends Fish {
  protected override pose(dt: number, sp: number) {
    this.model.animate?.(dt, sp, 0, 0);
  }
}
