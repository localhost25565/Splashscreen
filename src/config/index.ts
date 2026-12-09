// Game configuration, split by topic. Import from "config" and you get all of it:
//   tank.ts      tank sizes and the water volume
//   species/     every pet species (one file each), their looks and the registry
//   store.ts     pet store restocking
//   catalog.ts   the Supplies catalog and Tank Light settings
//   economy.ts   allowance, hunger pace and pet names
export * from "./tank";
export * from "./species";
export * from "./store";
export * from "./catalog";
export * from "./economy";
