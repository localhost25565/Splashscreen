// The shape of a species: everything the game needs to know about one kind of pet, as plain data.
// Behaviour that needs code (swim AI, crawling) lives in src/entities/pets; the 3D look in src/models.

export type SpeciesId =
  | "betta" | "guppy" | "tetra" | "glofish" | "barb" | "goldfish" | "kuhli" | "silver" | "dwarf" | "axolotl" | "musk" | "angel" | "arowana" | "piranha" | "bala" | "flowerhorn"
  | "cherry" | "amano" | "bamboo" | "vampire" | "ghost" | "crystal"
  | "pompom" | "panther" | "crayfish"
  | "nerite" | "mystery" | "ramshorn" | "mts" | "assassin" | "pond";

/** fish swim; shrimp and snails crawl on the gravel and the glass (shrimp also hop-swim) */
export type PetKind = "fish" | "shrimp" | "snail";

/** Which shelf of the pet store it is sold on (one row per section): the third shelf is for unique and rare pets. */
export type StoreSection = "fish" | "invertebrates" | "rare";

/** One look a species comes in. Shape & colors live in src/models. */
export interface Variant {
  id: string;
  name: string;
  /** extra cents on top of the species price */
  extra?: number;
  /** how often the store brings it (default 3; rarer looks use 1) */
  weight?: number;
}

/** How a shrimp or snail gets around. Speeds are world units per second on the surface. */
export interface CrawlDef {
  speed: number;
  /** how fast it turns round */
  turn: number;
  /** chance a new trip is a climb up the front / back glass */
  climb: number;
  /** chance a new trip is a short swim (shrimp) */
  hop: number;
  /** cleanliness it adds per second by grazing film and leftovers */
  tidy: number;
  /** hunger it gets back per second from grazing (so it never starves in a healthy tank) */
  graze: number;
  /** climbs the end glass onto a Basking Platform's deck now and then to rest there (crabs, crayfish, mystery and nerite snails) */
  bask?: boolean;
}

/** A species that multiplies on its own. */
export interface BreedDef {
  /** snails boom in a dirty / overfed tank; shrimp breed when the tank is clean and happy */
  when: "dirty" | "clean";
  /** most of this species the tank will hold */
  max: number;
  /** adults needed before there are babies */
  need: number;
}

/** What a species can see of the tank when it judges whether it's happy there. */
export interface HabitatContext {
  /** living pets of each species */
  count: Record<SpeciesId, number>;
  /** rooted plants in the tank */
  plants: number;
  /** how full the tank is (1 = at capacity) */
  crowd: number;
  /** water cleanliness 0..100 */
  cleanliness: number;
}

/** How well the tank suits a pet: `need` 0..1 (1 = all good) and why, if not. */
export interface HabitatResult {
  need: number;
  note: string | null;
}

/**
 * A species whose looks are built from parts (e.g. betta tail × pattern × colour) instead of a fixed variant list.
 * Variant ids are strings the codec knows how to read back.
 */
export interface LookCodec {
  /** a valid variant id for a saved (maybe old or unknown) one */
  normalize(variant: string | undefined): string;
  /** display name of the look, e.g. "Blue Butterfly Delta" */
  name(variant: string | undefined): string;
  /** a random look for the store */
  random(): string;
  /** a few facts for the store card */
  facts(variant: string): string[];
  /** extra cents on top of the species price */
  extra(variant: string): number;
}

export interface SpeciesDef {
  id: SpeciesId;
  kind: PetKind;
  name: string;
  /** scientific (Latin) name */
  scientific: string;
  price: number; // cents
  blurb: string;
  speed: number; // cruising speed (units / s)
  turn: number; // steering responsiveness
  size: number; // model scale
  bioload: number; // how much "population" this fish counts as
  hungerRate: number; // hunger points lost per second
  tempMin: number;
  tempMax: number;
  depth: [number, number]; // preferred swim band, 0 = floor, 1 = surface
  schooling: boolean;
  /** how this species behaves (shown on info cards) */
  lore: string;
  /** what it needs to be happy */
  needs: string;
  /** fixed looks (for species without a `look` codec, and the fallback names for those with one) */
  variants: Variant[];
  /** looks built from parts (bettas, guppies); species without one use `variants` */
  look?: LookCodec;
  /** how many the store tank holds after a delivery [min, max] */
  stock: [number, number];
  /** pet store shelf (default: fish for kind "fish", invertebrates for shrimp and snails) */
  section?: StoreSection;
  /** shrimp & snails only */
  crawl?: CrawlDef;
  breeds?: BreedDef;
  /** big shrimp and snails can be swum / crawled as, like fish */
  rideable?: boolean;
  /** an assassin snail: hunts pest snails */
  hunts?: boolean;
  /** a crab or crayfish that preys on tank mates now and then (checked every so often; see tryPredation in main.ts) */
  predator?: {
    /** chance per check that it goes hunting (when not full up) */
    chance: number;
    /** eats snails (not other predators) */
    snails?: boolean;
    /** shrimp it eats: "baby" = still growing, "small" = growing or a tiny species, "any" = every shrimp */
    shrimp?: "baby" | "small" | "any";
    /** fish: "fry" eats growing ones, "slow" eats slow or bottom-dwelling ones, "nip" only hurts slow long-finned ones */
    fish?: "fry" | "slow" | "nip";
  };
  /** a fin nipper: now and then it picks a fish it stresses (see interactions.ts) and chases it, biting once */
  nips?: {
    /** chance per second, while calm and off cooldown, that it picks a victim in reach (a gang under 5 is nastier) */
    rate: number;
    /** health and happiness a bite costs (a betta's costs 7 and 12) */
    dmg: number;
    mood: number;
  };
  /** how readily it follows the player's fish out of curiosity (fish only; default 1) */
  curiosity?: number;
  /** extra lines for the store card (default: the blurb) */
  facts?: string[];
  /** base tail-beat rate of the swim animation (default 4.5; small zippy fish beat faster) */
  finBeat?: number;
  /** how much more waste it leaves after eating (default 1) */
  messy?: number;
  /** fish only: the only food it will eat (default: any) */
  diet?: "flake" | "pellet";
  /** chance (0..1) that a store delivery brings any at all (default: always) */
  rare?: number;
  /** what this species wants from the tank (plants, friends, space…); no function = always content */
  habitat?(t: HabitatContext): HabitatResult;
}
