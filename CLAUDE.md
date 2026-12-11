# Working notes for Claude

## Art style

**Stylized 3D with vertex colors**, built in code with Three.js (no image or texture files). Follow it for anything new:

- Pets are **smooth-shaded**: soft rounded bodies, spline-curved fins and gradients painted onto the vertices.
- Decor and gear mix hard-edged low-poly facets with smooth rounded parts.
- Don't call it plain "low poly"; for references search "stylized smooth-shaded fish" or "vertex color stylized aquarium".
- Movement and poses should look like the real animal: check how it behaves in life before animating it, and keep
  bodies soft and flowing (the head leads, the tail and fins follow).

The same style is described for players and contributors in `README.md` (Art style).

## Pet model guide

Follow this when adding or reshaping a pet. Each rule comes from a fault the owner spotted in an earlier model.

**Start from the animal**
- Work from photos (ask the owner for some, or search). Match silhouette first, then face, then pattern and colour.
- Copy the features that identify the species (the musk turtle's face stripes, barbels, scutes and claws; where a
  snail's eyes sit).

**One continuous shape**
- No part may float: where two parts meet, they overlap or share one radius. Check hands, claws, jaws and tails.
- Soft limbs, feelers and antennae never show joints. Use `tube()` (`models/critters/kit.ts`), or capsules whose
  ends share a radius (`capsule()` in `rigs/dwarfFrog.ts`), or one loft (the axolotl's trunk, the turtle's neck).
- Hard-bodied animals (crabs, shrimp) may show joints, but each segment still connects.
- A loft's blunt end (the tail end of `bodyGeometry`) must sit deep inside the body: run necks and roots well in,
  and check that nodding or turning the part can't bring the end out.
- Bodies and shells are closed surfaces: never leave a dome open underneath or a tube open at its root (`tube()` only
  caps its tip, so bury and cap the other end). Single-sided faces look see-through from behind.
- Start a moving limb exactly on its pivot (shrimp and turtle legs): a root placed further in swings through the belly
  as the limb moves. Check from underneath through a whole walk and swim cycle.
- Melt a limb's root into the body by blending its colour from the flank colour.

**Round and clean**
- No flat facets or cut-gem outlines. `blob()`, `limb()` and `spiralShell()` already round things up; give hand-made
  lofts enough segments for crisp painted stripes (the turtle's head uses 150 × 90).
- Keep small details small: thin stripes, faint freckles, tiny barbels. Large pale bits read as fangs or breaks.
- Don't push triangle counts up without need: phones render a whole tank of these.

**Movement and mood**
- Turning fish curve into a C, head first and tail following (`uHead` / `uBend`); sprints are fast and flat out.
- Every pet shows mood without UI: faded when stressed, clamped or drawn in when sick (`uClamp`), perked up when
  excited (`uFlare`). A rig with its own parts reads these in its `animate()`.

**Check before calling it done**
- Look at it close up from the side, front, above and below, and at the extremes of every pose.

## Show visual work in a side preview

When a change or addition can be seen (models, animation, UI, scenery, effects) and you're running in the Claude
desktop app, show it in the Browser pane beside the conversation, without being asked:

1. Start the `dev` server from `.claude/launch.json` and bring the Browser pane forward
   (`mcp__ccd_view__show_pane` with pane `preview`).
2. Set up a scene that shows the change itself: spawn the pets or items involved, loop the animation, enlarge small
   things and caption each stage. `window.__game` is available on the dev server.
3. Do any pane reload first and inject the scene after, then check the pane is visible and showing that tab.
4. Don't let a demo touch the saved game: stub `Storage.prototype.setItem` before spawning anything.
