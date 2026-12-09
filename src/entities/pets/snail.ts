// Snails: slow crawlers that pull into their shell to sleep and leave the empty shell behind when they die.
import { Critter } from "./critter";
import type { Remains } from "./pet";

export class Snail extends Critter {
  override get remains(): Remains {
    return "shell";
  }
  /** snails plod: no dash at all */
  override get canBoost() {
    return false;
  }
  protected override get withdraws() {
    return true;
  }
}
