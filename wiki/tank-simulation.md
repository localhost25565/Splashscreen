# The tank simulation

[← Wiki index](README.md)

## The tank simulation

The six gauges (cleanliness, oxygen, temperature, population, hunger and happiness) live at the top of the **Tank**
panel. They aren't on the main screen: instead a **warning notification** appears when one slips into trouble ("Your fish
are getting hungry. Time to feed them!"), at most once every 90 seconds per gauge.

- **Cleanliness** drains from fish waste (bioload), poop on the gravel and rotting food, and faster when overcrowded
  or when a dead fish is still in the tank. A filter slows it (with none, the water gets dirty noticeably faster). Algae spots on the glass and a green water tint
  follow it (algae only starts below 90%; a starter tank takes about an hour to get really dirty). Scrubbing
  restores it, and so does a fish nibbling algae.
  **Two kinds of algae** need different care. **Green glass algae** comes from too much light for your plants (add
  plants or turn the light down), grows anywhere on the glass, and fish, snails and shrimp all graze it. **Brown
  diatoms** come from overfeeding (food rotting on the gravel): a dusty tan film low on the glass that spreads fast, and
  only snails and shrimp eat it, so feed less and clean up leftovers. Which kind a new spot is depends on which
  problem is bigger. Each spot carries a little of the other colour, and the murky water and the film over the glass drift
  toward tea-brown when overfeeding is the bigger problem and toward green when too much light is.
- **Oxygen** is used by fish (more when hot or crowded). It returns from surface exchange (better with a stronger
  filter), live plants (×1.3 / ×1.5 / ×1.7 with the Tank Light on at Low / Medium / High) and the air bubbler. When oxygen is low, fish gasp at the surface and move sluggishly.
- **Temperature** drifts with the room's day cycle. The heater and chiller pull it toward your target. Cold makes
  fish slow. Hot makes them jittery and stressed, and uses more oxygen. Each species has its own comfort range.
- **Population** is total fish bioload against capacity. Capacity is `4 + 2.5 × (filter level − 1) + 0.5 × plants`, or `3 + 0.5 × plants` with no filter
  (up to 8 plants count). Overcrowding speeds up dirt, drains oxygen, lowers happiness and cuts allowance.
- **Food** that isn't eaten sinks, rots on the gravel and turns into waste.

Limits depend on the [tank size](supplies.md#tank-sizes-and-the-lid): Tiny **4 pets / 4 plants + decor**, Small **12 / 10**, Medium **30 / 16**, Large **40 / 24** (pets are fish, shrimp and snails together; gear is separate).

## Day and night

The tank has its own day/night cycle: **6 minutes of day, then 6 minutes of night**. The last minute of each
period is a dusk (or dawn) that fades the blue night tint in (or out): 4 to 6 PM and 4 to 6 AM on the clock. At night the tint covers the 3D view (the
buttons and gauges stay bright; GloFish [glow through it](pets.md#glow-and-shimmer)), and a notification announces dusk and dawn. The top-right **clock** shows the in-game time: the 12-minute cycle is a 24-hour day, with
day from 6 AM to 6 PM and night from 6 PM to 6 AM. The cycle runs off the saved play time, so it continues where you
left off, a new game starts in daytime, and it stops while paused.

The bedroom follows the clock too. The window shows only sky: blue by day with the sun crossing it, a peach and lilac
sunset at dusk and dawn, and navy at night with the moon and faint stars, while clouds drift past (pink at dusk,
grey-blue at night). The sky is far away: walk round the room and the window frame slides over it. In the 3D views the
room itself takes the time of day too, a golden glow at sunset and sunrise and a warm lamp-lit cast in the evening. A
little of that light falls on the floor in front of the stand: warm by day, faintly blue by moonlight. From **6:30 AM to
11 PM** the ceiling light and the monitor and laptop screens are on: in the evening the room is lamp-lit, warm and only
partly dark, and the screens light the desk. **From 11 PM to 6:30 AM they switch off**: the screens go black, the lamp
greys and the room falls into the full blue night, lit only by the moon and the tank.

The **Pet Store is open from 8 AM to 8 PM** in-game. Outside those hours the Shop button is grayed out, and tapping it shows a "closed" message instead of opening it.

## Sickness, medicine and death

1. **Getting sick.** When a fish's health falls below 30 it turns sick: pale, listing and slower. Health drops when a
   fish is suffering (very unhappy, starving or low oxygen).
2. **Medicine.** A sick fish does **not** recover by waiting. Good care keeps it from getting worse, but it needs
   medicine. Buy **Fish Medicine ×2** ($4) in Supplies → Food & Care, then press **Give medicine** on the fish's card in Tank → Pets.
   Treatment lasts 45 seconds and heals fast while the water is good. At 55% health the fish is well again. Bad
   water still hurts a medicated fish.
3. **Very weak.** If health stays at zero for 90 seconds you get a warning.
4. **Death.** If health stays at zero for 240 seconds (4 minutes), the fish dies. It turns grey, flips belly-up and drifts to the
   surface. The fish you're swimming as can't die. A snail instead leaves its
   [empty shell](pets.md#shrimp--snails) on the gravel to scrub up, and a shrimp simply vanishes (see below).
5. **Goodbye.** Tap the dead fish (in look mode) to remove it. Dead fish are saved with the tank.
6. **Neglect has a price.** A dead fish makes the cleanliness drain much faster (algae blooms) and, after about
   90 seconds, drops waste. Dead fish don't count toward population or check-ins.

### Decor collision and crawling surfaces

Decor and the sword plant are blocked by several tight circles that follow the model's shape (`parts` in `config/catalog.ts`), not one big circle, so pets swim between an arch's legs and round a castle's towers. Parts marked `walk` (rock piles, arch feet, driftwood's low end, the chest, the wreck's hull, the pirate ship's hull, moss, anubias) are crawled over: `ItemSystem.surfaceAt` raises the floor under them, so snails and shrimp climb on top and lean with the slope instead of being pushed away.

### Duckweed rides the waves and shades the tank

Floating rafts bob, tilt and drift with the rippling water surface (`surfaceWave` in `scene/stage.ts`, applied by `ItemSystem.updateFloaters`). Once they cover more than about one raft's worth of the surface they also **shade the tank** (`matShade` in `systems/environment.ts`, up to 60% at about 4 rafts): the Tank Light's beam, glow and light shafts weaken, the light's oxygen bonus for plants shrinks, and plants make up to 35% less oxygen. Skim the surface with the Clean tool to bring the light back.
