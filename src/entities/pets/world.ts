// What a pet can see and do in the tank (implemented by main.ts), and decor collision shapes.
import type { Vector3 } from "three";
import { TANK, type SpeciesId } from "../../config";
import type { Pet } from "./pet";

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  h: number;
  /** low enough for snails and shrimp to climb onto (they walk over it instead of round it) */
  walk?: boolean;
  /** hollow decor: the room inside (world centre, radius, height) and its doorway (direction, half-width, height) */
  hollow?: { x: number; z: number; r: number; h: number; dx: number; dz: number; w: number; dh: number };
}

/** In the doorway channel of a hollow obstacle: the strip running from the room's centre out through its door. */
export function inDoorway(o: Obstacle, x: number, z: number, y: number, pr: number) {
  const h = o.hollow;
  if (!h) return false;
  const rx = x - h.x, rz = z - h.z;
  const along = rx * h.dx + rz * h.dz;
  const across = Math.abs(rx * h.dz - rz * h.dx);
  return along > -0.05 && across < h.w - pr * 0.6 && y < TANK.sand + h.dh - pr * 0.4;
}

/** Inside the room of a hollow obstacle. */
export function inRoom(o: Obstacle, x: number, z: number, y: number) {
  const h = o.hollow;
  return !!h && (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r && y < TANK.sand + h.h;
}

/**
 * Collision with a hollow obstacle. In the doorway: free to pass. In the room: kept inside its wall and under its roof.
 * Returns false when p is outside, so the caller treats the obstacle as solid.
 */
export function hollowCollide(o: Obstacle, p: Vector3, pr: number): boolean {
  const h = o.hollow;
  if (!h) return false;
  if (inDoorway(o, p.x, p.z, p.y, pr)) return true;
  if (!inRoom(o, p.x, p.z, p.y)) return false;
  const rx = p.x - h.x, rz = p.z - h.z;
  const d = Math.hypot(rx, rz);
  const lim = Math.max(0.02, h.r - pr * 0.6);
  if (d > lim) {
    p.x = h.x + (rx / d) * lim;
    p.z = h.z + (rz / d) * lim;
  }
  const roof = TANK.sand + h.h - pr * 0.5;
  if (p.y > roof) p.y = roof;
  return true;
}

/** A basking platform's deck: it hangs from the end glass at x0 (z0 is the middle of its width), reaching out `len` toward the tank's middle (dir is +1 or -1 along x), its top at height y. */
export interface BaskDeck {
  x0: number;
  z0: number;
  dir: number;
  y: number;
  len: number;
  hw: number;
}

/** The tank as a pet sees it, rebuilt by the game each frame. */
export interface PetWorld {
  temp: number;
  oxygen: number;
  dt: number;
  time: number;
  obstacles: Obstacle[];
  floorAt(x: number, z: number): number;
  /** nearest food position within range, or null */
  nearestFood(p: Vector3, out: Vector3, diet?: "flake" | "pellet"): boolean;
  schoolCenter(species: SpeciesId, out: Vector3): number;
  /** after dark fish rest by plants */
  night: boolean;
  /** the pet the player is swimming as in 3D mode (others get curious about it) */
  player: Pet | null;
  /** nearest grown algae spot within range (position written to out) */
  nearestAlgae(p: Vector3, out: Vector3): boolean;
  /** nibble algae near p; true if a spot was eaten */
  nibbleAlgae(p: Vector3): boolean;
  /** position of a running bubbler, or false */
  bubblerSpot(out: Vector3): boolean;
  /** nearest plant to rest in */
  nearestPlant(p: Vector3, out: Vector3): boolean;
  /** top of the nearest basking platform's slab (a turtle rests there) and, with `path`, the stairs up to it, or false when there is none */
  baskingSpot(p: Vector3, out: Vector3, path?: Vector3[]): boolean;
  /** the nearest basking platform's deck, or false when there is none */
  baskingDeck(p: Vector3, out: BaskDeck): boolean;
  /** nearest floating plant: writes a spot just under it */
  nearestFloater(p: Vector3, out: Vector3): boolean;
  /** every pet in the tank (for flocking, chasing, territory) */
  fish: readonly Pet[];
  /** a little burst of bubbles */
  puff(x: number, y: number, z: number): void;
  /** a pet pecks the gravel (goldfish): kicks up sand, leaves waste, may dig up a plant */
  digGravel(f: Pet): void;
  /** a pet takes a bite of a plant (silver dollar, goldfish): leaf bits, a little waste, may uproot it */
  nibblePlant(f: Pet, floating: boolean): void;
  /** nearest food lying on the gravel within reach (for crawlers) */
  nearestSettled(p: Vector3, out: Vector3): boolean;
  /** nearest algae spot on the front (+1) or back (-1) glass, or false when there is none */
  algaeNear(p: Vector3, out: Vector3, wall: 1 | -1): boolean;
  /** nibble algae within r of p; true if some was eaten */
  graze(p: Vector3, r: number): boolean;
}
