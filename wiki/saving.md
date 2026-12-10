# Saving and time away

[← Wiki index](README.md)

## Saving and time away

Everything saves to `localStorage`: money, fish (including dead ones), items, gear, food, medicine, water state and
poop (with each poop's size), empty snail shells, food in the water (floating, sinking or on the gravel; after a break of a minute or more it has all sunk, and anything that sat on the gravel over 30 seconds has rotted into poop), the pet store's stock, the tank size, the tank lid and feeder settings, the Tank Light's level, colour and modes, snails waiting on the sideboard, and whether the game was paused. Music, sound, graphics, haptics, reduce-motion and left-handed choices are separate `localStorage` keys, so Start over and Import leave them alone. A save from before the Splashscreen rename (`fishtank.save.v1`) is still read.
You can move a tank between devices with **Settings → Saved data → Export / Import**.
Saves from before v2.1, when every tank came with a Lv 1 filter, keep it: it's added to their gear on load.

While you're away (capped at 1 hour, and not counted at all if you left the game paused) the tank gets a bit dirty
and the fish get a bit hungry, but never below 45% clean or 15% fullness from the time away alone (a tank that was
already worse than that stays as it was, never better). Fish can also
**sicken** while you're gone, within sensible limits:

- The first 20 minutes away are a free pass.
- After that health drains slowly, faster the hungrier the fish and the dirtier the water ended up. The most a fish
  can lose is 75 points, and its health never drops below 25 (the sick threshold is 30), so a long absence leaves it
  sick but alive. Happiness drops a little too.
- On your return a notification names the fish that got sick ("Gus got sick while you were gone!"). They then need medicine
  like any sick fish.

Fish still **cannot die** while the game is closed; they only die while it's open. A fish that is close to death
restarts its 240-second countdown after a reload. The day/night clock does not advance while you're away.
