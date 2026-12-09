// Global tuning constants, species data and the shop catalog.

export type TankSize = "small" | "medium" | "large";

/** The three tanks. Medium is the original tank, so saves from before sizes existed keep their tank. */
export const TANK_SIZES: Record<TankSize, { name: string; w: number; h: number; d: number; maxPets: number; maxItems: number; capacity: number }> = {
  small: { name: "Small", w: 5.6, h: 4, d: 3.2, maxPets: 12, maxItems: 10, capacity: 0.85 },
  medium: { name: "Medium", w: 8, h: 5, d: 4.2, maxPets: 30, maxItems: 16, capacity: 1 },
  large: { name: "Large", w: 10.4, h: 5.8, d: 4.8, maxPets: 40, maxItems: 24, capacity: 1.8 },
};

/** Which tank this device's save uses. Read once at load: buying a bigger tank saves and reloads the game. */
function savedTankSize(): TankSize {
  try {
    const raw = localStorage.getItem("splashscreen.save.v1") ?? localStorage.getItem("fishtank.save.v1");
    if (!raw) return "small"; // a brand-new game starts with the small tank
    const t = JSON.parse(raw)?.tank;
    return t === "small" || t === "large" ? t : "medium"; // older saves: the original (medium) tank
  } catch {
    return "small";
  }
}
export const TANK_SIZE: TankSize = savedTankSize();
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

export const MAX_FISH = SIZE.maxPets; // all pets: fish, shrimp and snails
export const MAX_ITEMS = SIZE.maxItems; // plants + decor (gear is separate)

export type SpeciesId =
  | "betta" | "guppy" | "tetra" | "goldfish" | "kuhli" | "silver" | "dwarf"
  | "cherry" | "amano" | "bamboo" | "vampire" | "ghost" | "crystal"
  | "nerite" | "mystery" | "ramshorn" | "mts" | "assassin" | "pond";

/** fish swim; shrimp and snails crawl on the gravel and the glass (shrimp also hop-swim) */
export type PetKind = "fish" | "shrimp" | "snail";

/** The species' one fixed look. Shape & colors live in src/models/fish/<species>.ts */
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
  variants: Variant[];
  /** shrimp & snails only */
  crawl?: CrawlDef;
  breeds?: BreedDef;
  /** big shrimp and snails can be swum / crawled as, like fish */
  rideable?: boolean;
  /** an assassin snail: hunts pest snails */
  hunts?: boolean;
  /** how readily it follows the player's fish out of curiosity (fish only; default 1) */
  curiosity?: number;
  /** extra lines for the store card (default: the blurb) */
  facts?: string[];
}

/** African dwarf frog looks: a body colour × a colour pattern (variant id "olive-spotted"), plus the rare albino */
export const DWARF_COLORS = [
  { id: "olive", name: "Olive", weight: 3 }, // greenish dorsal coloration
  { id: "brown", name: "Brown", weight: 3 }, // the common natural colour
  { id: "gray", name: "Gray", weight: 3 }, // gray or gray-brown
  { id: "tan", name: "Light Tan", weight: 2 }, // pale brown base
  { id: "olivegray", name: "Olive-Gray", weight: 2 }, // muted green-gray
  { id: "darkbrown", name: "Dark Brown", weight: 2 }, // deep brown
] as const;
export const DWARF_PATTERNS = [
  { id: "spotted", name: "Dark Spotted" }, // dark brown or black spots over a lighter base
  { id: "mottled", name: "Mottled" }, // irregular patches of olive, brown and gray
  { id: "lightmottled", name: "Light Mottled" }, // tan or beige with scattered dark markings
  { id: "paleventral", name: "Pale Ventral" }, // cream, beige or pale yellowish underside showing up the flanks
] as const;
const DWARF_VARIANTS: Variant[] = [
  ...DWARF_COLORS.flatMap((c) => DWARF_PATTERNS.map((p) => ({ id: `${c.id}-${p.id}`, name: `${c.name} ${p.name}`, weight: c.weight }))),
  { id: "albino", name: "Albino", extra: 300, weight: 1 },
];

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  betta: {
    id: "betta",
    kind: "fish",
    curiosity: 0.6,
    scientific: "Betta splendens",
    name: "Betta",
    price: 1200,
    blurb: "Flowing fins, slow & dramatic. Likes it warm.",
    speed: 0.55,
    turn: 1.6,
    size: 1.0,
    bioload: 1,
    hungerRate: 0.28,
    tempMin: 24,
    tempMax: 29,
    depth: [0.45, 0.95],
    schooling: false,
    lore: "Territorial loner. Flares and chases other bettas (and long-finned guppies), and swims up to gulp air.",
    needs: "Plants to hide in, and no other betta.",
    variants: [
      { id: "halfmoon-solid-red", name: "Red Halfmoon" },
    ],
  },
  guppy: {
    id: "guppy",
    kind: "fish",
    curiosity: 1.2,
    scientific: "Poecilia reticulata",
    name: "Fancy Guppy",
    price: 600,
    blurb: "Tiny & zippy with a big painted tail.",
    speed: 1.05,
    turn: 3.2,
    size: 0.62,
    bioload: 0.6,
    hungerRate: 0.33,
    tempMin: 22,
    tempMax: 28,
    depth: [0.35, 0.9],
    schooling: false,
    lore: "Playful and zippy: darts about and chases other guppies. Nervous around bettas.",
    needs: "Plants for cover, and a betta-free tank.",
    variants: [
      { id: "delta-solid-red", name: "Red Delta" },
    ],
  },
  tetra: {
    id: "tetra",
    kind: "fish",
    curiosity: 1.0,
    scientific: "Paracheirodon innesi",
    name: "Neon Tetra",
    price: 400,
    blurb: "Glowing stripe. Loves to school with friends!",
    speed: 1.2,
    turn: 3.8,
    size: 0.56,
    bioload: 0.4,
    hungerRate: 0.3,
    tempMin: 21,
    tempMax: 27,
    depth: [0.25, 0.75],
    schooling: true,
    lore: "Swims in a tight school and scatters when startled.",
    needs: "A school of 3 or more neon tetras.",
    variants: [
      { id: "neon", name: "Neon" },
    ],
  },
  goldfish: {
    id: "goldfish",
    kind: "fish",
    curiosity: 1.5,
    scientific: "Carassius auratus",
    name: "Fancy Goldfish",
    price: 1500,
    blurb: "Round & wobbly. Prefers cooler water and eats a lot.",
    speed: 0.5,
    turn: 1.4,
    size: 1.05,
    bioload: 2,
    hungerRate: 0.4,
    tempMin: 18,
    tempMax: 24,
    depth: [0.15, 0.7],
    schooling: false,
    lore: "Messy bottom-feeder: pecks the gravel, leaves extra waste and sometimes digs up plants.",
    needs: "Lots of room (an uncrowded tank) and cool water.",
    variants: [
      { id: "classic", name: "Orange Fantail" },
    ],
  },
  kuhli: {
    id: "kuhli",
    kind: "fish",
    curiosity: 0.7,
    scientific: "Pangio kuhlii",
    name: "Kuhli Loach",
    price: 700,
    blurb: "Shy striped eel-like bottom dweller. Likes friends.",
    speed: 0.75,
    turn: 3,
    size: 0.9,
    bioload: 0.5,
    hungerRate: 0.3,
    tempMin: 24,
    tempMax: 30,
    depth: [0.0, 0.2],
    schooling: false,
    lore: "Slinky night owl that wriggles along the bottom and slips between plants and decor.",
    needs: "Plants to hide in, and 2 or more kuhli loaches for company.",
    variants: [
      { id: "banded", name: "Banded" },
    ],
  },
  dwarf: {
    id: "dwarf",
    kind: "fish",
    curiosity: 0.8,
    scientific: "Hymenochirus boettgeri",
    name: "African Dwarf Frog",
    price: 800,
    blurb: "A tiny, fully aquatic frog. Hops along the bottom and pops up for air.",
    speed: 0.6,
    turn: 3,
    size: 0.55,
    bioload: 0.4,
    hungerRate: 0.25,
    tempMin: 22,
    tempMax: 28,
    depth: [0.0, 0.4],
    schooling: false,
    lore: "Gentle, nearsighted little frog that kicks around the bottom, rests on plants and swims up to gulp air.",
    needs: "Plants to rest on, and 2 or more dwarf frogs for company.",
    variants: DWARF_VARIANTS,
  },
  silver: {
    id: "silver",
    kind: "fish",
    curiosity: 0.9,
    scientific: "Metynnis argenteus",
    name: "Silver Dollar",
    price: 900,
    blurb: "Tall, shiny and round. Schools in a flashing shoal.",
    speed: 1.0,
    turn: 3,
    size: 0.95,
    bioload: 1.2,
    hungerRate: 0.35,
    tempMin: 22,
    tempMax: 28,
    depth: [0.25, 0.8],
    schooling: true,
    lore: "Peaceful, flashy shoaler that cruises the middle of the tank in a group, and nibbles on plants now and then.",
    needs: "A school of 3 or more silver dollars, and room to swim. Keep spare plants: they nibble them.",
    variants: [
      { id: "classic", name: "Silver" },
    ],
  },

  // ---------------------------------------------------------------- freshwater shrimp
  cherry: {
    lore: "Busy little grazer that pecks at everything. Breeds in a clean, happy tank.",
    needs: "A clean tank, and a bit of company.",
    id: "cherry", kind: "shrimp", scientific: "Neocaridina davidi", name: "Cherry Shrimp", price: 250,
    blurb: "Hardy little grazers in red, blue, yellow or orange.",
    facts: ["Hardy: copes with lots of water conditions", "Breeds when the tank is clean & everyone is happy"],
    speed: 0.7, turn: 4, size: 0.2, bioload: 0.25, hungerRate: 0.12, tempMin: 20, tempMax: 27, depth: [0, 0], schooling: false,
    variants: [
      { id: "red", name: "Red", weight: 4 },
      { id: "orange", name: "Orange Sunkist", extra: 50, weight: 3 },
      { id: "yellow", name: "Yellow", extra: 50, weight: 3 },
      { id: "blue", name: "Blue Dream", extra: 150, weight: 1 },
    ],
    crawl: { speed: 0.22, turn: 5, climb: 0.18, hop: 0.12, tidy: 0.0015, graze: 0.07 },
    breeds: { when: "clean", max: 10, need: 2 },
  },
  amano: {
    lore: "Scrubs algae off the glass and plants. Rarely breeds at home.",
    needs: "Algae to eat and cover to hide in.",
    id: "amano", kind: "shrimp", scientific: "Caridina multidentata", name: "Amano Shrimp", price: 400,
    blurb: "The workhorse algae eater. Clear body with speckles.",
    facts: ["Slightly bigger than cherry shrimp", "Scrubs algae off the glass", "Rarely breeds in a home tank"],
    speed: 0.7, turn: 4, size: 0.3, bioload: 0.4, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
    variants: [{ id: "amano", name: "Amano" }],
    crawl: { speed: 0.26, turn: 5, climb: 0.3, hop: 0.07, tidy: 0.003, graze: 0.07 },
  },
  bamboo: {
    lore: "Calm filter feeder: perches in the flow and combs food from the water with its fans.",
    needs: "Peaceful tank mates and food drifting in the water.",
    id: "bamboo", kind: "shrimp", scientific: "Atyopsis moluccensis", name: "Bamboo Shrimp", price: 1100,
    blurb: "A big, peaceful filter feeder with fan-like hands.",
    facts: ["Catches tiny food from the water with its fans", "Big & calm: you can crawl as it 🕹️"],
    speed: 0.9, turn: 3, size: 0.55, bioload: 0.8, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
    variants: [{ id: "bamboo", name: "Bamboo" }],
    crawl: { speed: 0.2, turn: 3, climb: 0.06, hop: 0.05, tidy: 0.0006, graze: 0.07 },
    rideable: true,
  },
  vampire: {
    lore: "Big, gentle and nocturnal-ish. Catches drifting scraps with its fans.",
    needs: "Peaceful tank mates and food drifting in the water.",
    id: "vampire", kind: "shrimp", scientific: "Atya gabonensis", name: "Vampire Shrimp", price: 1400,
    blurb: "A gentle giant (not scary!) that catches drifting bits with its fans.",
    facts: ["Dark, speckled and very calm", "Filter feeds from the current", "Big & calm: you can crawl as it 🕹️"],
    speed: 0.9, turn: 3, size: 0.6, bioload: 0.9, hungerRate: 0.12, tempMin: 22, tempMax: 27, depth: [0, 0], schooling: false,
    variants: [{ id: "vampire", name: "Vampire" }],
    crawl: { speed: 0.18, turn: 3, climb: 0.05, hop: 0.05, tidy: 0.0006, graze: 0.07 },
    rideable: true,
  },
  ghost: {
    lore: "Clear scavenger that picks over the gravel and takes short swims.",
    needs: "Leftovers on the gravel.",
    id: "ghost", kind: "shrimp", scientific: "Palaemonetes paludosus", name: "Ghost Shrimp", price: 150,
    blurb: "Inexpensive see-through scavengers.",
    facts: ["Glass-clear: you can see its insides", "Cleans up leftovers on the gravel"],
    speed: 0.7, turn: 4, size: 0.28, bioload: 0.3, hungerRate: 0.12, tempMin: 20, tempMax: 28, depth: [0, 0], schooling: false,
    variants: [{ id: "ghost", name: "Ghost" }],
    crawl: { speed: 0.22, turn: 5, climb: 0.12, hop: 0.16, tidy: 0.0018, graze: 0.07 },
  },

  crystal: {
    lore: "A prized banded shrimp: fussy about clean water, and not easy to breed.",
    needs: "Very clean water (above 75%) and a cool-to-mild tank.",
    id: "crystal", kind: "shrimp", scientific: "Caridina cantonensis", name: "Crystal Red Shrimp", price: 600,
    blurb: "A premium shrimp with bold red and white bands.",
    facts: ["Striking red and white bands", "Fussy: unhappy if the water gets dirty", "Grazes the glass and gravel"],
    speed: 0.7, turn: 4, size: 0.24, bioload: 0.3, hungerRate: 0.12, tempMin: 21, tempMax: 25, depth: [0, 0], schooling: false,
    variants: [{ id: "crystal", name: "Crystal Red" }],
    crawl: { speed: 0.22, turn: 5, climb: 0.2, hop: 0.1, tidy: 0.0016, graze: 0.07 },
  },

  // ---------------------------------------------------------------- snails
  nerite: {
    lore: "Grazes algae off the glass and decor. Won't multiply in fresh water.",
    needs: "Algae, and a clean tank.",
    id: "nerite", kind: "snail", scientific: "Neritina spp.", name: "Nerite Snail", price: 350,
    blurb: "A top algae eater that won't overbreed in fresh water.",
    facts: ["Cleans algae off the glass", "Won't take over the tank"],
    speed: 0.1, turn: 2.5, size: 0.2, bioload: 0.35, hungerRate: 0.1, tempMin: 21, tempMax: 28, depth: [0, 0], schooling: false,
    variants: [{ id: "zebra", name: "Zebra" }, { id: "tiger", name: "Tiger", extra: 50 }],
    crawl: { speed: 0.055, turn: 2.5, climb: 0.5, hop: 0, tidy: 0.003, graze: 0.06 },
  },
  mystery: {
    lore: "Big and slow: eats algae and leftovers and holds a breathing tube up toward the surface.",
    needs: "Space, algae and leftovers.",
    id: "mystery", kind: "snail", scientific: "Pomacea spp.", name: "Mystery Snail", price: 600,
    blurb: "A big, colorful snail that eats algae and leftovers.",
    facts: ["Big & colorful: you can crawl as it 🕹️", "Cleans algae and leftover food"],
    speed: 0.08, turn: 2, size: 0.34, bioload: 0.7, hungerRate: 0.1, tempMin: 20, tempMax: 27, depth: [0, 0], schooling: false,
    variants: [
      { id: "gold", name: "Gold", weight: 4 },
      { id: "ivory", name: "Ivory", extra: 50, weight: 3 },
      { id: "blue", name: "Blue", extra: 100, weight: 2 },
      { id: "purple", name: "Purple", extra: 150, weight: 1 },
    ],
    crawl: { speed: 0.066, turn: 2, climb: 0.4, hop: 0, tidy: 0.002, graze: 0.06 },
    rideable: true,
  },
  ramshorn: {
    lore: "Tiny coiled snail that eats algae and old plant bits. Booms when food is plentiful.",
    needs: "Not too much food, or it multiplies.",
    id: "ramshorn", kind: "snail", scientific: "Planorbidae", name: "Ramshorn Snail", price: 150,
    blurb: "A tiny coiled snail. Eats algae and old plant bits.",
    facts: ["Breeds fast when the tank is dirty or overfed", "Add an assassin snail to keep it in check"],
    speed: 0.1, turn: 2.5, size: 0.18, bioload: 0.25, hungerRate: 0.1, tempMin: 20, tempMax: 28, depth: [0, 0], schooling: false,
    variants: [
      { id: "brown", name: "Brown", weight: 4 },
      { id: "red", name: "Red", extra: 50, weight: 2 },
      { id: "pink", name: "Pink", extra: 50, weight: 2 },
      { id: "blue", name: "Blue", extra: 100, weight: 1 },
    ],
    crawl: { speed: 0.055, turn: 2.5, climb: 0.5, hop: 0, tidy: 0.002, graze: 0.06 },
    breeds: { when: "dirty", max: 8, need: 1 },
  },
  mts: {
    lore: "Cone-shaped snail that works the gravel. Gives live birth when there is lots of food.",
    needs: "Not too much food, or it multiplies.",
    id: "mts", kind: "snail", scientific: "Melanoides tuberculata", name: "Malaysian Trumpet Snail", price: 100,
    blurb: "A cone-shaped snail that works the gravel at night.",
    facts: ["Stirs and airs out the gravel", "Gives live birth, fast, if there's lots of food"],
    speed: 0.08, turn: 2.5, size: 0.24, bioload: 0.25, hungerRate: 0.1, tempMin: 20, tempMax: 28, depth: [0, 0], schooling: false,
    variants: [{ id: "trumpet", name: "Trumpet" }],
    crawl: { speed: 0.05, turn: 2.5, climb: 0.1, hop: 0, tidy: 0.0015, graze: 0.06 },
    breeds: { when: "dirty", max: 8, need: 1 },
  },
  assassin: {
    lore: "Striped hunter that eats pest snails (ramshorn, trumpet, pond).",
    needs: "Pest snails to hunt.",
    id: "assassin", kind: "snail", scientific: "Clea helena", name: "Assassin Snail", price: 450,
    blurb: "A striped hunter that eats other snails.",
    facts: ["Eats pest snails (ramshorn, trumpet, pond)", "Leaves your nerites and mysteries alone"],
    speed: 0.1, turn: 2.5, size: 0.24, bioload: 0.3, hungerRate: 0.1, tempMin: 22, tempMax: 28, depth: [0, 0], schooling: false,
    variants: [{ id: "assassin", name: "Assassin" }],
    crawl: { speed: 0.066, turn: 2.5, climb: 0.15, hop: 0, tidy: 0.0006, graze: 0.06 },
    hunts: true,
  },
  pond: {
    lore: "Small hitchhiker that eats algae and waste. Booms when the tank is overfed.",
    needs: "Not too much food, or it multiplies.",
    id: "pond", kind: "snail", scientific: "Physa & Lymnaea spp.", name: "Bladder & Pond Snail", price: 80,
    blurb: "Small hitchhiker snails that eat algae and waste.",
    facts: ["Often sneak in on live plants", "Overfeeding makes them boom"],
    speed: 0.1, turn: 2.5, size: 0.2, bioload: 0.25, hungerRate: 0.1, tempMin: 18, tempMax: 26, depth: [0, 0], schooling: false,
    variants: [{ id: "pond", name: "Pond" }],
    crawl: { speed: 0.061, turn: 2.5, climb: 0.5, hop: 0, tidy: 0.002, graze: 0.06 },
    breeds: { when: "dirty", max: 8, need: 1 },
  },
};

// ------------------------------------------------------------------ betta designer
// A betta is described by tail type + color pattern (+ color for solid & butterfly).
// Variant ids look like "crowntail-koi" or "halfmoon-butterfly-blue".
export type BettaTail = "halfmoon" | "crowntail" | "plakat" | "veiltail" | "delta";
export type BettaPattern = "solid" | "marble" | "butterfly" | "koi";
export type BettaColor =
  | "red" | "wine" | "copper"
  | "blue" | "steel" | "turquoise" | "green"
  | "black" | "white" | "pink"
  | "mustard" | "yellow" | "orange" | "purple" | "lavender"
  | "rose" | "mustardgas"
  // Marble color combinations
  | "bluewhite" | "redblack" | "panda" | "iridescent";

export const BETTA_TAILS: { id: BettaTail; name: string; note: string }[] = [
  { id: "halfmoon", name: "Halfmoon", note: "180° spread" },
  { id: "crowntail", name: "Crowntail", note: "Fringed rays" },
  { id: "plakat", name: "Plakat", note: "Short-finned" },
  { id: "veiltail", name: "Veiltail", note: "Long & flowing" },
  { id: "delta", name: "Delta", note: "Broad fan" },
];
export const BETTA_PATTERNS: { id: BettaPattern; name: string; note: string; colored: boolean }[] = [
  { id: "solid", name: "Solid", note: "One color on body and fins", colored: true },
  { id: "marble", name: "Marble", note: "Irregular splotches, unique to each fish", colored: true },
  { id: "butterfly", name: "Butterfly", note: "Contrasting band on the outer fins, unique to each fish", colored: true },
  { id: "koi", name: "Koi", note: "Orange, black & white patches, unique to each fish", colored: false },
];
export interface BettaColorDef {
  id: BettaColor;
  name: string;
  hex: number;
  group: string;
  /** iridescent sheen color that shimmers along the back */
  sheen?: number;
  /** also offered for the Butterfly pattern (the full list is for Solid only) */
  butterfly?: boolean;
  /** only offered for Butterfly (not part of the Solid list) */
  butterflyOnly?: boolean;
  /** a Marble color combination: base color plus layered patches */
  marble?: MarbleMix;
  /** group heading in the Butterfly picker */
  bfGroup?: string;
  /** inner fin color when it differs from the body (two-tone Butterfly) */
  finHex?: number;
  /** short name used in the fish's title, e.g. "Panda" → "Panda Marble Halfmoon" */
  short?: string;
  /** colors drawn in the swatch (split diagonally) */
  swatch?: number[];
}

/** One layer of Marble patches: noise above `lo`..`hi` blends toward `hex`. */
export interface MarbleLayer {
  hex: number;
  freq: number;
  lo: number;
  hi: number;
  /** which noise field (layers with the same field nest inside each other) */
  field: number;
  /** extra coverage on the fins */
  finBias?: number;
}
export interface MarbleMix {
  base: number;
  layers: MarbleLayer[];
  sheen?: number;
}
export const BETTA_COLORS: BettaColorDef[] = [
  { id: "red", name: "Bright Red", hex: 0xd01e2a, group: "Reds", butterfly: true, bfGroup: "Classic" },
  { id: "wine", name: "Wine Red", hex: 0x6e1424, group: "Reds" },
  { id: "copper", name: "Copper", hex: 0xb4562a, group: "Reds", sheen: 0xf0b25a },
  { id: "blue", name: "Royal Blue", hex: 0x2a55d0, group: "Blues & greens", butterfly: true, bfGroup: "Classic" },
  { id: "steel", name: "Steel Blue", hex: 0x5a80aa, group: "Blues & greens", sheen: 0xcfe2f2, butterfly: true, bfGroup: "Classic" },
  { id: "turquoise", name: "Turquoise", hex: 0x1fa8a8, group: "Blues & greens", sheen: 0x8ff0d8, butterfly: true, bfGroup: "Fancy" },
  { id: "green", name: "Green", hex: 0x2c8c5e, group: "Blues & greens", sheen: 0x6fd6c8 },
  { id: "black", name: "Black (Melano)", hex: 0x16161c, group: "Neutrals & lights", butterfly: true, bfGroup: "Classic" },
  { id: "white", name: "Opaque White", hex: 0xf2f1ec, group: "Neutrals & lights" },
  { id: "pink", name: "Pastel", hex: 0xf4b6cf, group: "Neutrals & lights" },
  { id: "mustard", name: "Mustard", hex: 0xc99a1e, group: "Warm & rare" },
  { id: "yellow", name: "Super Yellow", hex: 0xf3d23a, group: "Warm & rare" },
  { id: "orange", name: "Orange", hex: 0xf0741e, group: "Warm & rare", butterfly: true, bfGroup: "Fancy" },
  { id: "purple", name: "Purple", hex: 0x7a3cae, group: "Warm & rare", butterfly: true, bfGroup: "Fancy" },
  { id: "lavender", name: "Lavender", hex: 0xb39be0, group: "Warm & rare" },
  // brighter pink so it stands out against the Butterfly's white band
  { id: "rose", name: "Pink", hex: 0xff6fb5, group: "", butterfly: true, butterflyOnly: true, bfGroup: "Fancy" },
  // two-tone: blue body with mustard inner fins
  { id: "mustardgas", name: "Mustard Gas", hex: 0x2a4f9a, finHex: 0xd9a21e, group: "", butterfly: true, butterflyOnly: true, bfGroup: "Fancy", swatch: [0x2a4f9a, 0xd9a21e] },

  // ---- Marble combinations (patches are random per fish)
  {
    id: "bluewhite", name: "Blue & White", short: "Blue", hex: 0x1d3a7a, group: "", swatch: [0xf0f3f9, 0x86a6e0, 0x1d3a7a],
    // pale blue halos around deep blue cores, like a marble that is still coloring in
    marble: { base: 0xf0f3f9, layers: [{ hex: 0x86a6e0, freq: 6.5, lo: 0.36, hi: 0.5, field: 0 }, { hex: 0x1d3a7a, freq: 6.5, lo: 0.52, hi: 0.66, field: 0 }] },
  },
  {
    id: "redblack", name: "Red, White & Black", short: "Red", hex: 0xc41e2a, group: "", swatch: [0xf6efe8, 0xc41e2a, 0x16161c],
    marble: { base: 0xf6efe8, layers: [{ hex: 0xc41e2a, freq: 5.5, lo: 0.42, hi: 0.56, field: 0, finBias: 0.06 }, { hex: 0x16161c, freq: 7, lo: 0.62, hi: 0.71, field: 1 }] },
  },
  {
    id: "panda", name: "Black & White (Panda)", short: "Panda", hex: 0x18181e, group: "", swatch: [0xf2f1ec, 0x18181e],
    marble: { base: 0xf2f1ec, layers: [{ hex: 0x18181e, freq: 6, lo: 0.45, hi: 0.55, field: 0, finBias: 0.1 }] },
  },
  {
    id: "iridescent", name: "Iridescent Mix", short: "Iridescent", hex: 0x1f9aa0, group: "", swatch: [0x1f9aa0, 0x2c8c5e, 0xb4562a],
    marble: { base: 0x1f9aa0, sheen: 0x9ff0e0, layers: [{ hex: 0x2c8c5e, freq: 5.5, lo: 0.4, hi: 0.55, field: 0 }, { hex: 0xb4562a, freq: 7, lo: 0.6, hi: 0.7, field: 1 }] },
  },
];

/** Colors offered for a pattern: Solid gets the 15 lines, Butterfly 4, Marble its combinations. */
export function colorsFor(pattern: BettaPattern): BettaColorDef[] {
  if (pattern === "marble") return BETTA_COLORS.filter((c) => c.marble);
  if (pattern === "butterfly") return BETTA_COLORS.filter((c) => c.butterfly);
  if (pattern === "solid") return BETTA_COLORS.filter((c) => !c.butterflyOnly && !c.marble);
  return [];
}

/** Butterfly outer fin band */
export type BettaBand = "white" | "clear" | "yellow";
export const BETTA_BANDS: { id: BettaBand; name: string; hex: number; note: string }[] = [
  { id: "white", name: "White", hex: 0xf8f6f2, note: "Clean white edge" },
  { id: "clear", name: "Clear", hex: 0xdfeef2, note: "See-through edge" },
  { id: "yellow", name: "Pale Yellow", hex: 0xf4e49c, note: "Soft yellow edge" },
];

export interface BettaLook {
  tail: BettaTail;
  pattern: BettaPattern;
  color: BettaColor;
  /** Butterfly only */
  band?: BettaBand;
}

export function bettaVariant(l: BettaLook) {
  const colored = BETTA_PATTERNS.find((p) => p.id === l.pattern)!.colored;
  if (l.pattern === "butterfly") return `${l.tail}-butterfly-${l.color}-${l.band ?? "white"}`;
  return colored ? `${l.tail}-${l.pattern}-${l.color}` : `${l.tail}-${l.pattern}`;
}

/** Parse a betta variant id (unknown or old ids fall back to a sensible look). */
export function parseBetta(variant: string | undefined): BettaLook {
  if (variant === "blossom") return { tail: "halfmoon", pattern: "solid", color: "pink" }; // pre-designer saves
  const [t, p, c, bd] = (variant ?? "").split("-");
  const pattern = BETTA_PATTERNS.some((x) => x.id === p) ? (p as BettaPattern) : "solid";
  // each pattern has its own colors; an unknown or mismatched color falls back to the first
  const offered = colorsFor(pattern);
  const col = offered.find((x) => x.id === c) ?? offered[0];
  return {
    tail: BETTA_TAILS.some((x) => x.id === t) ? (t as BettaTail) : "halfmoon",
    pattern,
    color: col ? col.id : "red",
    ...(pattern === "butterfly" ? { band: BETTA_BANDS.some((x) => x.id === bd) ? (bd as BettaBand) : "white" } : {}),
  };
}

/** Normalize a saved variant id for a species. */
export function normalizeVariant(species: SpeciesId, variant: string | undefined) {
  if (species === "betta") return bettaVariant(parseBetta(variant));
  if (species === "guppy") return guppyVariant(parseGuppy(variant));
  const vs = SPECIES[species].variants;
  return (vs.find((v) => v.id === variant) ?? vs[0]).id;
}

/** Display name of a fish look, e.g. "Blue Butterfly Delta" or "Neon". */
export function variantName(species: SpeciesId, variant: string | undefined) {
  if (species === "guppy") {
    const g = parseGuppy(variant);
    const tail = GUPPY_TAILS.find((x) => x.id === g.tail)!.name;
    const cd = GUPPY_COLORS.find((x) => x.id === g.color)!;
    const col = cd.short ?? cd.name;
    return g.pattern === "solid" ? `${col} ${tail}` : `${col} ${GUPPY_PATTERNS.find((x) => x.id === g.pattern)!.name} ${tail}`;
  }
  if (species !== "betta") {
    const vs = SPECIES[species].variants;
    return (vs.find((v) => v.id === variant) ?? vs[0]).name;
  }
  const l = parseBetta(variant);
  const tail = BETTA_TAILS.find((x) => x.id === l.tail)!.name;
  const pat = BETTA_PATTERNS.find((x) => x.id === l.pattern)!;
  const cd = BETTA_COLORS.find((x) => x.id === l.color)!;
  const col = cd.short ?? cd.name.replace(/ \(.*\)/, "");
  if (l.pattern === "solid") return `${col} ${tail}`;
  // e.g. "Black/Clear Butterfly Halfmoon": body color / band
  if (l.pattern === "butterfly") return `${col}/${BETTA_BANDS.find((b) => b.id === (l.band ?? "white"))!.name} Butterfly ${tail}`;
  if (pat.colored) return `${col} ${pat.name} ${tail}`;
  return `${pat.name} ${tail}`;
}

/** Full name of a pet: "Blue Dream Cherry Shrimp", "Red Halfmoon Betta", or just "Neon Tetra". */
export function petTitle(species: SpeciesId, variant: string | undefined) {
  const sp = SPECIES[species];
  return species === "betta" || species === "guppy" || sp.variants.length > 1 ? `${variantName(species, variant)} ${sp.name}` : sp.name;
}

// ------------------------------------------------------------------ guppy designer
// A guppy is described by caudal (tail) fin shape + color pattern + color.
// Variant ids look like "delta-solid-red" or "lyre-cobra-blue".
export type GuppyTail = "delta" | "fan" | "veil" | "doublesword" | "round" | "lyre";
export type GuppyPattern = "solid" | "cobra" | "grass" | "mosaic" | "tuxedo" | "halfblack";
export type GuppyColor = "red" | "blue" | "yellow" | "green" | "purple" | "black" | "orange" | "multi";

export const GUPPY_TAILS: { id: GuppyTail; name: string; note: string }[] = [
  { id: "delta", name: "Delta", note: "Broad triangular tail" },
  { id: "fan", name: "Fan", note: "Wide, fan-shaped tail" },
  { id: "veil", name: "Veil", note: "Long, flowing tail" },
  { id: "doublesword", name: "Double Sword", note: "Two elongated tail extensions" },
  { id: "round", name: "Round", note: "Rounded, circular tail" },
  { id: "lyre", name: "Lyre", note: "Two curved extensions like a lyre" },
];
export const GUPPY_PATTERNS: { id: GuppyPattern; name: string; note: string; seeded: boolean }[] = [
  { id: "solid", name: "Solid", note: "Predominantly one color", seeded: false },
  { id: "cobra", name: "Cobra", note: "Reticulated, snakeskin-like chain markings, unique to each fish", seeded: true },
  { id: "grass", name: "Grass", note: "Small, fine spots on the tail, unique to each fish", seeded: true },
  { id: "mosaic", name: "Mosaic", note: "Large irregular patches and markings, unique to each fish", seeded: true },
  { id: "tuxedo", name: "Tuxedo", note: "Dark coloration covering much of the rear body", seeded: false },
  { id: "halfblack", name: "Half-black", note: "Dark rear half contrasting with the front", seeded: false },
];
export interface GuppyColorDef {
  id: GuppyColor;
  name: string;
  /** fin color near the body */
  hex: number;
  /** fin color toward the edge */
  edge: number;
  /** short name used in the fish's title */
  short?: string;
  /** colors drawn in the swatch */
  swatch?: number[];
}
export const GUPPY_COLORS: GuppyColorDef[] = [
  { id: "red", name: "Red", hex: 0xe0301f, edge: 0xff8a4a },
  { id: "blue", name: "Blue", hex: 0x2a5fd8, edge: 0x7ab8ff },
  { id: "yellow", name: "Yellow / Gold", short: "Gold", hex: 0xf2b822, edge: 0xfff0a0 },
  { id: "green", name: "Green", hex: 0x2fa860, edge: 0x9be8a0 },
  { id: "purple", name: "Purple", hex: 0x7a3cc0, edge: 0xc59cf0 },
  { id: "black", name: "Black", hex: 0x1c1c24, edge: 0x5a5a6c },
  { id: "orange", name: "Orange", hex: 0xf27a1e, edge: 0xffc080 },
  { id: "multi", name: "Multicolored", short: "Multicolor", hex: 0xe0409a, edge: 0x2ab0e8, swatch: [0xe0409a, 0xff9a2a, 0x2ab0e8] },
];

export interface GuppyLook {
  tail: GuppyTail;
  pattern: GuppyPattern;
  color: GuppyColor;
}
export const guppyVariant = (l: GuppyLook) => `${l.tail}-${l.pattern}-${l.color}`;

/** Parse a guppy variant id (unknown or old ids, like the pre-designer "sunset", fall back to a Red Delta). */
export function parseGuppy(variant: string | undefined): GuppyLook {
  const [t, p, c] = (variant ?? "").split("-");
  return {
    tail: GUPPY_TAILS.some((x) => x.id === t) ? (t as GuppyTail) : "delta",
    pattern: GUPPY_PATTERNS.some((x) => x.id === p) ? (p as GuppyPattern) : "solid",
    color: GUPPY_COLORS.some((x) => x.id === c) ? (c as GuppyColor) : "red",
  };
}

/** A fresh random pattern seed for a new fish (1..999999). */
export const randomSeed = () => 1 + Math.floor(Math.random() * 999999);

/** Overall fish scale: smaller than before so tanks feel roomier. */
export const BASE_FISH_SCALE = 0.85;
/** Each fish's own size, from its seed: 0.85×–1.15× of its species size (same seed, same size). */
export function sizeFromSeed(seed: number): number {
  const h = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return 0.85 + (h - Math.floor(h)) * 0.3;
}

// ------------------------------------------------------------------ pet store
/** How the store's fish tanks are stocked. Times are real minutes. */
export const STORE = {
  /** tanks get a fresh batch of fish this often */
  restockMinutes: 8,
  /** chance each unsold fish was "sold" while the delivery was away (the rest stay, and the tank is topped up) */
  soldChance: 0.4,
  /** chance a tank is out of stock after a delivery (only when every fish sold)… */
  outOfStockChance: 0.2,
  /** …and how soon an empty / sold-out tank gets its next delivery */
  emptyRestockMinutes: 3,
  /** fish per tank [min, max] */
  stock: {
    betta: [2, 4], guppy: [2, 5], tetra: [3, 6], goldfish: [1, 3], kuhli: [2, 5], silver: [2, 4], dwarf: [2, 4],
    cherry: [4, 8], amano: [2, 4], bamboo: [1, 2], vampire: [1, 2], ghost: [4, 8], crystal: [2, 4],
    nerite: [2, 4], mystery: [1, 3], ramshorn: [3, 6], mts: [4, 8], assassin: [2, 4], pond: [3, 6],
  } as Record<SpeciesId, [number, number]>,
};

const pickWeighted = <T,>(items: [T, number][]): T => {
  let r = Math.random() * items.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of items) if ((r -= w) <= 0) return v;
  return items[items.length - 1][0];
};

/** A random betta look for the store (rarer patterns turn up less often). */
export function randomBettaVariant(): string {
  const tail = BETTA_TAILS[Math.floor(Math.random() * BETTA_TAILS.length)].id;
  const pattern = pickWeighted<BettaPattern>([["solid", 40], ["butterfly", 25], ["marble", 20], ["koi", 15]]);
  const colors = colorsFor(pattern);
  const color = (colors.length ? colors[Math.floor(Math.random() * colors.length)].id : "red") as BettaColor;
  const band = pickWeighted<BettaBand>([["white", 50], ["yellow", 25], ["clear", 25]]);
  return bettaVariant({ tail, pattern, color, band });
}

/** A random guppy look for the store (rarer patterns turn up less often). */
export function randomGuppyVariant(): string {
  const tail = GUPPY_TAILS[Math.floor(Math.random() * GUPPY_TAILS.length)].id;
  const pattern = pickWeighted<GuppyPattern>([["solid", 35], ["tuxedo", 15], ["halfblack", 15], ["grass", 15], ["cobra", 12], ["mosaic", 8]]);
  const color = GUPPY_COLORS[Math.floor(Math.random() * GUPPY_COLORS.length)].id;
  return guppyVariant({ tail, pattern, color });
}

/** A few facts about one pet's look for the store card. */
export function lookFacts(species: SpeciesId, variant: string): string[] {
  if (species === "betta") {
    const l = parseBetta(variant);
    const t = BETTA_TAILS.find((x) => x.id === l.tail)!;
    const p = BETTA_PATTERNS.find((x) => x.id === l.pattern)!;
    return [`${t.name}: ${t.note}`, `${p.name}: ${p.note}`];
  }
  if (species === "guppy") {
    const l = parseGuppy(variant);
    const t = GUPPY_TAILS.find((x) => x.id === l.tail)!;
    const p = GUPPY_PATTERNS.find((x) => x.id === l.pattern)!;
    return [`${t.name} tail: ${t.note}`, `${p.name}: ${p.note}`];
  }
  return SPECIES[species].facts ?? [SPECIES[species].blurb];
}

/** A random look for a store pet (rarer colors turn up less often). */
export function randomVariant(species: SpeciesId): string {
  if (species === "betta") return randomBettaVariant();
  if (species === "guppy") return randomGuppyVariant();
  return pickWeighted(SPECIES[species].variants.map((v) => [v.id, v.weight ?? 3] as [string, number]));
}

/** Store price of one pet: species price plus a little extra for rare looks. */
export function stockPrice(species: SpeciesId, variant: string) {
  let p = SPECIES[species].price;
  if (species === "guppy") {
    const g = parseGuppy(variant);
    if (g.pattern === "cobra" || g.pattern === "mosaic") p += 150;
    if (g.tail === "doublesword" || g.tail === "lyre") p += 100;
    if (g.color === "multi") p += 100;
    return p;
  }
  if (species !== "betta") return p + (SPECIES[species].variants.find((v) => v.id === variant)?.extra ?? 0);
  const l = parseBetta(variant);
  if (l.pattern === "koi") p += 300;
  if (l.pattern === "marble") p += 200;
  if (l.tail === "crowntail") p += 200;
  if (l.band === "clear") p += 200;
  if (l.color === "mustardgas") p += 200;
  return p;
}

export type ItemKind = "plant" | "decor" | "gear" | "food" | "care";

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** scientific (Latin) name, for plants */
  scientific?: string;
  price: number; // cents
  blurb: string;
  /** plant oxygen production per second */
  o2?: number;
  /** footprint radius for fish avoidance */
  radius?: number;
  height?: number;
  /**
   * Tight collision shapes, in the model's own coordinates (x, z from the item's origin; r radius; h height above the gravel).
   * Pets are blocked by each circle below its height (so they swim over, under and around the model, not a big round blob).
   * `walk` shapes are low enough for snails and shrimp to crawl up onto: they climb over the top instead of being pushed round.
   */
  parts?: { x: number; z: number; r: number; h: number; walk?: boolean }[];
  /** only for crawling pets to stand on (leaves, moss): fish ignore it */
  soft?: boolean;
  /**
   * A hollow hideout pets can swim into. The room inside is a circle (centre cx, cz from the item's origin before it is
   * turned, radius r, height h); the doorway faces local angle `door` (0 = toward the front glass) with half-width doorW
   * and height doorH.
   */
  hollow?: { cx: number; cz: number; r: number; h: number; door: number; doorW: number; doorH: number };
  /** a plant that floats on the water surface instead of rooting in the gravel */
  floating?: boolean;
  unique?: boolean;
  requires?: string;
  food?: { type: FoodType; amount: number };
  /** fish care supplies (medicine doses) */
  care?: { type: "medicine" | "conditioner"; amount: number };
}

/** Tank Light brightness levels: label and strength (1 = the original light) */
export const LIGHT_LEVELS = [
  { name: "Low", power: 0.6 },
  { name: "Medium", power: 1 },
  { name: "High", power: 1.4 },
] as const;
/** RGB presets for the Lv 2 light (any colour can be picked too) */
export const LIGHT_COLORS = [0xeaf6ff, 0xfff1c9, 0xff9a62, 0xff5a7a, 0xc07bff, 0x6aa8ff, 0x4de3d0, 0x6fe07a];
export const LIGHT_WHITE = 0xeaf6ff;
/** the dim blue glow of Lv 3's moonlight mode */
export const LIGHT_MOON = 0x7aa0ff;

export type FoodType = "flake" | "pellet";

export const CATALOG: CatalogItem[] = [
  { id: "grass", kind: "plant", name: "Ribbon Grass", scientific: "Vallisneria spiralis", price: 300, blurb: "Tall swaying ribbons. +O₂", o2: 0.16, radius: 0.35, height: 3 },
  { id: "fern", kind: "plant", name: "Fern Stem", scientific: "Microsorum pteropus", price: 400, blurb: "Leafy stems with lots of leaves. +O₂", o2: 0.2, radius: 0.35, height: 2.6 },
  { id: "sword", kind: "plant", name: "Sword Plant", scientific: "Echinodorus bleheri", price: 500, blurb: "Big broad leaves. ++O₂", o2: 0.26, radius: 0.55, height: 2.2, parts: [{ x: 0, z: 0, r: 0.28, h: 2.2 }] },
  { id: "moss", kind: "plant", name: "Java Moss Carpet", scientific: "Taxiphyllum barbieri", price: 350, blurb: "A soft green mat for the floor. +O₂", o2: 0.12, radius: 0.6, height: 0.25, parts: [{ x: 0, z: 0, r: 0.6, h: 0.25, walk: true }], soft: true },
  { id: "anubias", kind: "plant", name: "Anubias", scientific: "Anubias barteri", price: 450, blurb: "Thick, dark, rounded leaves. +O₂", o2: 0.18, radius: 0.4, height: 1.1, parts: [{ x: 0, z: 0, r: 0.38, h: 0.4, walk: true }], soft: true },
  { id: "duckweed", kind: "plant", name: "Duckweed", scientific: "Lemna minor", price: 250, blurb: "Tiny leaves floating on the surface. +O₂", o2: 0.1, radius: 0.5, height: 0.05, floating: true },
  { id: "rocks", kind: "decor", name: "Pebble Rocks", price: 200, blurb: "A cozy rock pile.", radius: 0.55, height: 0.7, parts: [{ x: 0, z: 0, r: 0.45, h: 0.52, walk: true }, { x: 0.5, z: 0.15, r: 0.3, h: 0.38, walk: true }, { x: -0.42, z: 0.25, r: 0.23, h: 0.26, walk: true }, { x: 0.15, z: 0.45, r: 0.17, h: 0.2, walk: true }] },
  { id: "arch", kind: "decor", name: "Stone Arch", price: 700, blurb: "Fish love to swim through it!", radius: 0.3, height: 1.6, parts: [{ x: -0.78, z: 0, r: 0.34, h: 0.3, walk: true }, { x: 0.78, z: 0, r: 0.34, h: 0.3, walk: true }, { x: -0.76, z: 0, r: 0.2, h: 1.15 }, { x: 0.76, z: 0, r: 0.2, h: 1.15 }] },
  { id: "castle", kind: "decor", name: "Castle", price: 1000, blurb: "A tiny castle with towers.", radius: 0.75, height: 2.2, parts: [{ x: 0, z: 0, r: 0.45, h: 1.1 }, { x: -0.6, z: 0, r: 0.28, h: 2.1 }, { x: 0.6, z: 0, r: 0.28, h: 2.1 }] },
  { id: "wood", kind: "decor", name: "Driftwood", price: 500, blurb: "Twisty old branch.", radius: 0.6, height: 1.1, parts: [{ x: -0.8, z: 0.02, r: 0.15, h: 0.28, walk: true }, { x: -0.3, z: 0.08, r: 0.16, h: 0.5, walk: true }, { x: 0.2, z: -0.03, r: 0.15, h: 0.75 }, { x: 0.65, z: 0.03, r: 0.15, h: 1.15 }] },
  { id: "chest", kind: "decor", name: "Treasure Chest", price: 800, blurb: "Gold coins and a gem inside!", radius: 0.55, height: 0.85, parts: [{ x: -0.25, z: 0, r: 0.32, h: 0.42, walk: true }, { x: 0.25, z: 0, r: 0.32, h: 0.42, walk: true }, { x: 0, z: -0.3, r: 0.3, h: 0.8 }] },
  { id: "wreck", kind: "decor", name: "Shipwreck", price: 1200, blurb: "A sunken ship with a ragged sail.", radius: 1.0, height: 1.6, parts: [{ x: -0.65, z: 0, r: 0.45, h: 0.36, walk: true }, { x: 0, z: 0, r: 0.5, h: 0.42, walk: true }, { x: 0.65, z: 0, r: 0.42, h: 0.32, walk: true }, { x: -0.7, z: 0, r: 0.28, h: 0.58 }, { x: 0.15, z: 0, r: 0.1, h: 1.6 }] },
  { id: "pot", kind: "decor", name: "Clay Pot", price: 400, blurb: "A cozy hideout on its side. Small pets can swim inside.", radius: 0.45, height: 0.75, hollow: { cx: 0, cz: 0.1, r: 0.27, h: 0.66, door: 0, doorW: 0.22, doorH: 0.62 }, parts: [{ x: 0, z: 0, r: 0.34, h: 0.75 }] },
  { id: "statue", kind: "decor", name: "Sunken Statue", price: 900, blurb: "An ancient stone head, mossy at the base.", radius: 0.5, height: 1.5, parts: [{ x: 0, z: 0, r: 0.45, h: 0.2, walk: true }, { x: 0, z: 0, r: 0.3, h: 1.6 }] },
  { id: "pirate", kind: "decor", name: "Pirate Ship", price: 1500, blurb: "A little sheep-headed pirate ship with a skull-and-crossbones sail.", radius: 1.15, height: 2.6, parts: [{ x: -0.55, z: 0, r: 0.4, h: 0.55, walk: true }, { x: 0, z: 0, r: 0.44, h: 0.62, walk: true }, { x: 0.55, z: 0, r: 0.38, h: 0.55, walk: true }, { x: 0.05, z: 0, r: 0.14, h: 2.6 }] },
  { id: "pineapple", kind: "decor", name: "Pineapple House", price: 1100, blurb: "A hollow pineapple hut. Small pets can swim in through the door.", radius: 0.62, height: 2.0, hollow: { cx: 0, cz: 0, r: 0.46, h: 1.15, door: 0, doorW: 0.17, doorH: 0.52 }, parts: [{ x: 0, z: 0, r: 0.52, h: 1.4 }, { x: 0, z: 0, r: 0.3, h: 2.0 }] },
  { id: "bubbler", kind: "gear", name: "Air Bubbler", price: 800, blurb: "Pumps bubbles. Big O₂ boost.", unique: true },
  { id: "heater", kind: "gear", name: "Heater", price: 1000, blurb: "Warms water toward your target temp.", unique: true },
  { id: "chiller", kind: "gear", name: "Chiller", price: 1200, blurb: "Cools water toward your target temp.", unique: true },
  { id: "light", kind: "gear", name: "Tank Light Lv 1", price: 900, blurb: "LED bar with 3 brightness levels: plants make more O₂, and the tank glows at night.", unique: true },
  { id: "light2", kind: "gear", name: "Tank Light Lv 2", price: 1500, blurb: "Adds RGB: pick any colour for your tank.", unique: true, requires: "light" },
  { id: "light3", kind: "gear", name: "Tank Light Lv 3", price: 2500, blurb: "Auto mode: detects day and night, on in the day and off at night.", unique: true, requires: "light2" },
  { id: "feeder", kind: "gear", name: "Auto Feeder Lv 1", price: 1500, blurb: "Drops a pinch on a timer you set, and you pick the food: flakes or treat pellets. Uses your stock.", unique: true },
  { id: "feeder2", kind: "gear", name: "Auto Feeder Lv 2", price: 2000, blurb: "Adds portion control: choose how many pinches it drops each time.", unique: true, requires: "feeder" },
  { id: "feeder3", kind: "gear", name: "Auto Feeder Lv 3", price: 3000, blurb: "Adds a hunger sensor: when a fish begs at the top of the tank, it dispenses food straight away.", unique: true, requires: "feeder2" },
  { id: "lid", kind: "gear", name: "Tank Lid", price: 600, blurb: "Keeps snails from climbing out and holds the heat in. Switch it on or off in Tank → Equipment. Off lets you look in from the side and top.", unique: true },
  { id: "tankM", kind: "gear", name: "Medium Tank", price: 1500, blurb: "A roomier tank: more pets, plants and decor. The game restarts once to set it up. Your pets and gear stay.", unique: true },
  { id: "tankL", kind: "gear", name: "Large Tank", price: 3500, blurb: "The biggest tank: room for lots of pets and a real underwater garden. Needs the Medium Tank.", unique: true, requires: "tankM" },
  { id: "filter1", kind: "gear", name: "Filter Lv 1", price: 400, blurb: "Keeps the water cleaner and makes room for more fish.", unique: true },
  { id: "filter2", kind: "gear", name: "Filter Lv 2", price: 1000, blurb: "Cleaner water, room for more fish.", unique: true, requires: "filter1" },
  { id: "filter3", kind: "gear", name: "Filter Lv 3", price: 2000, blurb: "Best filter. Even more room.", unique: true, requires: "filter2" },
  { id: "flakes", kind: "food", name: "Flake Food ×25", price: 150, blurb: "Floats, then drifts down slowly.", food: { type: "flake", amount: 25 } },
  { id: "pellets", kind: "food", name: "Treat Pellets ×10", price: 250, blurb: "Sinks fast. Extra filling + happy!", food: { type: "pellet", amount: 10 } },
  { id: "conditioner", kind: "care", name: "Water Conditioner ×3", price: 300, blurb: "A quick fix for dirty water: +20% clean and slower dirt for 3 minutes. Use it in Tank → Water.", care: { type: "conditioner", amount: 3 } },
  { id: "medicine", kind: "care", name: "Fish Medicine ×2", price: 400, blurb: "Cures a sick fish. Treat from Tank → Pets.", care: { type: "medicine", amount: 2 } },
];

export const catalogById = (id: string) => CATALOG.find((c) => c.id === id)!;

export const FISH_NAMES = [
  "Bubbles", "Noodle", "Pickle", "Ziggy", "Mango", "Pebble", "Sunny", "Waffles", "Biscuit", "Comet",
  "Mochi", "Taco", "Sprinkles", "Captain Fin", "Jellybean", "Doodle", "Splash", "Pip", "Nugget", "Blueberry",
  "Marble", "Gizmo", "Coco", "Turbo", "Peanut", "Squiggle", "Rocket", "Ripple", "Maple", "Zoom",
];

/** Real fish eat about once a day, so the game keeps hunger slow: a full pet lasts ~15-20 minutes and one pinch of flakes ~7. */
export const HUNGER_PACE = 0.3;

export const PAY = {
  feedFlake: 5, // per flake piece eaten while hungry (4 pieces per pinch)
  feedPellet: 20, // below the 25¢ a treat pellet costs, so feeding never turns a profit
  algae: 5,
  waste: 10,
  shell: 20, // an empty snail shell scrubbed off the gravel
  duckweed: 8, // per full raft's worth of duckweed skimmed off (small, so growing it to skim isn't a money printer)
  checkinMax: 250,
  rehomeShare: 0.15, // best-case thank-you gift when rehoming, as a share of the fish's price
  rehomeBredShare: 0.05, // same, for pets bred in your own tank (not bought), so breeding isn't a money printer
};
