// Tank sizes and the water volume the whole simulation lives in.

export type TankSize = "tiny" | "small" | "medium" | "large";

/**
 * The four sizes, upgraded in order (Tiny → Small → Medium → Large). New games and every Extra Tank start Tiny.
 * Medium is the original tank, so saves from before sizes existed keep their tank.
 */
/** the tank size upgrades in Supplies → Gear, and the size each one grows the tank to */
export const TANK_UPGRADES: Record<string, TankSize> = { tankS: "small", tankM: "medium", tankL: "large" };
export const TANK_SIZES: Record<TankSize, { name: string; w: number; h: number; d: number; maxPets: number; maxItems: number; capacity: number }> = {
  tiny: { name: "Tiny", w: 4, h: 3.4, d: 2.6, maxPets: 4, maxItems: 4, capacity: 0.7 },
  small: { name: "Small", w: 5.6, h: 4, d: 3.2, maxPets: 12, maxItems: 10, capacity: 0.85 },
  medium: { name: "Medium", w: 8, h: 5, d: 4.2, maxPets: 30, maxItems: 16, capacity: 1 },
  large: { name: "Large", w: 10.4, h: 5.8, d: 4.8, maxPets: 40, maxItems: 24, capacity: 1.8 },
};

/**
 * The size of the active tank in this device's save, read at load. Switching to another tank changes it in place
 * (setTankSize), as does upgrading to a bigger one.
 */
function savedTankSize(): TankSize {
  try {
    const raw = localStorage.getItem("splashscreen.save.v1") ?? localStorage.getItem("fishtank.save.v1");
    if (!raw) return "tiny"; // a brand-new game starts with the Tiny Tank
    const s = JSON.parse(raw);
    // version 2 keeps every tank in a list; version 1 had one tank with its size at the top
    const t = s?.version === 2 ? s.tanks?.[Math.min(Math.max(0, s.active | 0), (s.tanks?.length ?? 1) - 1)]?.tank : s?.tank;
    return t === "tiny" || t === "small" || t === "large" ? t : "medium"; // older saves: the original (medium) tank
  } catch {
    return "tiny";
  }
}
export let TANK_SIZE: TankSize = savedTankSize();
/** the active tank is `min` or bigger (Tiny < Small < Medium < Large) */
export const tankAtLeast = (min: TankSize) => ORDER.indexOf(TANK_SIZE) >= ORDER.indexOf(min);
const ORDER: TankSize[] = ["tiny", "small", "medium", "large"];
const SIZE = TANK_SIZES[TANK_SIZE];

/** Inner water volume of the tank (world units). Centered on x/z, floor at y = 0. */
export const TANK = {
  w: SIZE.w,
  h: SIZE.h,
  d: SIZE.d,
  head: 0.45, // air gap between the water line and the tank rim: room for the Tank Light and a lid
  sand: 0.35, // substrate height at the middle
  margin: 0.35, // how close fish may get to the glass
};

export let MAX_FISH = SIZE.maxPets; // all pets: fish, shrimp and snails
export let MAX_ITEMS = SIZE.maxItems; // plants + decor (gear is separate)

/**
 * Make another size the active tank. TANK is changed in place (code reads it live), and TANK_SIZE, MAX_FISH and
 * MAX_ITEMS are live bindings. Whatever was built from the old size (the stage, effects, pets) must be rebuilt after.
 */
export function setTankSize(size: TankSize) {
  const s = TANK_SIZES[size] ?? TANK_SIZES.medium;
  TANK_SIZE = size;
  TANK.w = s.w;
  TANK.h = s.h;
  TANK.d = s.d;
  MAX_FISH = s.maxPets;
  MAX_ITEMS = s.maxItems;
}
