// Shrimp: crawl the gravel and the glass, hop-swim now and then, and dash when controlled.
import { Critter } from "./critter";
import type { Remains } from "./pet";

export class Shrimp extends Critter {
  /** shrimp break down fast: nothing is left, but the water fouls for a while */
  override get remains(): Remains {
    return "dissolve";
  }
}
