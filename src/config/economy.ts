// Money, hunger pace and pet names.

export const FISH_NAMES = [
  "Bubbles", "Noodle", "Pickle", "Ziggy", "Mango", "Pebble", "Sunny", "Waffles", "Biscuit", "Comet",
  "Mochi", "Taco", "Sprinkles", "Captain Fin", "Jellybean", "Doodle", "Splash", "Pip", "Nugget", "Blueberry",
  "Marble", "Gizmo", "Coco", "Turbo", "Peanut", "Squiggle", "Rocket", "Ripple", "Maple", "Zoom",
  "Wiggles", "Pudding", "Sushi", "Dumpling", "Bean", "Kiwi", "Olive", "Pretzel", "Muffin", "Cupcake",
  "Gumdrop", "Toffee", "Nacho", "Churro", "Bagel", "Popcorn", "Tofu", "Ramen", "Wasabi", "Pancake",
  "Cookie", "Jelly", "Truffle", "Butterscotch", "Marshmallow", "Lemon", "Peach", "Plum", "Cherry", "Fig",
  "Coral", "Reef", "Tide", "Wave", "Drift", "Lagoon", "Puddle", "Droplet", "Misty", "Seashell",
  "Starfish", "Kelp", "Pearl", "Sandy", "Shimmer", "Glimmer", "Sparkle", "Twinkle", "Glitter", "Gleam",
  "Flash", "Zippy", "Dash", "Scooter", "Zigzag", "Swoosh", "Flicker", "Bolt", "Jet", "Whirl",
  "Finn", "Finley", "Gill", "Scales", "Flipper", "Finnegan", "Sir Swims", "Lady Fin", "Admiral", "Skipper",
  "Bubba", "Blub", "Gulp", "Burble", "Gurgle", "Plop", "Bloop", "Spritz", "Fizz", "Pop",
  "Luna", "Nova", "Orbit", "Cosmo", "Stardust", "Pixel", "Widget", "Button", "Socks", "Mittens",
  "Ziggy Jr", "Goldie", "Rusty", "Ginger", "Pepper", "Basil", "Sage", "Clover", "Willow", "Hazel",
  "Professor", "Duke", "Duchess", "Baron", "Mr Wiggles", "Miss Bubbly", "Captain Pip", "Lil Splash", "Big Tuna", "Tiny Tim",
];

/** Real fish eat about once a day, so the game keeps hunger slow: a full pet lasts ~15-20 minutes and one pinch of flakes ~7. */
export const HUNGER_PACE = 0.3;

export const PAY = {
  feedFlake: 5, // per flake piece eaten while hungry (4 pieces per pinch)
  feedPellet: 20, // below the 25¢ a treat pellet costs, so feeding never turns a profit
  algae: 5,
  grazed: 1, // per algae spot a pet eats by itself (paid out quietly every 5¢); algae only regrows as the tank gets dirtier, so it can't be farmed
  waste: 10,
  shell: 20, // an empty snail shell scrubbed off the gravel
  duckweed: 8, // per full raft's worth of duckweed skimmed off (small, so growing it to skim isn't a money printer)
  checkinMax: 250,
  rehomeShare: 0.15, // best-case thank-you gift when rehoming, as a share of the fish's price
  rehomeBredShare: 0.05, // same, for pets bred in your own tank (not bought), so breeding isn't a money printer
};
