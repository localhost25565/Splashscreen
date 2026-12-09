// Built separately and inlined at the top of the page (scripts/build.ts): the bubble screen is up before the game has even
// downloaded. The game's own code (main.ts) picks it up and pops the bubbles once the first frame is drawn.
import { bubbleBoot } from "./bubbleWipe";

bubbleBoot();
