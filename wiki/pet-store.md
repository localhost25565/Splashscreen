# Pet Store

[← Wiki index](README.md)

## Pet Store

The Shop button opens the Pet Store: real tanks standing on wooden shelves, one tank per species, one shelf per section:
**Fish** on top, **Invertebrates** (shrimp and snails) in the middle and **Rare & Unique** (the freshwater angelfish, the
arowana, the red piranha, the flowerhorn, the African dwarf frog, the axolotl and the musk turtle) at the bottom. A tag on the shelf edge under each tank names the pet in it, and the header shows which shelf you're on. A species' shelf comes
from `section` in its data file (default: fish for fish, invertebrates for shrimp, snails and crabs; `STORE_SECTIONS` in
`config/store.ts` lists the shelves). It is open 8 AM to 8 PM in-game; when it is closed the Shop button shows a message instead.

- **Shuffled and cycled shelves:** a shelf holds at most **8 tanks** (`STORE.maxPerShelf`). Every **20 real minutes**
  (`STORE.rotateMinutes`) each shelf is reshuffled into a new order. A section with more than 8 species (the
  invertebrates) shows 8 at a time: a window that slides along a fixed shuffled order, so every species keeps coming back
  (with 15 invertebrates, including the crabs, each species is on the shelf for about 8 rotations in every 15). The lineup follows from the clock
  (`shelfLineup` in `store/stock.ts`), so it needs no saving and survives a reload; the shelves change when you next
  walk in, never under you while you browse. Species off the shelves keep their stock and deliveries.

- **Going in and out:** the bubble loading screen plays when you enter and leave the store, covering the switch.
- **Browse:** swipe left/right to move along a shelf and up/down to change shelf (or use the arrow keys). Pinch, scroll or `-` / `+` to switch between one tank and a block of four.
- **Pick:** tap a fish. It swims up to the front glass and turns side-on, a soft glow ring marks the selected fish, and a card shows its look, scientific name,
  price and what it needs, with **Buy** or **Back**. What you see is exactly what you buy.
- **Limited, random stock:** each tank holds a few fish. Rare species (`rare` in the data, the chance a delivery brings any: axolotl 1 in 4, arowana and flowerhorn 3 in 10, red piranha about 1 in 3, musk turtle 4 in 10, angelfish 1 in 2, panther crab 7 in 10) often skip a delivery. Bettas arrive with a random tail, pattern, colour and band, guppies with a random tail, pattern and colour.
  Rarer looks cost more (betta: Koi, Marble, Crowntail, clear band, Mustard Gas; guppy: Cobra, Mosaic, Double Sword, Lyre, Multicoloured).
- **Deliveries:** every 8 minutes each unsold pet has a 40% chance of having "sold" while the truck was away; the
  rest stay and the tank is topped up. If every pet sold, there is a 20% chance the delivery brings none. Every tank
  starts stocked on your first visit.
- **Out of stock:** an empty or sold-out tank has a big *OUT OF STOCK* tag across its glass, and its next delivery comes sooner (3 minutes).
  A delivery waits while you're looking at a pet in that tank.
- **Supplies:** the button in the top-right opens the Supplies shop.

Stock is saved, so the same fish are still there when you come back before the next delivery.
