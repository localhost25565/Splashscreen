// Tank water simulation: cleanliness, oxygen, temperature and population pressure.
import { LIGHT_LEVELS, MOON_LEVELS, LIGHT_WHITE, TANK_SIZES, TANK_SIZE, catalogById } from "../config";
import { nightAmount } from "./daynight";
import type { GameState } from "../save";

export interface EnvInputs {
  bioload: number; // sum of fish bioload
  fishCount: number;
  plantO2: number; // sum of plant O2 production
  plantCount: number;
  wasteCount: number; // waste particles on the floor
  deadFish: number; // dead fish still floating in the tank
  rottingFood: number; // settled food
  /** how much of the water surface floating plants cover (sum of raft sizes; ~2 is fine, more starts to smother) */
  surfaceCover?: number;
}

/** how much a mat of floating plants shades the tank (0 clear ... 0.6 thick): a raft or so is fine, more starts to block the light */
export const matShade = (cover: number) => Math.min(0.6, Math.max(0, cover - 1) * 0.2);

export class Environment {
  constructor(private s: GameState) {}

  get e() {
    return this.s.env;
  }

  has(gear: string) {
    return this.s.gear.includes(gear);
  }

  get filterLevel() {
    return this.has("filter3") ? 3 : this.has("filter2") ? 2 : this.has("filter1") ? 1 : 0;
  }

  /** Healthy bioload this tank supports. */
  capacity(plantCount: number) {
    const f = this.filterLevel;
    return ((f === 0 ? 3 : 4 + (f - 1) * 2.5) + Math.min(plantCount, 8) * 0.5) * TANK_SIZES[TANK_SIZE].capacity;
  }

  /** ambient room temperature drifts slowly through the "day" */
  ambient(t: number) {
    return 22 + Math.sin(t / 240) * 2.5 + Math.sin(t / 61) * 0.6;
  }

  heaterActive() {
    return this.has("heater") && this.e.heaterOn && this.e.temp < this.e.targetTemp - 0.1;
  }
  chillerActive() {
    return this.has("chiller") && this.e.chillerOn && this.e.temp > this.e.targetTemp + 0.1;
  }
  bubblerActive() {
    return this.has("bubbler") && this.e.bubblerOn;
  }
  /** the lid is bought and switched on */
  lidActive() {
    return this.has("lid") && this.e.lidOn !== false;
  }
  feederActive() {
    return this.has("feeder") && this.e.feederOn !== false;
  }
  /** 0 = no feeder bought, else the feeder's level 1..3 */
  get feederTier() {
    return this.has("feeder3") ? 3 : this.has("feeder2") ? 2 : this.has("feeder") ? 1 : 0;
  }
  /** what the feeder drops */
  get feederFood(): "flake" | "pellet" {
    return this.e.feederFood === "pellet" ? "pellet" : "flake";
  }
  /** pinches per feeding: 0 = auto (scales with the number of fish; always before Lv 2), else 1..8 */
  get feederAmount() {
    const a = this.e.feederAmount;
    return this.feederTier >= 2 && a ? Math.min(8, Math.max(1, Math.round(a))) : 0;
  }
  /** pinches one feeding drops for `fish` fish */
  feederPinches(fish: number) {
    return this.feederAmount || Math.min(10, Math.max(1, Math.ceil(fish / 3)));
  }
  /** Lv 3 hunger sensor is built and switched on */
  feederSensorActive() {
    return this.feederTier >= 3 && this.e.feederSensor !== false;
  }
  /** how often the auto feeder drops food, in in-game hours */
  get feederHours() {
    return Math.min(8, Math.max(1, this.e.feederHours ?? 4));
  }
  /** 0 = no light bought, else the light's level 1..3 */
  get lightTier() {
    return this.has("light3") ? 3 : this.has("light2") ? 2 : this.has("light") ? 1 : 0;
  }
  /** brightness choice 0..2 (Low / Medium / High) */
  get lightLevel() {
    return Math.min(2, Math.max(0, this.e.lightLevel ?? 1));
  }
  get lightPower() {
    return LIGHT_LEVELS[this.lightLevel].power;
  }
  /** the light's colour: white unless the Lv 2 RGB option is bought and picked */
  get lightColor() {
    return this.lightTier >= 2 ? this.e.lightColor ?? LIGHT_WHITE : LIGHT_WHITE;
  }
  /** where the lamp's vertex sits (-1..1 each way): movable from Lv 2, centred otherwise */
  get lightSpotX() {
    return this.lightTier >= 2 ? Math.min(1, Math.max(-1, this.e.lightX ?? 0)) : 0;
  }
  get lightSpotZ() {
    return this.lightTier >= 2 ? Math.min(1, Math.max(-1, this.e.lightZ ?? 0)) : 0;
  }
  /** how wide the beam's cone is (0..1): adjustable from Lv 2, the original cone otherwise */
  get lightWidth() {
    return this.lightTier >= 2 ? Math.min(1, Math.max(0, this.e.lightWidth ?? 0.5)) : 0.5;
  }
  /** Lv 3 auto mode is bought and switched on */
  get lightAuto() {
    return this.lightTier >= 3 && !!this.e.lightAuto;
  }
  /** auto mode shines by day (off at night) or by night (off by day) */
  get lightSchedule(): "day" | "night" {
    return this.e.lightSchedule === "night" ? "night" : "day";
  }
  /** how bright moonlight glows, as a share of the lamp (Faint / Soft / Bright) */
  get moonPower() {
    return MOON_LEVELS[Math.min(2, Math.max(0, this.e.lightMoonLevel ?? 1))].power;
  }
  /** 0..1: how far auto mode has the light on right now; it fades over dusk and dawn */
  autoK(t: number) {
    const n = nightAmount(t);
    return this.lightSchedule === "night" ? n : 1 - n;
  }
  /** 0..1: how far the light is shining right now (auto mode fades it out and back in over dusk and dawn) */
  lightK(t: number) {
    if (!this.lightTier || !this.e.lightOn) return 0;
    return this.lightAuto ? this.autoK(t) : 1;
  }
  /** moonlight mode: whenever auto mode switches the light off, it glows a dim blue instead (0..1).
   *  In step with auto mode, so the two crossfade: as one fades out the other fades in. */
  moonK(t: number) {
    return this.lightAuto && this.e.lightMoon && this.e.lightOn ? 1 - this.autoK(t) : 0;
  }
  /** how well plants use the light's colour: they take red and blue and reflect green (plain white = 1) */
  get lightSpectrum() {
    const c = this.lightColor;
    const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    const rb = (r + b) / Math.max(1, r + g + b);
    return Math.min(1.2, Math.max(0.55, 1 + 1.2 * (rb - 0.664)));
  }
  /**
   * Algae pressure from the light: bright light with too few plants to use it lets algae bloom.
   * `excess` is how many more plants the light would want (High wants ~3.5, Medium ~2.5, Low ~1.5).
   */
  lightExcess(t: number, plantCount: number) {
    return Math.max(0, this.lightPower * this.lightK(t) * 2.5 - plantCount);
  }
  lightActive(t: number) {
    return this.lightK(t) > 0.05;
  }

  /** 1 = at capacity; >1 overpopulated */
  crowd(inp: EnvInputs) {
    return inp.bioload / this.capacity(inp.plantCount);
  }

  update(dt: number, t: number, inp: EnvInputs) {
    const e = this.e;
    const ratio = this.crowd(inp);
    const over = ratio > 1 ? 1 + (ratio - 1) * 2.2 : 1;

    // ---- temperature ----
    // an open tank swaps heat with the room much faster than a lidded one
    e.temp += (this.ambient(t) - e.temp) * (this.lidActive() ? 0.004 : 0.008) * dt;
    if (this.heaterActive()) e.temp += Math.min(0.06 * dt, e.targetTemp - e.temp);
    if (this.chillerActive()) e.temp -= Math.min(0.06 * dt, e.temp - e.targetTemp);
    e.temp = Math.max(14, Math.min(34, e.temp));

    // ---- oxygen ----
    const hot = 1 + Math.max(0, e.temp - 26) * 0.15;
    const consume = inp.bioload * 0.11 * hot * over;
    // a thick mat of duckweed blocks the surface gas exchange
    const smother = 1 - Math.min(0.6, Math.max(0, ((inp.surfaceCover ?? 0) - 2) * 0.2));
    const surface = ((100 - e.oxygen) * (0.006 + this.filterLevel * 0.0015) / (hot * 0.5 + 0.5)) * smother;
    // a thick mat of duckweed also shades the water: the Tank Light does much less for the plants, and they photosynthesise less
    const shade = matShade(inp.surfaceCover ?? 0);
    const produce = inp.plantO2 * (1 - 0.35 * shade) * (1 + 0.5 * this.lightPower * this.lightK(t) * this.lightSpectrum * (1 - shade)) + (this.bubblerActive() ? 0.9 : 0);
    e.oxygen += (produce + surface - consume) * dt;
    e.oxygen = Math.max(0, Math.min(100, e.oxygen));

    // ---- cleanliness ----
    // tuned so a starter tank stays spotless ~6 min and takes about an hour to get really dirty
    const drain = 0.012 + this.lightExcess(t, inp.plantCount) * 0.0025 + inp.bioload * 0.014 * over + inp.wasteCount * 0.004 + inp.rottingFood * 0.008 + Math.min(inp.deadFish, 2) * 0.012; // a dead fish fouls the water (so algae blooms), but a few don't snowball into a wipe-out
    const filter = this.filterLevel * 0.008;
    // water conditioner: dirt builds up much slower for a few minutes
    let calm = 1;
    if ((e.conditionerT ?? 0) > 0) {
      e.conditionerT = Math.max(0, e.conditionerT! - dt);
      calm = 0.35;
    }
    e.cleanliness -= Math.max(0.004, drain - filter) * calm * dt;
    e.cleanliness = Math.max(0, Math.min(100, e.cleanliness));
  }

  /** Quick summary of how good conditions are for a fish with a temp range (0..1). */
  tempScore(min: number, max: number) {
    const t = this.e.temp;
    if (t >= min && t <= max) return 1;
    const off = t < min ? min - t : t - max;
    return Math.max(0, 1 - off / 5);
  }

  plantO2(items: { id: string; up?: boolean; size?: number }[]) {
    let o = 0, n = 0;
    for (const it of items) {
      const c = catalogById(it.id);
      if (c.kind === "plant" && !it.up) {
        o += (c.o2 ?? 0) * (c.floating ? Math.min(1.3, it.size ?? 1) : 1);
        n++;
      }
    }
    return { o2: o, count: n };
  }
}
