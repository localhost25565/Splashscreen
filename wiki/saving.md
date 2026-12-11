# Saving and time away

[← Wiki index](README.md)

## Saving and time away

Everything saves to `localStorage`: money, fish (including dead ones), items, gear, food, medicine, water state and
poop (with each poop's size), empty snail shells, food in the water (floating, sinking or on the gravel; after a break of a minute or more it has all sunk, and anything that sat on the gravel over 30 seconds has rotted into poop), the pet store's stock, the tank size, the tank lid and feeder settings, the Tank Light's level, colour and modes, snails waiting on the sideboard, your picture for the sideboard frame (a small WebP or JPEG as base64 text), and whether the game was paused. Music, sound, graphics, haptics, reduce-motion and left-handed choices are separate `localStorage` keys, so Start over and Import leave them alone. A save from before the Splashscreen rename (`fishtank.save.v1`) is still read.
Multiplayer adds two lists to the save: the gift and trade steps already applied (`mpDone`) and copies of your pets
waiting at the pet post office (`mpOut`), and each tank can be marked hidden from friends (`hidden`); see [Multiplayer](multiplayer.md). Your player name and its sign-in token are
a separate key (`splashscreen.player`), so Start over and Load backup keep them.
You can move your game between devices with **Settings → Backup → Save backup / Load backup** (all tanks at once; older
exported files still import). With an online player name, **Same game on all your devices** (Settings → Online) keeps
the save itself on the server and in step on every device signed in as you; see
[Multiplayer → Cloud save](multiplayer.md#cloud-save-the-same-game-on-all-your-devices). Only the save key is synced:
the device settings above, the server address and the player sign-in stay on each device, and the sync bookkeeping
(which cloud revision this device has, its device id, the on/off choice) is its own key, `splashscreen.cloud`. Start
over and Load backup replace the game on every synced device (they upload like any other change).

**Several tanks (save version 2).** The save keeps a list of tanks, each with its own pets, items, gear, water, look and
the time it was last running, plus which one is active. In memory the active tank's fields sit flat beside the player's
(money, food, stats, …), so the rest of the game works on "the tank" as before; `writeState` packs it back into the
list, and `switchTank` swaps another one in. The page doesn't reload: `swapTank` in `main.ts` clears the old tank's
pets, food, waste, algae and shells, `setTankSize` changes `TANK` in place (code reads it live), `stage.rebuild()` builds
the room and tank for the new size, and the new tank's world is loaded as a page load would (time away included). A version 1 save (one tank) becomes Tank 1 when it
loads. See [More tanks](supplies.md#more-tanks).
Saves from before v2.1, when every tank came with a Lv 1 filter, keep it: it's added to their gear on load.

While you're away (capped at 1 hour, and not counted at all if you left the game paused; with several tanks, each
tank counts from when you last left it, minus any time the game spent paused, so going to a tank you haven't looked at for a while catches it up the same way) the tank gets a bit dirty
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
