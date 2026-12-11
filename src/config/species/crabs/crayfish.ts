import type { LookCodec, SpeciesDef } from "../types";
import { pickWeighted } from "../util";

/** Dwarf crayfish (Cambarellus) colours. */
export const CRAYFISH_COLORS = [
  { id: "orange", name: "Orange", extra: 50, weight: 3 },
  { id: "brown", name: "Wild-Type Brown / Tan", extra: 0, weight: 4 },
  { id: "chocolate", name: "Chocolate / Dark Brown", extra: 50, weight: 2 },
  { id: "blue", name: "Blue / Blue-Grey", extra: 150, weight: 1 },
] as const;
/** Most show two lengthwise stripes down the carapace and tail, or a speckled / marbled mosaic. */
export const CRAYFISH_PATTERNS = [
  { id: "striped", name: "Striped" },
  { id: "marbled", name: "Marbled" },
] as const;

const parse = (v: string | undefined) => {
  const [c, p] = (v ?? "").split("-");
  return {
    color: CRAYFISH_COLORS.find((x) => x.id === c) ?? CRAYFISH_COLORS[1],
    pattern: CRAYFISH_PATTERNS.find((x) => x.id === p) ?? CRAYFISH_PATTERNS[0],
  };
};

const look: LookCodec = {
  normalize: (v) => {
    const { color, pattern } = parse(v);
    return `${color.id}-${pattern.id}`;
  },
  name: (v) => {
    const { color, pattern } = parse(v);
    return `${color.name.split(" /")[0]} ${pattern.name}`;
  },
  random: () => `${pickWeighted(CRAYFISH_COLORS.map((c) => [c.id, c.weight] as [string, number]))}-${Math.random() < 0.5 ? "striped" : "marbled"}`,
  facts: (v) => {
    const { color, pattern } = parse(v);
    return [
      `${color.name} · ${pattern.name}${pattern.id === "striped" ? ": two stripes down the carapace and tail" : ": a speckled, marbled mosaic"}`,
      "Bold, but safe with active, upper-swimming fish",
      "May nip slow long-finned fish or baby shrimp",
    ];
  },
  extra: (v) => parse(v).color.extra,
};

export const crayfish: SpeciesDef = {
  lore: "A small, bold crayfish. Fine with active, upper-swimming fish, but it may nip slow long-finned fish or baby shrimp.",
  needs: "Active tank mates that swim up high, and somewhere to hide. Keep slow long-finned fish and baby shrimp away.",
  id: "crayfish", kind: "shrimp", scientific: "Cambarellus species", name: "Dwarf Crayfish", price: 900,
  blurb: "Bold but generally safe with active, upper-swimming fish; may occasionally nip slow long-finned fish or baby shrimp.",
  facts: ["Orange, brown, chocolate or blue", "Striped or marbled", "May nip slow long-finned fish or baby shrimp"],
  speed: 0.6, turn: 4, size: 0.3, bioload: 0.35, hungerRate: 0.11, tempMin: 18, tempMax: 26, depth: [0, 0], schooling: false,
  variants: CRAYFISH_COLORS.flatMap((c) => CRAYFISH_PATTERNS.map((p) => ({ id: `${c.id}-${p.id}`, name: `${c.name} ${p.name}`, extra: c.extra, weight: c.weight }))),
  look,
  stock: [2, 5],
  crawl: { speed: 0.17, turn: 4.5, climb: 0.1, hop: 0.05, tidy: 0.0014, graze: 0.07, bask: true },
  breeds: { when: "clean", max: 8, need: 2 },
  predator: { chance: 0.2, shrimp: "baby", fish: "nip" },
};
