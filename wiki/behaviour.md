# Everyday behaviour, night rest and duckweed

[← Wiki index](README.md)

### Everyday behaviours (all species)

- **Curious:** when you swim as a fish, nearby fish may circle yours for 4–9 seconds, then lose interest for a while.
  Guppies and goldfish are curious more often than bettas.
- **Nibbling algae:** a fish swims to the glass and eats an algae spot, which cleans the tank a little.
- **Feeding crowd:** when you drop food, fish within about 6 units may swim over to the spot and hover under it for
  a few seconds, even when they aren't hungry (guppies and goldfish more often than bettas). Sleeping and sick fish ignore it.
- **Surface ripples:** food landing, a fish snapping food or gulping air at the top, and bubbles popping all leave
  ripples on the water surface (`systems/ripples.ts`). Each splash is a soft wave packet drawn in a shader: a bright
  crest with a faint shadow just inside it, then a few wavelets ringing down behind, spreading fast at first and then
  slowing as it fades. The ripples ride the same rolling waves as the surface, stop at the glass and bounce back off it
  as fainter mirrored rings, and show from below too in the fish cam.
- **Food variety:** every flake and pellet gets its own size and shade (flakes vary more than pellets), picked from its
  random seed, so a pinch of food never looks like identical copies (`systems/particles.ts`).
- **Bubbler play:** fish dart around the stream when the air bubbler is running.
- **Night rest:** between 9 PM and 7 AM on the [in-game clock](tank-simulation.md#day-and-night) pets settle down (the blue tint fades
  in from 4 PM and is full by 6 PM).
  - **Fish** swim at a quarter speed to a resting spot and drift around it: among the leaves of the nearest plant;
    with no plants, low down behind the nearest decor (or beside it, when it's against the back glass); with no
    plants or decor, just over the gravel near where they are.
  - **Shrimp and snails** climb down off the glass, stop swimming, and walk at half speed to a quiet spot on the
    gravel: at the foot of the nearest plant or snug against decor, else a back corner. There they sleep for 8–16
    seconds at a time, shuffling a little in between. At 7 AM they're up and about again.
  - **Sleep pose:** once a pet reaches its spot it slowly falls asleep. Fins and tail are held almost still (just a
    slow breathing ripple), shrimp legs and feelers barely stir, and colours fade to a duller, greyer
    shade, like real fish at night. **Snails withdraw into their shell:** the foot and head shrink inside, and the
    shell settles onto the gravel, tipped a little. They come back out when they wake. They wake up quicker than they fall asleep.
  - **What wakes them:** food (fish below 80% full; shrimp and snails only below 40% at night), low oxygen, being
    hungry enough to beg, or being chased. Sick pets don't sleep. The pet you're playing is always awake.

### Duckweed growth

Duckweed is the one plant that grows. Each raft swells from a small patch to full size in about 6 minutes in clean
water (up to about 2.5× slower in dirty water, and 25% faster under the Tank Light). At full size it **buds** a small
new raft nearby (up to 6 rafts, and only while there is a free item slot) and shrinks back a little. With no room to
bud it keeps swelling, up to 1.6× size. Bigger rafts make more oxygen, but when the rafts cover more than about 2
"rafts' worth" of the surface they smother the water's gas exchange (up to −60% surface oxygen), and a toast tells
you to skim it. Keep it in check by:

- **Skimming:** with the Clean tool, brush over a raft. Each pass shrinks it, and a raft that gets too small is removed. It pays a little (see [Money](economy.md#money-allowance)) but doesn't add cleanliness.
- **Fish:** silver dollars (and, less often, goldfish) swim up and nibble it. Each bite shrinks a raft, and one that is
  eaten up disappears.

Raft sizes are saved with the tank.

### Uprooted plants

A goldfish digging near a plant can dig it up, and a silver dollar nibbling one can chew it loose. The plant lies on its side and makes no oxygen until you tap it with
look mode to replant it.
