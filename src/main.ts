// Splashscreen: pet fish tank game. Bootstrap + main loop.
import { Color, MathUtils, MeshBasicMaterial, Plane, Raycaster, Vector2, Vector3 } from "three";
import { FISH_NAMES, HUNGER_PACE, MAX_FISH, LIGHT_MOON, LIGHT_WHITE, MAX_ITEMS, PAY, SPECIES, TANK, catalogById, type FoodType, type SpeciesId, GLOFISH_COLORS, mixedTank, normalizeVariant, petTitle, randomSeed, sizeFromSeed, TANK_SIZES, tankAtLeast, TANK_UPGRADES, MAX_TANKS, extraTankPrice } from "./config";
import { Critter, createPet, type Pet, type PetWorld } from "./entities/pets";
import { CameraRig, BOOST } from "./controls/player";
import { BEAM, castShadows, createStage, floorHeight, MURK_BROWN, MURK_GREEN, WATER_BROWN, WATER_CLEAN, WATER_DIRTY } from "./scene/stage";
import { timeUniform, causticStrength } from "./scene/materials";
import { FoodSystem, BubbleSystem, SiltSystem } from "./systems/particles";
import { RippleSystem } from "./systems/ripples";
import { CleaningSystem } from "./systems/cleaning";
import { ShellSystem } from "./systems/shells";
import { Environment, matShade } from "./systems/environment";
import { ItemSystem } from "./systems/items";
import { DAY_SECONDS, GAME_HOUR, NIGHT_SECONDS, NightTint, type TankOutline, clockInfo, gameHour, isRestTime, LAMP_DIM, isShopOpen, nextCheckinTime, nightAmount } from "./systems/daynight";
import { TankFx } from "./scene/fx";
import { haptics } from "./haptics";
import { graphics } from "./graphics";
import { clearState, defaultState, exportSave, importSave, loadState, newTank, putSave, skipPausedTime, storedSave, switchTank, writeState, type FishSave, type GameState, type ItemSave, type TankSave } from "./save";
import { CloudSync, noteSave, type Conflict } from "./net/cloud";
import { setTankSize } from "./config";
import { $, Hud, fitApp, fmtMoney, appSize, sizeFrom, watchViewport, type GaugeLevel } from "./ui/hud";
import { TankPip, pipSupported } from "./ui/pip";
import { PetStore } from "./store/petStore";
import { GlowHalos } from "./systems/glowHalos";
import { fishFx } from "./models/fish/swimMaterial";
import { backgroundById, substrateById } from "./scene/look";
import { Panels, choicePopup, confirmPopup, type DebugHost } from "./ui/panels";
import { cropPopup, isPhoto, loadPhoto, photoPopup } from "./ui/photo";
import { bubbleBoot, bubbleOpen, bubbleWipe } from "./ui/bubbleWipe";
import { applyUpdate, holdUpdatesWhile, initUpdates } from "./update";
import { Noclip } from "./controls/noclip";
import { PovControls } from "./ui/joystick";
import { preventZoom } from "./ui/noZoom";
import { hydrateIcons, icon, type IconName } from "./ui/icons";
import { initSound, sound } from "./audio";
import { ScreenRipple } from "./scene/screenRipple";
import { prefs } from "./prefs";
import { Multiplayer, type MpHost, type PetRef, type VisitedPlayer } from "./net/multiplayer";
import { API_BASE, ApiError, api } from "./net/api";
import { PlayersUi } from "./ui/players";

// ------------------------------------------------------------------ state & world
// the bubble screen first, before the tank is built (a no-op in production builds, where the page's inlined boot
// script already put it up; the dev server has no inlined script, so this covers the page as early as it can)
bubbleBoot();
preventZoom();
fitApp();
hydrateIcons();
initSound();
const settingsBtn = $("btnSettings");
settingsBtn.innerHTML = icon("gear");
// holding the Settings button for 4 s toggles hidden debug mode (the click after the hold is swallowed). While it's on,
// the button is red: a single tap still opens Settings, a double tap opens the debug panel. It survives reloads in
// this browser tab (handy while the dev server reloads on every edit) and is gone once the tab is closed.
const DEBUG_KEY = "splashscreen.debug";
/** how long a single tap waits for a second one (only in debug mode; otherwise Settings opens at once) */
const DOUBLE_TAP_MS = 280;
let holdTimer = 0, heldOpen = false, debugMode = false, tapTimer = 0;
/** debug panel: how fast the simulation runs (1 = normal; not saved) */
let debugSpeed = 1;
const setDebugMode = (on: boolean) => {
  debugMode = on;
  settingsBtn.classList.toggle("debug", on);
  try { if (on) sessionStorage.setItem(DEBUG_KEY, "1"); else sessionStorage.removeItem(DEBUG_KEY); } catch { /* private mode */ }
};
try { setDebugMode(sessionStorage.getItem(DEBUG_KEY) === "1"); } catch { /* private mode */ }
const cancelHold = () => clearTimeout(holdTimer);
settingsBtn.addEventListener("pointerdown", () => {
  heldOpen = false;
  clearTimeout(holdTimer);
  holdTimer = window.setTimeout(() => {
    if (store.isOpen || rig.inPov) return;
    heldOpen = true;
    clearTimeout(tapTimer);
    tapTimer = 0;
    sound.unlock();
    haptics.buzz("tap");
    setDebugMode(!debugMode);
    if (debugMode) panels.openDebug(debugHost);
    else { panels.close(); hud.toast("Debug mode off"); }
  }, 4000);
});
for (const ev of ["pointerup", "pointerleave", "pointercancel"]) settingsBtn.addEventListener(ev, cancelHold);
settingsBtn.addEventListener("contextmenu", (e) => e.preventDefault());
settingsBtn.addEventListener("click", () => {
  if (heldOpen) { heldOpen = false; return; }
  if (store.isOpen || rig.inPov) return;
  sound.unlock();
  // a second tap on the button closes the sheet it opened
  if (panels.isShown("settingsPanel")) return panels.close("settingsPanel");
  if (!debugMode) return panels.openSettings();
  if (tapTimer) {
    // second tap in time: the debug panel
    clearTimeout(tapTimer);
    tapTimer = 0;
    panels.openDebug(debugHost);
  } else tapTimer = window.setTimeout(() => { tapTimer = 0; panels.openSettings(); }, DOUBLE_TAP_MS);
});
// pause: freezes the whole simulation (fish, hunger, water, timers) until resumed
const nightTint = new NightTint($("view"));
const halos = new GlowHalos($("view"));
let lastClock = "";
const SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="#f0a020" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" fill="#ffd84d"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>`;
const MOON = `<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="#8fa3e8" stroke="#5a6bb8" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
let paused = false;
/** set during the regular autosave (cloud sync tells it apart from saves the player's actions cause) */
let autoSaving = false;
/** the page is about to restart for a bigger tank */
let upgrading = false;
/** visiting another player's tank (multiplayer): the scene shows a copy of theirs, and your own game waits in `home`.
 *  Only looking around and swimming as a pet work; nothing in their tank changes and nothing is saved from it. */
interface Visit { player: VisitedPlayer; tank: number; home: GameState }
let visit: Visit | null = null;
const pauseBtn = $("btnPause");
const showPause = () => {
  pauseBtn.innerHTML = icon(paused ? "play" : "pause");
  pauseBtn.classList.toggle("on", paused);
  $("hud2d").classList.toggle("paused", paused);
  pauseBtn.setAttribute("aria-label", paused ? "Resume" : "Pause");
  $("pauseOverlay").classList.toggle("hidden", !paused);
};
showPause();
function setPaused(p: boolean) {
  if (p === paused) return;
  paused = p;
  if (p) {
    panels.close();
    state.pausedAt = Date.now();
  } else {
    // pausing freezes every tank, not only the one on screen: the shelf tanks skip the paused time as well
    skipPausedTime(state, Date.now() - (state.pausedAt ?? Date.now()));
    delete state.pausedAt;
  }
  showPause();
  sound.click();
  save();
}
pauseBtn.addEventListener("click", () => setPaused(true));
// the HUD is hidden while paused: a tap anywhere resumes
$("pauseOverlay").addEventListener("click", () => setPaused(false));
let state = loadState();
// a game saved while paused opens paused, and the time away doesn't count against the tank
paused = !!state.paused;
showPause();
const stage = createStage($("view"));
const { scene, camera, renderer } = stage;
const screenRipple = new ScreenRipple(renderer);
stage.setBackground(state.look.background);
stage.setSubstrate(state.look.substrate);
stage.setFrame(state.look.frame ?? "framed");
stage.setPhoto(state.photo);

const env = new Environment(state);
const items = new ItemSystem(state);
const food = new FoodSystem();
const bubbles = new BubbleSystem();
const silt = new SiltSystem();
const ripples = new RippleSystem();
// a bubble reaching the top leaves a faint ring and the odd tiny pop
let lastPop = 0;
bubbles.onSurface = (x, z, r) => {
  const now = performance.now();
  if (now - lastPop < 140 || Math.random() > (r > 0.09 ? 0.9 : 0.18)) return;
  lastPop = now;
  ripples.emit(x, z, 0.16 + r * 2.4, 0.2);
  sound.pop(r);
};
const cleaning = new CleaningSystem();
/** empty shells left by snails that died: scrub them up like waste */
const shells = new ShellSystem();
scene.add(items.group, food.group, bubbles.mesh, ripples.mesh, silt.mesh, cleaning.algaeMesh, cleaning.wasteMesh, shells.group);
// the Tank Light gear: a cool downlight that fades in/out, and keeps the night tint off the tank while on
let lampK = env.lightK(state.time);
/** the glass box (gravel to rim) as a convex outline on screen, in 0..1 view coordinates; null when the camera is in or right up against it */
const tankCorners: Vector3[] = [];
/** the glass box's corners (again after switching to a tank of another size) */
function placeTankCorners() {
  tankCorners.length = 0;
  for (const sx of [-1, 1]) for (const y of [-0.2, TANK.h + TANK.head]) for (const sz of [-1, 1]) tankCorners.push(new Vector3((sx * TANK.w) / 2, y, (sz * TANK.d) / 2));
}
placeTankCorners();
const _corner = new Vector3();
function tankOutline(): TankOutline {
  camera.updateMatrixWorld();
  const pts: [number, number][] = [];
  for (const c of tankCorners) {
    // a corner level with or behind the camera can't be projected: the tank fills the view
    if (_corner.copy(c).applyMatrix4(camera.matrixWorldInverse).z > -camera.near) return null;
    _corner.copy(c).project(camera);
    pts.push([(_corner.x + 1) / 2, (1 - _corner.y) / 2]);
  }
  // convex hull (monotone chain)
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const p of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(pts), ...half([...pts].reverse())];
}
let shadeK = 0; // how much the duckweed mat shades the tank right now
/** the room's ceiling lamp and screens, 0 off .. 1 on (on 6:30 AM to 11 PM in-game; -1 until the first frame sets it) */
let roomLights = -1;
const roomLightsOn = (hour: number) => hour >= 6.5 && hour < 23;
const LID_ON = new Color(0xfff0c0);
const lampCol = new Color();
const lampMoon = new Color();

const fish: Pet[] = [];
const fx = new TankFx(scene);
/** fish that died of neglect: floating until the player taps them away (not part of the living tank) */
const corpses: Pet[] = [];
/** snails that climbed out of an open tank and are crawling on the sideboard: tap one to put it back (or it dries out) */
interface Escapee { f: Critter; left: number; spot: Vector3; face: number; mark: HTMLElement }
const escaped: Escapee[] = [];
const ESCAPERS = new Set<SpeciesId>(["nerite", "mystery"]); // the snails that really do climb out of open tanks
const SIDEBOARD_Y = -0.33; // top of the sideboard the tank stands on
function addEscapee(f: Critter, x: number, z: number, face: number, left: number) {
  const mark = document.createElement("div");
  mark.className = "escape-mark";
  mark.textContent = "!";
  $("hud2d").appendChild(mark);
  f.model.root.quaternion.identity();
  const e: Escapee = { f, left, spot: new Vector3(x, SIDEBOARD_Y + 0.01, z), face, mark };
  // the marker is a button too: when the snail is off-screen (the other tools sit in the front view) it stays on the edge of the screen
  mark.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
    ev.preventDefault();
    if (!paused && tool === "look" && escaped.includes(e)) rescueEscapee(e);
  });
  escaped.push(e);
  return e;
}
function spawnFish(s: FishSave) {
  const f = createPet(s);
  (f.dead ? corpses : fish).push(f);
  castShadows(f.model.root);
  scene.add(f.model.root);
  return f;
}

const hud = new Hud();
const rig = new CameraRig(stage);
const pov = new PovControls($("view"));
// debug: a free-fly camera (switched on from the debug panel) to look around the room and tank
const noclip = new Noclip(stage, $("view"));

food.onRot = (x, z) => cleaning.addWaste(x, floorHeight(x, z) + 0.05, z, 0.6);

// ------------------------------------------------------------------ offline catch-up
function applyOffline() {
  const away = state.paused ? 0 : Math.min(3600, Math.max(0, (Date.now() - state.savedAt) / 1000));
  if (away < 60) return;
  const e = state.env;
  // the floors only stop the drop: a tank already worse than them must not get better while you're away
  e.cleanliness = Math.min(e.cleanliness, Math.max(45, e.cleanliness - away * 0.008));
  for (const f of state.fish) f.hunger = Math.min(f.hunger, Math.max(15, f.hunger - away * 0.02));
  e.temp += (22 - e.temp) * Math.min(1, away / 1800);

  // Fish can sicken while you're away, within sensible limits:
  //  - the first 20 minutes are a free pass
  //  - after that health drains slowly, faster the hungrier the fish & dirtier the water ended up
  //  - at most ~75 points are lost and health never drops below 25: fish get sick, but never die offline
  const grace = Math.max(0, away - 1200);
  const sickened: string[] = [];
  if (grace > 0) {
    const waterBad = Math.min(1, Math.max(0, (70 - e.cleanliness) / 50));
    for (const f of state.fish) {
      if (f.dead) continue;
      const hungerBad = Math.min(1, Math.max(0, (60 - f.hunger) / 60));
      const factor = 0.4 + hungerBad * 0.6 + waterBad * 0.4;
      const before = f.health;
      const loss = Math.min(75, grace * 0.045 * factor);
      f.health = Math.max(Math.min(before, 25), before - loss);
      f.happiness = Math.min(f.happiness, Math.max(20, f.happiness - grace * 0.01));
      if (before >= 30 && f.health < 30) sickened.push(f.name);
    }
  }
  const mins = Math.round(away / 60);
  // with several tanks, say which one (the time away is counted per tank)
  const where = state.tanks.length > 1 ? ` from ${state.tanks[state.active].name}` : "";
  setTimeout(() => {
    if (sickened.length) {
      const who = sickened.length === 1 ? sickened[0] : sickened.slice(0, -1).join(", ") + " and " + sickened[sickened.length - 1];
      hud.toast(`You were away${where} ${mins} min. ${who} got sick while you were gone! Fix the tank and give medicine.`, "sick");
    } else hud.toast(`Welcome back! You were away${where} ${mins} min. The fish missed you!`, "fish");
  }, 600);
}

function loadWorld() {
  applyOffline();
  for (const s of state.fish) spawnFish(s);
  for (const e of state.escaped ?? []) {
    const f = createPet(e.s) as Critter; // only crawlers climb out
    castShadows(f.model.root);
    scene.add(f.model.root);
    addEscapee(f, e.x, e.z, e.face, Math.max(60, e.left));
  }
  const w = state.env.waste;
  for (let i = 0; i + 1 < w.length; i += 2) cleaning.addWaste(w[i], floorHeight(w[i], w[i + 1]) + 0.03, w[i + 1], state.env.wasteK?.[i / 2] ?? 1);
  for (const sh of state.env.shells ?? []) shells.load(sh);
  // food survives a reload; after a real break (a minute or more) it has all sunk, and some will have rotted into waste
  const away = state.paused ? 0 : Math.max(0, (Date.now() - state.savedAt) / 1000);
  food.load(state.env.food ?? [], away >= 60 ? away : 0);
  // older saves: a snail that died floats like a fish; leave its shell on the gravel instead (a dead shrimp is long gone)
  for (const f of [...corpses]) if (f.remains !== "corpse") {
    corpses.splice(corpses.indexOf(f), 1);
    if (f.remains === "shell") dropShell(f, true);
    else f.dispose();
  }
  // saved algae comes back exactly as it was; syncAlgae only tops up what the water has grown while away
  cleaning.load(state.env.algae ?? []);
  cleaning.syncAlgae(state.env.cleanliness, brownShare(env.plantO2(state.items).count)); // plantStats isn't set up yet while the world loads
}

/** SHRIMP_DECAY: seconds a dead shrimp keeps fouling the water; SHRIMP_HIT: the cleanliness lost at once */
const SHRIMP_DECAY = 120, SHRIMP_HIT = 6;
/** A shrimp died: it vanishes in a puff, and its remains foul the water for a while (so algae spreads). */
function shrimpGone(f: Pet) {
  for (let i = 0; i < 6; i++) bubbles.emit(f.pos.x, f.pos.y + 0.05, f.pos.z, 0.025, 0.12, 0.4);
  f.dispose();
  state.env.cleanliness = Math.max(0, state.env.cleanliness - SHRIMP_HIT);
  (state.env.decay ??= []).push(SHRIMP_DECAY);
}

/** A snail died: its soft body is gone and the empty shell sinks to the gravel. */
function dropShell(f: Pet, settle = false) {
  const k = f.model.root.scale.x;
  if (settle) shells.load({ s: f.def.id, v: f.variant, x: f.pos.x, z: f.pos.z, k, r: Math.random() * 6.28 });
  else shells.add(f.def.id, f.variant, f.pos.x, f.pos.y + 0.1, f.pos.z, k);
  f.dispose();
}
loadWorld();

// cached plant stats (recomputed when items change)
let plantStats = env.plantO2(state.items);
const refreshPlants = () => (plantStats = env.plantO2(state.items));

// ------------------------------------------------------------------ economy
function earn(cents: number, why: string | null, at: Vector3 | null, sx = 0, sy = 0, ic?: IconName) {
  if (cents <= 0 || visit) return; // nothing is earned in someone else's tank
  state.cents += cents;
  state.stats.earned += cents;
  hud.floatAt(`+$${fmtMoney(cents)}`, at, camera, sx, sy);
  sound.coin();
  haptics.buzz("coin");
  if (why) hud.toast(why, ic);
}

/** A pet ate an algae spot by itself: a little pocket money, saved up and shown as a quiet +$ (no coin sound or
 *  buzz, since grazing goes on all the time) above the pet that finished the batch. */
let grazeAcc = 0;
function earnGrazed(at: Vector3) {
  if (visit) return;
  grazeAcc += PAY.grazed;
  if (grazeAcc < 5) return;
  const cents = Math.round(grazeAcc);
  grazeAcc = 0;
  state.cents += cents;
  state.stats.earned += cents;
  hud.floatAt(`+$${fmtMoney(cents)}`, at, camera);
}

// hidden debug panel actions (see Panels.openDebug)
const debugHost: DebugHost = {
  addMoney(cents) { state.cents += cents; save(); },
  setHour(hour) {
    // jump forward to the next time the clock reads this hour, so timers never run backwards
    const CYCLE = DAY_SECONDS + NIGHT_SECONDS;
    const cycle = state.time - (((state.time % CYCLE) + CYCLE) % CYCLE);
    let t = cycle + (((hour - 6 + 24) % 24) / 24) * CYCLE;
    if (t < state.time) t += CYCLE;
    state.time = t;
    state.checkinFrom = t;
    state.checkinAt = nextCheckinTime(t);
    save();
  },
  noclip: () => noclip.enabled,
  setNoclip(on) { noclip.setEnabled(on); },
  checkinNow() { state.checkinAt = state.time; },
  setWater(k, v) { state.env[k] = v; save(); },
  spawn(species, variant, seed, name, count) {
    // the first takes the previewed seed (so a seeded pattern comes out as shown), the rest get their own
    let made = 0, err: string | null = null;
    for (let i = 0; i < count && !err; i++) {
      err = addFish(species, variant, i ? randomSeed() : seed, 0, i === 0 && name ? name : undefined);
      if (!err) made++;
    }
    return err && made ? `Spawned ${made}: ${err}` : err;
  },
  speed: () => debugSpeed,
  setSpeed(k) { debugSpeed = k; },
  healAll() {
    for (const f of fish) if (!f.dead) { f.health = 100; f.sick = false; f.treated = 0; f.hunger = Math.max(f.hunger, 60); f.happiness = Math.max(f.happiness, 60); }
    save();
  },
  makeSick() {
    const f = fish.find((x) => !x.dead && !x.sick);
    if (!f) return "No healthy pet to make sick";
    f.health = 20;
    f.sick = true;
    save();
    return `${f.name} is sick`;
  },
  setNeeds(hunger, happiness) { for (const f of fish) if (!f.dead) { f.hunger = hunger; f.happiness = happiness; } save(); },
};

function unusedName() {
  const used = new Set(fish.map((f) => f.name));
  const free = FISH_NAMES.filter((n) => !used.has(n));
  return free.length ? free[Math.floor(Math.random() * free.length)] : "Fishy " + (fish.length + 1);
}

/** a fish bought in the pet store moves into your tank */
function addFish(species: SpeciesId, variant: string, seed: number, price: number, name?: string): string | null {
  if (fish.length >= MAX_FISH) return sound.nope(), "Tank full";
  if (state.cents < price) return sound.nope(), "Not enough";
  state.cents -= price;
  const s: FishSave = {
    id: state.nextId++,
    species,
    variant: normalizeVariant(species, variant),
    seed,
    name: name || unusedName(),
    hunger: 70,
    happiness: 70,
    health: 100,
    x: (Math.random() - 0.5) * 2,
    y: TANK.h - 0.6,
    z: TANK.d / 2 - 0.8,
  };
  state.fish.push(s);
  const f = spawnFish(s);
  sound.welcome();
  hud.toast(`Welcome home, ${f.name} the ${petTitle(species, f.variant)}!`, "star");
  const ratio = env.crowd(envInputs());
  if (ratio > 1) hud.toast("The tank is overcrowded! Add plants or a better filter.", "warning");
  save();
  return null;
}

const panels = new Panels({
  state,
  renderer,
  buyItem(id: string) {
    const c = catalogById(id);
    if (c.extraTank) {
      // a whole new tank: added to the list (it's bought in the Pet Store, so the player goes to it from the My Tanks button)
      const price = extraTankPrice(state.tanks.length);
      if (state.tanks.length >= MAX_TANKS) return sound.nope(), "Owned";
      if (state.cents < price) return sound.nope(), "Not enough";
      state.cents -= price;
      const name = `Tank ${state.tanks.length + 1}`;
      state.tanks.push(newTank(name));
      sound.buy();
      haptics.buzz("buy");
      hud.toast(`Bought ${name}! Go to it from My Tanks, the button under the clock.`, "star");
      save();
      renderTankSwitch();
      return null;
    }
    if (c.minTank && !tankAtLeast(c.minTank)) return sound.nope(), `Needs a ${TANK_SIZES[c.minTank].name} Tank`;
    if (state.cents < c.price) return sound.nope(), "Not enough";
    state.cents -= c.price;
    if (c.kind === "food") {
      state.food[c.food!.type] += c.food!.amount;
      updateFoodChips();
    } else if (c.kind === "care") {
      if (c.care!.type === "conditioner") state.conditioner = (state.conditioner ?? 0) + c.care!.amount;
      else state.medicine += c.care!.amount;
    } else if (c.kind === "gear") {
      state.gear.push(id);
      if (TANK_UPGRADES[id]) state.tank = TANK_UPGRADES[id];
      if (id === "lid") state.env.lidOn = true;
      items.rebuildGear();
    } else {
      items.add(id);
      refreshPlants();
    }
    sound.buy();
    haptics.buzz("buy");
    hud.toast(`Bought ${c.name}!`);
    save();
    if (TANK_UPGRADES[id]) {
      // the bigger tank is built in place behind the bubbles (as switching tanks does), and you're back at the tank
      upgrading = true; // nothing else may start while the bubbles cover the screen
      void bubbleWipe(() => {
        panels.close();
        if (store.isOpen) store.closeNow();
        save(); // the pets as they are now, to come back in the bigger tank
        rebuildActiveTank();
      }).finally(() => (upgrading = false));
    }
    return null;
  },
  fishList: () => fish.map((f) => ({ id: f.id, name: f.name, species: f.def.id, variant: f.variant, seed: f.seed, hunger: f.hunger, happiness: f.happiness, sick: f.sick, treated: f.treated > 0, treatLeft: f.treated, health: f.health, note: f.note, grow: f.grow })),
  buyMedicine() {
    // through the Pet Store's door, so its opening hours still apply
    openStore();
    if (store.isOpen) panels.openShop(0);
  },
  rename(id, name) {
    const f = fish.find((x) => x.id === id);
    if (!f || !name.trim()) return;
    f.name = name.trim().slice(0, 16);
    hud.toast(`${f.name} loves their new name!`, "heart");
    save();
  },
  treat(id) {
    const f = fish.find((x) => x.id === id);
    if (!f || !f.sick || f.treated > 0) return null;
    if (state.medicine <= 0) return sound.nope(), hud.toast("No medicine left. Buy some in Supplies → Food & Care", "pill"), "No medicine";
    state.medicine--;
    f.treated = 45;
    sound.buy();
    haptics.buzz("buy");
    for (let i = 0; i < 8; i++) bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.15, 0.1, 0.8);
    hud.toast(`${f.name} took their medicine. Keep the water good!`, "pill");
    save();
    return null;
  },
  useConditioner() {
    if (!(state.conditioner ?? 0)) return sound.nope(), hud.toast("No water conditioner. Buy some in Supplies → Food & Care", "pill"), "None left";
    state.conditioner!--;
    const e = state.env;
    e.cleanliness = Math.min(100, e.cleanliness + 20);
    e.conditionerT = 180;
    for (let i = 0; i < 18; i++) bubbles.emit((Math.random() - 0.5) * TANK.w * 0.8, TANK.sand + Math.random() * 1.5, (Math.random() - 0.5) * TANK.d * 0.6, 0.06, 0.1, 0.9);
    sound.buy();
    haptics.buzz("buy");
    hud.toast("Water conditioner added. The water sparkles!", "bubbles");
    save();
    return null;
  },
  swimAs(id) {
    const f = fish.find((x) => x.id === id);
    if (f) enterPov(f);
  },
  rehome(id) {
    const i = fish.findIndex((x) => x.id === id);
    if (i < 0) return;
    const f = fish[i];
    f.dispose();
    fish.splice(i, 1);
    // a well-cared-for fish might earn a thank-you gift from the friend; the better its stats, the likelier & bigger
    const condition = f.sick
      ? 0
      : (Math.min(1, f.health / 100) + Math.min(1, f.happiness / 100) + Math.min(1, f.hunger / 50)) / 3;
    const bye = `${f.name} went to live in a friend's tank. Bye ${f.name}!`;
    const chance = Math.max(0, (condition - 0.4) / 0.6); // 0 below 40% condition, 100% at perfect
    if (Math.random() < chance) {
      const gift = Math.max(5, Math.round((f.def.price * (f.bred ? PAY.rehomeBredShare : PAY.rehomeShare) * condition) / 5) * 5);
      earn(gift, `${bye} Their friend gave you a thank-you gift!`, null, window.innerWidth / 2, 80, "money");
    } else {
      hud.toast(bye, "wave");
    }
    save();
  },
  goToTank: (i) => goToTank(i),
  setTankHidden(i, hidden) {
    if (!state.tanks[i]) return;
    if (hidden) state.tanks[i].hidden = true;
    else delete state.tanks[i].hidden;
    save();
    void mp.upload().catch(() => {}); // friends see the change straight away
  },
  renameTank(i, name) {
    if (!state.tanks[i] || !name.trim()) return;
    state.tanks[i].name = name.trim().slice(0, 16);
    renderTankSwitch();
    save();
  },
  moveToTank(id, to) {
    const t = state.tanks[to];
    const f = fish.find((x) => x.id === id);
    if (!t || to === state.active || !f) return null;
    const size = TANK_SIZES[t.tank];
    if (t.fish.filter((x) => !x.dead).length >= size.maxPets) return sound.nope(), `${t.name} is full`;
    // it arrives somewhere in the middle of the other tank (that tank may be a different size)
    const s = f.toSave();
    s.x = +((Math.random() - 0.5) * size.w * 0.5).toFixed(2);
    s.y = +(size.h * 0.6).toFixed(2);
    s.z = 0;
    t.fish.push(s);
    f.dispose();
    fish.splice(fish.indexOf(f), 1);
    sound.click();
    hud.toast(`${f.name} moved to ${t.name}!`, "wave");
    save();
    return null;
  },
  envInfo: () => {
    const inp = envInputs();
    return { capacity: env.capacity(inp.plantCount), bioload: inp.bioload, filter: env.filterLevel, plants: inp.plantCount };
  },
  lightInfo: () => {
    const plants = envInputs().plantCount;
    return { spectrum: env.lightSpectrum, excess: env.lightExcess(state.time, plants), wants: env.lightPower * 2.5, plants };
  },
  toast: (msg) => hud.toast(msg),
  // (mp is made further down; these only run once the game is going)
  sync: API_BASE
    ? {
        run: () => mp.syncNow(),
        last: () => mp.lastSync,
        name: () => mp.name,
        cloud: {
          status: () => cloud.status(),
          available: () => cloud.available,
          on: () => cloud.on,
          setOn: (on) => cloud.setOn(on),
          conflict: () => !!cloud.conflict,
          choose: () => cloud.reask(),
        },
      }
    : null,
  transfer: API_BASE
    ? {
        async make() {
          save();
          // with the cloud save on, the code says which cloud revision its game is, so the new device starts in step
          await cloud.upload();
          try {
            const bundle = { save: JSON.parse(exportSave()), player: mp.profile, cloud: cloud.bundleInfo() };
            const r = await api<{ code: string; minutes: number }>("POST", "/transfer", { body: { data: JSON.stringify(bundle) }, timeout: 30_000 });
            return r;
          } catch (e) {
            return { error: e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : "Couldn't make a code" };
          }
        },
        async use(code) {
          let data: string;
          try {
            data = (await api<{ data: string }>("POST", "/transfer/claim", { body: { code }, timeout: 30_000 })).data;
          } catch (e) {
            return e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : "Couldn't use that code";
          }
          // a code made by this version carries the save and the online identity; older exports are the bare save
          let bundle: { save?: unknown; player?: unknown; cloud?: unknown } | null = null;
          try {
            const v = JSON.parse(data);
            if (v && typeof v === "object" && "save" in v) bundle = v;
          } catch {
            /* importSave reports it */
          }
          const err = importSave(bundle ? JSON.stringify(bundle.save) : data);
          if (err) return err;
          if (bundle?.player && Multiplayer.adopt(bundle.player)) {
            // same player on both devices; and the same cloud save, from the revision the code's game was synced at
            CloudSync.adoptTransfer((bundle.player as { id: string }).id, bundle.cloud);
          }
          resetting = true; // the pagehide save would otherwise write the old tank back
          location.reload();
          return null;
        },
      }
    : null,
  exportSave() {
    save();
    return exportSave();
  },
  importSave(raw) {
    const err = importSave(raw);
    if (err) return err;
    resetting = true; // the pagehide save would otherwise write the old tank back
    location.reload();
    return null;
  },
  resetGame() {
    resetting = true;
    clearState();
    state = defaultState();
    writeState(state);
    location.reload();
  },
  buyLook(kind, id) {
    const def = kind === "background" ? backgroundById(id) : substrateById(id);
    if (state.cents < def.price) return "Not enough";
    state.cents -= def.price;
    state.look.owned.push((kind === "background" ? "bg:" : "sub:") + id);
    this.setLook(kind, id);
    hud.toast(`Bought ${def.name}!`);
    return null;
  },
  setLook(kind, id) {
    if (kind === "background") {
      state.look.background = id;
      stage.setBackground(id);
    } else {
      state.look.substrate = id;
      stage.setSubstrate(id);
    }
    save();
  },
  setFrame(style) {
    state.look.frame = style;
    stage.setFrame(style);
    save();
  },
  onChange: () => save(),
});

$("btnRestart").addEventListener("click", () => restartGame());
function restartGame() {
  resetting = true;
  clearState();
  state = defaultState();
  writeState(state);
  location.reload();
}

// ------------------------------------------------------------------ pet store
const store = new PetStore(
  {
    state,
    buyFish: addFish,
    fishCount: () => fish.length,
    openSupplies: () => panels.openShop(),
    onClose: () => refreshHud(),
    save: () => save(),
  },
  renderer,
);
function openStore() {
  if (rig.inPov || paused || visit) return;
  if (!isShopOpen(state.time)) {
    hud.toast("The Pet Store is closed. It's open 8 AM to 8 PM.", "star");
    return;
  }
  panels.close();
  store.open();
}

// ------------------------------------------------------------------ simulation helpers
/** Share of new algae that is brown diatoms: overfeeding (food rotting on the gravel) pushes it up, too much light for the plants pushes green up */
function brownShare(plants = plantStats.count) {
  const green = 0.25 + env.lightExcess(state.time, plants) * 0.9;
  const brown = 0.25 + food.settledCount() * 0.35;
  return brown / (green + brown);
}
const envIn = { bioload: 0, fishCount: 0, plantO2: 0, plantCount: 0, wasteCount: 0, rottingFood: 0, deadFish: 0, surfaceCover: 0 };
function envInputs() {
  let b = 0;
  for (const f of fish) b += f.bioload;
  envIn.bioload = b;
  envIn.fishCount = fish.length;
  envIn.plantO2 = plantStats.o2;
  envIn.plantCount = plantStats.count;
  envIn.surfaceCover = items.surfaceCover();
  envIn.wasteCount = cleaning.waste + shells.count * 2; // a shell fouls the water like a couple of poops
  envIn.rottingFood = food.settledCount();
  envIn.deadFish = corpses.length + (state.env.decay?.length ?? 0); // shrimp breaking down count like a floating corpse
  return envIn;
}

/** pets already told about being hungry (so the hint shows once per hungry spell) */
const hungerHinted = new Set<number>();
const schoolSum = new Map<SpeciesId, { x: number; y: number; z: number; n: number }>();
for (const id of Object.keys(SPECIES) as SpeciesId[]) schoolSum.set(id, { x: 0, y: 0, z: 0, n: 0 });

const world: PetWorld = {
  temp: 24,
  oxygen: 80,
  dt: 0,
  time: 0,
  obstacles: items.obstacles,
  floorAt: (x, z) => items.surfaceAt(x, z),
  nearestFood: (p, out, diet) => food.nearest(p, out, 7, false, diet),
  schoolCenter(species, out) {
    const s = schoolSum.get(species)!;
    if (s.n) out.set(s.x / s.n, s.y / s.n, s.z / s.n);
    return s.n;
  },
  nearestSettled: (p, out) => food.nearest(p, out, 6, true),
  algaeNear: (p, out, wall) => cleaning.nearestAlgaeOn(p, out, wall),
  graze(p, r) {
    if (!cleaning.eatAlgae(p, r)) return false;
    state.env.cleanliness = Math.min(100, state.env.cleanliness + cleaning.cleanPerAlgae);
    earnGrazed(p);
    return true;
  },
  night: false,
  player: null,
  nearestAlgae: (p, out) => cleaning.nearestAlgae(p, out, 7),
  nibbleAlgae(p) {
    if (!cleaning.nibbleAlgae(p, 1.2, _nib)) return false;
    // a happy little crunch: a few bubbles, and the glass is a touch cleaner
    bubbles.emit(p.x, p.y, p.z, 0.03, 0.02, 0.4);
    state.env.cleanliness = Math.min(100, state.env.cleanliness + cleaning.cleanPerAlgae);
    earnGrazed(p);
    return true;
  },
  bubblerSpot(out) {
    const bp = items.bubblerPos();
    if (!bp || !env.bubblerActive()) return false;
    out.copy(bp);
    return true;
  },
  nearestPlant: (p, out) => items.nearestPlant(p, out),
  baskingSpot: (p, out, path) => items.baskingSpot(p, out, path),
  baskingDeck: (p, out) => items.baskingDeck(p, out),
  nearestFloater: (p, out) => items.nearestFloater(p, out),
  fish,
  puff(x, y, z) {
    for (let i = 0; i < 3; i++) bubbles.emit(x, y, z, 0.12, 0.05, 0.5);
    if (y > TANK.h - 0.8) ripples.emit(x, z, 0.45, 0.35); // a gulp at the surface
  },
  nibblePlant(f, floating) {
    if (visit) return; // a visit only looks: nobody's plants get eaten or uprooted
    // a bite: a few leaf bits drift off, now and then it fouls the water, and a well-chewed plant can come up by the roots
    for (let i = 0; i < 3; i++) bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.04, 0.06, 0.3);
    if (Math.random() < 0.15) cleaning.addWaste(f.pos.x, f.pos.y - 0.2, f.pos.z);
    if (floating) {
      // the raft shrinks a little with every bite, and is gone when it's eaten up
      if (items.nibbleFloater(f.pos, 1.2)) {
        refreshPlants();
        hud.toast(`${f.name} ate a whole raft of duckweed.`, "sprout");
        save();
      } else refreshPlants();
    } else if (Math.random() < 0.04) {
      const it = items.uprootNear(f.pos, 0.8);
      if (it) {
        refreshPlants();
        sound.nope();
        hud.toast(`${f.name} chewed a plant loose! Tap it to replant.`, "sprout");
        save();
      }
    }
  },
  digGravel(f) {
    if (visit) return;
    // kicks up sand, leaves extra waste, and now and then digs up a plant
    for (let i = 0; i < 4; i++) bubbles.emit(f.pos.x, f.pos.y, f.pos.z, 0.045, 0.08, 0.3);
    if (Math.random() < 0.22) cleaning.addWaste(f.pos.x, f.pos.y, f.pos.z);
    if (Math.random() < 0.06) {
      const it = items.uprootNear(f.pos, 1.0);
      if (it) {
        refreshPlants();
        sound.nope();
        hud.toast(`${f.name} dug up a plant! Tap it to replant.`, "sprout");
        save();
      }
    }
  },
};
const _nib = new Vector3();
/** in-game 9pm–7am */
function isNight() {
  return isRestTime(state.time);
}

const _fwd = new Vector3();
const _mouth = new Vector3();

function updateFish(dt: number) {
  for (const s of schoolSum.values()) s.x = s.y = s.z = s.n = 0;
  for (const f of fish) {
    const s = schoolSum.get(f.def.id)!;
    s.x += f.pos.x; s.y += f.pos.y; s.z += f.pos.z; s.n++;
  }
  world.night = isNight();
  world.player = rig.inPov && rig.fish && !rig.fish.dead ? rig.fish : null;
  const inp = envInputs();
  const ratio = env.crowd(inp);
  const crowdScore = ratio <= 1 ? 1 : Math.max(0, 1 - (ratio - 1) * 1.5);
  const e = state.env;
  const cleanScore = e.cleanliness / 100;
  const species = Object.fromEntries((Object.keys(SPECIES) as SpeciesId[]).map((id) => [id, 0])) as Record<SpeciesId, number>;
  for (const f of fish) species[f.def.id]++;
  const o2Score = MathUtils.clamp((e.oxygen - 15) / 45, 0, 1);

  const dying: Pet[] = [];
  const hungryNow: string[] = [];
  for (const f of fish) {
    const controlled = rig.fish === f && (rig.mode === "pov" || rig.mode === "toPov");
    if (controlled) {
      rig.drive(pov.input, world, (x, y, z) => bubbles.emit(x, y, z, 0.03, 0.07, 0.25));
      f.sleeping = false; // the pet you play is wide awake
    } else f.think(world);
    f.updateSleep(dt);
    f.updateMood(dt);
    if (visit) {
      // someone else's tank: the pets swim, rest and animate, but their needs, health and waste stand still
      f.tick(dt);
      f.updateTint();
      continue;
    }

    // eating
    // (the pet you're playing gulps anything that touches its mouth or head, even when nearly full)
    if (f.hunger < (controlled ? 100 : 97)) {
      _fwd.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
      _mouth.copy(f.pos).addScaledVector(_fwd, f.model.noseZ * 0.92);
      const r = Math.max(0.2, f.model.length * 0.35);
      let ate = food.eatAt(_mouth, controlled ? r * 1.6 : r, f.model.down + 0.3, f.def.diet);
      if (!ate && controlled) {
        _mouth.copy(f.pos).addScaledVector(_fwd, f.model.noseZ * 0.45); // the head
        ate = food.eatAt(_mouth, Math.max(0.25, f.model.radius * 1.2), f.model.down + 0.3, f.def.diet);
      }
      if (ate) {
        onEat(f, ate);
        if (_mouth.y > TANK.h - 0.5) ripples.emit(_mouth.x, _mouth.z, 0.32, 0.4); // snapped it up at the surface
      }
    }

    // stats
    f.tick(dt);
    f.hunger = Math.max(0, f.hunger - f.def.hungerRate * HUNGER_PACE * dt);
    const crawl = f.def.crawl;
    if (crawl) {
      // shrimp & snails graze film off everything: a little free cleaning, and they never starve in a healthy tank
      e.cleanliness = Math.min(100, e.cleanliness + crawl.tidy * dt * (0.4 + 0.6 * f.grow));
      if (f.hunger < 85 && e.cleanliness > 35) f.hunger = Math.min(100, f.hunger + crawl.graze * dt);
    }
    const target = 100 * (0.3 * MathUtils.clamp(f.hunger / 60, 0, 1) + 0.2 * cleanScore + 0.2 * o2Score + 0.2 * env.tempScore(f.def.tempMin, f.def.tempMax) + 0.1 * crowdScore);
    speciesNeeds(f, species, ratio);
    // a fish whose species needs aren't met is less happy (up to 30%)
    f.happiness += (target * (0.7 + 0.3 * f.need) - f.happiness) * Math.min(1, dt * 0.06);
    // trouble drains health gently and in proportion: starving or gasping hurts most, a gloomy mood only a little (a pet takes ~15 min to wear down)
    let drain = 0;
    if (f.hunger <= 0) drain += 0.1;
    if (e.oxygen < 10) drain += 0.15;
    if (f.happiness < 30) drain += 0.03 + ((30 - f.happiness) / 30) * 0.04;
    const suffering = drain > 0;
    // a sick fish heals slowly in good care, and quickly with medicine
    const mend = f.sick ? (f.treated > 0 ? 0.8 : 0.05) : 0.25;
    if (f.treated > 0) f.treated = Math.max(0, f.treated - dt);
    f.health = MathUtils.clamp(f.health + (suffering ? -drain : mend) * dt, 0, 100);
    if (!f.sick && f.health < 30) {
      f.sick = true;
      hud.toast(`${f.name} is sick! Fix the tank, then give medicine (Tank → Pets).`, "sick");
    } else if (f.sick && f.health > 55) {
      f.sick = false;
      f.treated = 0;
      hud.toast(`${f.name} feels better!`, "happy");
    }
    f.updateTint();
    // a friendly heads-up long before hunger can hurt
    if (f.hunger < 30 && !f.dead && !hungerHinted.has(f.id)) {
      hungerHinted.add(f.id);
      hungryNow.push(f.name);
    } else if (f.hunger > 55) hungerHinted.delete(f.id);

    // neglect: zero health for a long stretch (with a warning first) is fatal
    if (f.health <= 0 && !controlled) {
      f.critical += dt;
      if (f.critical > 90 && !f.warned) {
        f.warned = true;
        hud.toast(`${f.name} is very weak! Feed them and fix the water, quick!`, "warning");
      }
      if (f.critical > 240) dying.push(f);
    } else {
      f.critical = 0;
      f.warned = false;
    }

    // digestion → waste
    for (let i = f.digest.length - 1; i >= 0; i--) {
      f.digest[i] -= dt;
      if (f.digest[i] <= 0) {
        f.digest.splice(i, 1);
        // drop from the fish's tail (nose faces local +z), then sink to the floor
        poopAt.set(0, -f.model.down * 0.3, f.model.noseZ - f.model.length * 0.95);
        f.model.root.updateWorldMatrix(true, false);
        f.model.root.localToWorld(poopAt);
        cleaning.addWaste(poopAt.x, poopAt.y, poopAt.z, MathUtils.clamp((f.def.size * sizeFromSeed(f.seed)) / 0.8, 0.55, 1.7));
      }
    }
    // idle bubbles
    if (f.breathesBubbles && Math.random() < dt * 0.08) bubbles.emit(f.pos.x, f.pos.y + 0.05, f.pos.z, 0.03, 0.02, 0.5);
  }

  if (!visit && hungryNow.length) {
    const who = hungryNow.length === 1 ? hungryNow[0] : hungryNow.slice(0, -1).join(", ") + " and " + hungryNow[hungryNow.length - 1];
    hud.toast(`${who} ${hungryNow.length === 1 ? "is" : "are"} getting hungry. Drop in a pinch of food!`, "feed");
  }
  for (const f of dying) {
    fish.splice(fish.indexOf(f), 1);
    sound.nope();
    if (f.remains === "dissolve") {
      shrimpGone(f);
      hud.toast(`${f.name} passed away from neglect. Shrimp break down fast: the water is getting dirty and algae is spreading.`, "heartBroken");
    } else if (f.remains === "shell") {
      dropShell(f);
      hud.toast(`${f.name} passed away from neglect. Their empty shell sank to the gravel: scrub it up with the cleaning tool.`, "heartBroken");
    } else {
      corpses.push(f);
      f.die();
      hud.toast(`${f.name} passed away from neglect. Tap ${f.name} to say goodbye.`, "heartBroken");
    }
    save();
  }
  // the departed float at the surface; left too long they foul the water
  for (const f of corpses) {
    f.updateDead(world);
    if (f.deadFor > 90 && Math.random() < dt * 0.15) cleaning.addWaste(f.pos.x, f.pos.y - 0.1, f.pos.z);
  }
}

/** Say goodbye to a fish that died: remove it from the tank. */
function removeCorpse(f: Pet) {
  const i = corpses.indexOf(f);
  if (i < 0) return;
  f.dispose();
  corpses.splice(i, 1);
  hud.toast(`Goodbye ${f.name}. Take better care of the next one!`, "flower");
  save();
}

/** What each species needs from the tank (plants, friends, space, no bullies) → f.need 0..1 and a note for the info card. */
function speciesNeeds(f: Pet, count: Record<SpeciesId, number>, crowd: number) {
  const r = f.def.habitat?.({ count, plants: plantStats.count, crowd, cleanliness: state.env.cleanliness }) ?? { need: 1, note: null };
  const mix = mixedTank(f.def, count); // bullies and hunters in the same tank (config/species/interactions.ts)
  f.need = Math.max(0.2, r.need - mix.penalty);
  f.note = f.need < 0.95 ? (mix.note && mix.penalty >= 1 - r.need ? mix.note : r.note ?? mix.note) : null; // whichever problem is the bigger one
}

const poopAt = new Vector3();

/** Gently push overlapping fish apart so bodies don't pass through each other. */
function separateFish() {
  const n = fish.length;
  for (let i = 0; i < n; i++) {
    const a = fish[i];
    for (let j = i + 1; j < n; j++) {
      const b = fish[j];
      // swimmers and crawlers share the tank without shoving each other; crawlers only mind their own surface
      if (a.surface !== b.surface) continue;
      const min = (a.model.radius + b.model.radius) * 0.5;
      const dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, dz = b.pos.z - a.pos.z;
      const d2 = dx * dx + dy * dy * 2 + dz * dz;
      if (d2 >= min * min || d2 < 1e-8) continue;
      const d = Math.sqrt(d2);
      const push = ((min - d) / d) * 0.45;
      // the player's fish doesn't get shoved around; others yield to it
      const wa = a.playerControlled ? 0 : b.playerControlled ? 2 : 1;
      const wb = b.playerControlled ? 0 : a.playerControlled ? 2 : 1;
      a.pos.x -= dx * push * wa; a.pos.y -= dy * push * wa; a.pos.z -= dz * push * wa;
      b.pos.x += dx * push * wb; b.pos.y += dy * push * wb; b.pos.z += dz * push * wb;
    }
  }
  for (const f of fish) f.clampToTank(world);
}

function onEat(f: Pet, type: FoodType) {
  const wasHungry = f.hunger < 70;
  if (type === "flake") {
    f.hunger = Math.min(100, f.hunger + 9);
    f.happiness = Math.min(100, f.happiness + 1);
  } else {
    f.hunger = Math.min(100, f.hunger + 35);
    f.happiness = Math.min(100, f.happiness + 6);
  }
  state.stats.fed++;
  if (Math.random() < (type === "flake" ? 0.3 : 0.8) * f.def.bioload * (f.def.messy ?? 1)) f.digest.push(8 + Math.random() * 10);
  if (wasHungry) earn(type === "flake" ? PAY.feedFlake : PAY.feedPellet, null, f.pos);
}

// ------------------------------------------------------------------ babies & assassin snails
// Pest snails (ramshorn, trumpet, pond) boom in a dirty or overfed tank; cherry shrimp breed when
// the tank is clean and everyone is happy; assassin snails keep the pest snails in check.
let breedTimer = 25, huntTimer = 40;
const hinted = new Set<SpeciesId>();

function addBaby(parent: Pet) {
  const s: FishSave = {
    id: state.nextId++,
    species: parent.def.id,
    variant: parent.variant,
    seed: randomSeed(),
    grow: 0.4,
    bred: true,
    name: unusedName(),
    hunger: 80,
    happiness: 75,
    health: 100,
    x: parent.pos.x + (Math.random() - 0.5) * 0.3,
    y: parent.pos.y,
    z: parent.pos.z,
  };
  state.fish.push(s);
  const f = spawnFish(s);
  const dirty = parent.def.breeds!.when === "dirty";
  hud.toast(
    hinted.has(parent.def.id)
      ? `${dirty ? "🐌" : "🦐"} A baby ${parent.def.name} hatched!`
      : dirty
        ? `🐌 A baby ${parent.def.name} hatched! A messy or overfed tank makes them multiply. An assassin snail keeps them in check.`
        : `🦐 A baby ${parent.def.name} hatched! Happy shrimp in a clean tank make families.`,
  );
  hinted.add(parent.def.id);
  void f;
}

function tryBreed() {
  const e = state.env;
  for (const id of Object.keys(SPECIES) as SpeciesId[]) {
    if (fish.length >= MAX_FISH) return;
    const b = SPECIES[id].breeds;
    if (!b) continue;
    const mine = fish.filter((f) => f.def.id === id);
    const adults = mine.filter((f) => f.grow >= 1 && !f.sick);
    if (adults.length < b.need || mine.length >= b.max) continue;
    let ok: boolean;
    if (b.when === "dirty") ok = e.cleanliness < 70 || food.settledCount() >= 6;
    else {
      const happy = mine.reduce((a, f) => a + f.happiness, 0) / mine.length;
      const fed = mine.reduce((a, f) => a + f.hunger, 0) / mine.length;
      ok = happy >= 65 && fed >= 40 && e.cleanliness >= 60 && env.tempScore(SPECIES[id].tempMin, SPECIES[id].tempMax) >= 1;
    }
    if (ok && Math.random() < (b.when === "dirty" ? 0.55 : 0.3)) addBaby(adults[Math.floor(Math.random() * adults.length)]);
  }
}

function tryHunt() {
  const hunters = fish.filter((f) => f.def.hunts && !f.sick && f.grow >= 1);
  if (!hunters.length) return;
  const prey = fish.filter((f) => f.def.kind === "snail" && f.def.breeds?.when === "dirty").sort((a, b) => a.grow - b.grow);
  if (!prey.length) return;
  const hunter = hunters[Math.floor(Math.random() * hunters.length)];
  if (hunter.hunger > 85 && Math.random() < 0.6) return; // full up
  const victim = prey[0];
  fish.splice(fish.indexOf(victim), 1);
  bubbles.emit(victim.pos.x, victim.pos.y + 0.1, victim.pos.z, 0.03, 0.15, 0.6);
  dropShell(victim);
  hunter.hunger = Math.min(100, hunter.hunger + 30);
  hud.toast(`🐌 ${hunter.name} the assassin snail ate a ${victim.def.name}!`);
  save();
}

/** Crabs and crayfish prey on tank mates now and then (what each may catch is its `predator` data). */
function tryPredation() {
  for (const hunter of [...fish]) {
    const pr = hunter.def.predator;
    if (!pr || hunter.dead || hunter.sick || hunter.grow < 1 || !fish.includes(hunter)) continue;
    if (hunter.hunger > 85 && Math.random() < 0.6) continue; // full up
    if (Math.random() > pr.chance) continue;
    const prey = fish.filter((v) => {
      if (v === hunter || v.dead || (v.def.predator && v.def.kind === "shrimp")) return false; // (crabs and crayfish stay out of each other's way)
      const d = v.def;
      if (d.kind === "snail") return !!pr.snails;
      if (d.kind === "shrimp") return pr.shrimp === "any" || (pr.shrimp === "small" && (v.grow < 1 || d.size <= 0.3)) || (pr.shrimp === "baby" && v.grow < 1);
      if (pr.fish === "fry") return v.grow < 1;
      if (pr.fish === "slow") return d.speed <= 0.6 && d.bioload <= 0.6 || d.depth[1] <= 0.4 && d.bioload <= 0.6;
      if (pr.fish === "nip") return d.speed <= 0.6 && d.depth[0] >= 0.15;
      return false;
    }).sort((a, b) => a.grow - b.grow || a.def.bioload - b.def.bioload);
    const victim = prey[0];
    if (!victim) continue;
    const who = `${hunter.name} the ${hunter.def.name.toLowerCase()}`;
    if (pr.fish === "nip" && victim.def.kind === "fish") {
      // only a nip: it hurts and upsets the fish but doesn't kill it
      victim.health = Math.max(5, victim.health - 15);
      victim.happiness = Math.max(0, victim.happiness - 20);
      bubbles.emit(victim.pos.x, victim.pos.y, victim.pos.z, 0.03, 0.12, 0.5);
      hud.toast(`🦞 ${who} nipped ${victim.name}!`, "sick");
    } else {
      fish.splice(fish.indexOf(victim), 1);
      bubbles.emit(victim.pos.x, victim.pos.y + 0.1, victim.pos.z, 0.03, 0.15, 0.6);
      if (victim.def.kind === "snail") dropShell(victim);
      else victim.dispose();
      hunter.hunger = Math.min(100, hunter.hunger + 30);
      hud.toast(`${hunter.def.kind === "shrimp" ? "🦀" : "🐟"} ${who} caught ${victim.name} the ${victim.def.name.toLowerCase()}!`, "sick");
    }
    save();
  }
}

// ------------------------------------------------------------------ parents' check-in
// schedule the first visit (new game, or a save from before random visits)
if (state.checkinAt == null || state.checkinAt < state.time || state.checkinAt - state.time > 24 * GAME_HOUR) {
  state.checkinFrom = state.time;
  state.checkinAt = nextCheckinTime(state.time);
}
delete state.checkinTimer;

/** 0..1 toward the next visit, for the ring around $ (it fills more slowly when they come later) */
function checkinProgress() {
  const from = state.checkinFrom ?? state.time, to = state.checkinAt ?? state.time + 1;
  return to > from ? MathUtils.clamp((state.time - from) / (to - from), 0, 1) : 0;
}

function checkin() {
  const inp = envInputs();
  const e = state.env;
  const n = Math.max(1, fish.length);
  let happy = 0, fed = 0, tempOk = 0;
  for (const f of fish) {
    happy += f.happiness;
    fed += Math.min(1, f.hunger / 50);
    tempOk += env.tempScore(f.def.tempMin, f.def.tempMax);
  }
  const score = (e.cleanliness / 100 + Math.min(1, e.oxygen / 60) + tempOk / n + happy / n / 100 + fed / n) / 5;
  const ratio = env.crowd(inp);
  const crowdMult = ratio <= 1 ? 1 : Math.max(0.3, 1 - (ratio - 1));
  const pay = Math.round((PAY.checkinMax * score * crowdMult) / 5) * 5;
  if (score < 0.45 || pay <= 0) {
    // struggling tank: no allowance, but the parents leave a little help (only when you're out of it, so it can't be farmed)
    const sickOne = fish.some((f) => f.sick);
    if (sickOne && state.medicine <= 0) {
      state.medicine = 1;
      hud.toast("Dad checked the tank: \"It needs some love. I left a bottle of medicine by the tank.\"", "pill");
    } else if (!(state.conditioner ?? 0)) {
      state.conditioner = 1;
      hud.toast("Dad checked the tank: \"It needs some love. I left some water conditioner to help.\"", "pill");
    } else hud.toast("Dad checked the tank: \"It needs some love before allowance!\"", "look");
    save();
    return;
  }
  const who = Math.random() < 0.5 ? "Mom" : "Dad";
  const line = score > 0.85 ? "Amazing job!" : score > 0.65 ? "Nice work!" : "Not bad, keep it up!";
  const crowd = ratio > 1 ? " (a bit crowded…)" : "";
  earn(pay, `${who} checked the tank: "${line}"${crowd}`, null, appSize.w / 2, 80, "money");
}

// ------------------------------------------------------------------ 2D tools & input
type Tool = "look" | "feed" | "clean" | "move";
let tool: Tool = "look";
let foodType: FoodType = "flake";
function setTool(t: Tool) {
  tool = t;
  document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === t));
  $("feedChooser").classList.toggle("hidden", t !== "feed");
  $("hud2d").classList.toggle("feeding", t === "feed");
  $("hud2d").classList.toggle("look-tool", t === "look");
  $("brush").classList.toggle("hidden", t !== "clean");
  $("hud2d").classList.toggle("moving", t === "move");
  select(null);
  if (t !== "look") rig.orbitReset(); // the other tools work from the front
}
// Move tool: the item last tapped or dragged is "selected" for the Remove button, R key and mouse wheel
let selected: ItemSave | null = null;
function select(it: ItemSave | null) {
  selected = it;
  $("rotateBar").classList.toggle("hidden", tool !== "move" || !it);
  ($("delItem") as HTMLButtonElement).disabled = !it;
}
/** sand kicked up at the foot of an item being moved or turned: a bigger, wider cloud for a bigger item (plants also shake loose a few bubbles) */
function stir(p: Vector3 | null, n: number, itemId?: string) {
  if (!p) return;
  const c = itemId ? catalogById(itemId) : null;
  const r = c?.radius ?? 0.3, h = c?.height ?? 0.6;
  // bulk: footprint and height together (a shipwreck ≫ a pebble pile), 1 ≈ a typical item
  const k = MathUtils.clamp(Math.sqrt(r * (0.4 + h * 0.3)) / 0.4, 0.7, 2.4);
  silt.setColor(substrateById(state.look.substrate).a);
  silt.emit(p.x, p.y + 0.05, p.z, Math.round((n + 1) * k), 0.3 * Math.sqrt(k), r * 1.4, 0.6 + 0.4 * k);
  if (c?.kind === "plant") for (let i = 0; i < Math.ceil((n * k) / 2); i++) bubbles.emit(p.x, p.y + 0.3, p.z, 0.03, r * 0.8, 0.35);
}
/** turn an item by 45° steps (+1 = clockwise from above) */
function rotateItem(it: ItemSave, steps: number) {
  items.rotate(it, steps);
  select(it);
  stir(items.posOf(it), 7, it.id);
  haptics.buzz("buy");
  save();
}
$("placeItem").addEventListener("click", () => select(null));
$("delItem").addEventListener("click", () => {
  const it = selected;
  if (!it) return;
  const name = catalogById(it.id).name;
  confirmPopup(`Remove ${name}?`, "It will be taken out of the tank for good (no refund).", "Remove", () => {
    if (selected !== it) return;
    stir(items.posOf(it), 6, it.id);
    items.remove(it.uid);
    select(null);
    refreshPlants();
    haptics.buzz("buy");
    save();
  });
});
// Feed / Clean / Move are toggles: tap one to switch it on, tap it again to switch it off. With none on, the game is in "look" mode
document.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.addEventListener("click", () => setTool(tool === b.dataset.tool ? "look" : (b.dataset.tool as Tool))));
document.querySelectorAll<HTMLButtonElement>("[data-food]").forEach((b) =>
  b.addEventListener("click", () => {
    foodType = b.dataset.food as FoodType;
    document.querySelectorAll<HTMLButtonElement>("[data-food]").forEach((x) => x.classList.toggle("active", x === b));
  }),
);
$("btnShop").addEventListener("click", () => openStore());
$("btnTank").addEventListener("click", () => (panels.isShown("tankPanel") ? panels.close("tankPanel") : panels.openTank()));
function updateFoodChips() {
  $("flakeCount").textContent = String(state.food.flake);
  $("pelletCount").textContent = String(state.food.pellet);
}
updateFoodChips();
setTool("look");

const view = $("view");
const ndc = new Vector2();
const ray = new Raycaster();
const dropPlane = new Plane(new Vector3(0, 0, 1), 0);
const _hit = new Vector3();
const _pv = new Vector3();
const brush = $("brush");
const BRUSH_R = 42;

let lastStir = 0;
const press = { swipe: false, rotated: false, id: -1, x: 0, y: 0, t: 0, moved: false, dragAcc: 0, lx: 0, ly: 0, timer: 0 as unknown as ReturnType<typeof setTimeout>, consumed: false };

function toNdc(x: number, y: number) {
  ndc.set((x / appSize.w) * 2 - 1, -(y / appSize.h) * 2 + 1);
  return ndc;
}

// ---- escaped snails (open tank)
function letEscape(f: Critter) {
  fish.splice(fish.indexOf(f), 1);
  f.sleeping = false;
  const side = Math.random() < 0.5 ? -1 : 1;
  const x = side * (TANK.w / 2 + (side > 0 ? 1.95 : 0.9) + Math.random() * 0.7); // the picture frame stands on the right
  const z = 0.1 + Math.random() * (TANK.d / 2 - 0.3);
  addEscapee(f, x, z, Math.random() * 6.28, 150);
  // in wallpaper mode the pulsing marker at the top centre says it (and plays the sound): no toast to pop up later
  if (!wallpaper) {
    hud.toast(`${f.name} the ${f.def.name.toLowerCase()} climbed out of the open tank! Switch to the Look tool and tap ${f.name} to put them back.`, "warning");
    sound.notify();
  }
  save();
}

function rescueEscapee(e: Escapee) {
  escaped.splice(escaped.indexOf(e), 1);
  e.mark.remove();
  const f = e.f;
  const x = (Math.random() - 0.5) * TANK.w * 0.6, z = (Math.random() - 0.5) * TANK.d * 0.4;
  f.dropIn(x, z);
  f.happiness = Math.max(0, f.happiness - 8);
  fish.push(f);
  ripples.emit(x, z, 0.6, 0.5);
  for (let i = 0; i < 4; i++) bubbles.emit(x, TANK.h - 0.3, z, 0.05, 0.2, 0.6);
  sound.plop();
  haptics.buzz("buy");
  hud.toast(`${f.name} is back in the tank. Phew!`, "fish");
  save();
}

function pickEscaped(x: number, y: number): Escapee | null {
  let best: Escapee | null = null, bestD = 1e9;
  for (const e of escaped) {
    _pv.copy(e.spot).project(camera);
    const sx = (_pv.x * 0.5 + 0.5) * appSize.w, sy = (-_pv.y * 0.5 + 0.5) * appSize.h;
    const d = Math.hypot(sx - x, sy - (y + 14)); // a bit generous: they're small
    if (d < 44 && d < bestD) { bestD = d; best = e; }
  }
  return best;
}

let escapeCool = 25;
function updateEscaped(dt: number) {
  // an open tank: a snail that likes to climb may go over the top (more often when the water is dirty)
  escapeCool -= dt;
  if (escapeCool <= 0) {
    escapeCool = 20;
    if (!env.lidActive()) {
      const p = state.env.cleanliness < 50 ? 0.12 : 0.06;
      const f = fish.find((x) => x instanceof Critter && ESCAPERS.has(x.def.id) && !x.dead && !x.sick && x.grow >= 1 && rig.fish !== x && Math.random() < p);
      if (f) letEscape(f as Critter);
    }
  }
  // out of the water: crawl slowly along the sideboard, and dry out if nobody puts them back
  for (let i = escaped.length - 1; i >= 0; i--) {
    const e = escaped[i];
    e.left -= dt;
    if (e.left <= 0) {
      e.mark.remove();
      escaped.splice(i, 1);
      e.f.dispose();
      hud.toast(`${e.f.name} dried out on the sideboard. An open tank is risky: a lid keeps snails in.`, "sick");
      save();
      continue;
    }
    e.face += (Math.random() - 0.5) * dt * 1.2;
    const side = Math.sign(e.spot.x) || 1;
    e.spot.x += Math.sin(e.face) * 0.05 * dt;
    e.spot.z += Math.cos(e.face) * 0.05 * dt;
    e.spot.x = side * MathUtils.clamp(Math.abs(e.spot.x), TANK.w / 2 + 0.6, TANK.w / 2 + 2.4);
    e.spot.z = MathUtils.clamp(e.spot.z, 0, TANK.d / 2 - 0.1);
    e.f.model.root.position.copy(e.spot);
    e.f.model.root.rotation.set(0, e.face, 0);
    e.f.model.animate?.(dt, 0.7, 0, 0);
  }
}
/** keep each "!" marker above its snail (every frame) */
function placeEscapeMarks() {
  for (const e of escaped) {
    _pv.set(e.spot.x, e.spot.y + 0.5, e.spot.z).project(camera);
    const off = rig.inPov;
    e.mark.style.display = off ? "none" : "";
    let sx = (_pv.x * 0.5 + 0.5) * appSize.w, sy = (-_pv.y * 0.5 + 0.5) * appSize.h;
    if (_pv.z > 1) { sx = appSize.w - sx; sy = appSize.h - sy; } // behind the camera: mirror it so it still points the right way
    // off-screen (a phone's front view is narrower than the sideboard): park the marker on the nearest screen edge
    sx = MathUtils.clamp(sx, 24, appSize.w - 24);
    sy = MathUtils.clamp(sy, 100, appSize.h - 130);
    e.mark.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
    e.mark.classList.toggle("urgent", e.left < 45);
  }
}

function pickFish(x: number, y: number): Pet | null {
  let best: Pet | null = null, bestD = 1e9;
  const pxPerUnit = appSize.h / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.position.distanceTo(stage.front.target));
  for (const f of [...fish, ...corpses]) {
    _pv.copy(f.pos).project(camera);
    const sx = (_pv.x * 0.5 + 0.5) * appSize.w, sy = (-_pv.y * 0.5 + 0.5) * appSize.h;
    const d = Math.hypot(sx - x, sy - y);
    const r = Math.max(30, f.model.length * pxPerUnit * 0.75);
    if (d < r && d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

/** a tap on the glass: nearby fish flick away or glance at it */
const glassPlane = new Plane(new Vector3(0, 0, 1), -TANK.d / 2);
function tapGlass(x: number, y: number) {
  ray.setFromCamera(toNdc(x, y), camera);
  if (!ray.ray.intersectPlane(glassPlane, _hit)) return;
  for (const f of fish) f.tapGlass(_hit, 2.6);
  bubbles.emit(_hit.x, _hit.y, _hit.z - 0.15, 0.02, 0.15, 0.4);
}

/** screen px of finger travel per pinch while dragging in feed mode */
const FEED_STEP = 34;
let lastDrop = 0;
function dropFood(x: number, y: number, dragging = false) {
  const now = performance.now();
  if (!dragging && now - lastDrop < 130) return; // double-tap / mash guard: don't waste a pinch
  if (state.food[foodType] <= 0) {
    hud.toast(foodType === "flake" ? "Out of flakes! Buy more in Supplies → Food & Care" : "Out of treats! Buy more in Supplies → Food & Care", "shop");
    return;
  }
  ray.setFromCamera(toNdc(x, y), camera);
  if (!ray.ray.intersectPlane(dropPlane, _hit)) return;
  if (_hit.y < TANK.sand - 0.5 || _hit.y > TANK.h + 1.5 || Math.abs(_hit.x) > TANK.w / 2 + 0.3) return;
  lastDrop = now;
  state.food[foodType]--;
  sound.plop();
  updateFoodChips();
  const dz = (Math.random() - 0.3) * TANK.d * 0.5;
  food.drop(foodType, _hit.x, dz);
  ripples.emit(_hit.x, dz, 0.6, 0.5);
  for (const f of fish) f.notice(_hit.x, dz); // nearby fish drift over to look, even when not hungry
}

/** duckweed grows faster in clean, lit water, buds new rafts, and smothers the surface when left alone */
let coverWarned = false;
function growDuckweed(dt: number) {
  if (!state.items.some((it) => catalogById(it.id).floating)) return;
  const rate = (0.4 + 0.6 * (state.env.cleanliness / 100)) * (1 + 0.25 * env.lightPower * env.lightK(state.time));
  const born = items.growFloaters(dt, rate, 6, MAX_ITEMS);
  if (born) {
    refreshPlants();
    ripples.emit(born.x, born.z, 0.4, 0.3);
    save();
  }
  const cover = items.surfaceCover();
  if (cover > 3.2 && !coverWarned) {
    coverWarned = true;
    hud.toast("Duckweed is covering the surface and blocking air. Skim it with the Clean tool!", "sprout");
  } else if (cover < 2.4) coverWarned = false;
  // sizes feed the oxygen total, so keep it fresh now and then
  if (Math.random() < dt * 0.2) refreshPlants();
}

let scrubAcc = 0;
function scrubAt(x: number, y: number) {
  const r = cleaning.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h);
  const sh = shells.scrub(x, y, BRUSH_R, camera, appSize.w, appSize.h);
  const sk = items.skim(x, y, BRUSH_R, camera, appSize.w, appSize.h);
  if (sk.touched) {
    refreshPlants();
    sound.scrub();
    if (sk.removed) save();
    // skimming duckweed pays a little, in proportion to how much came off
    scrubAcc += sk.amount * PAY.duckweed;
    if (scrubAcc >= 5) {
      earn(Math.round(scrubAcc), null, null, x, y - 30);
      scrubAcc = 0;
    }
  }
  if (!r.algae && !r.waste && !sh) return;
  const e = state.env;
  e.cleanliness = Math.min(100, e.cleanliness + r.algaeK * cleaning.cleanPerAlgae + r.wasteK * 1.2 + sh * 3);
  state.stats.scrubbed += r.algae + r.waste + sh;
  sound.scrub();
  scrubAcc += r.algaeK * PAY.algae + r.wasteK * PAY.waste + sh * PAY.shell; // bigger spots / poops pay more
  if (sh) save();
  if (scrubAcc >= 5) {
    earn(Math.round(scrubAcc), null, null, x, y - 30);
    scrubAcc = 0;
  }
  if (Math.random() < 0.6) {
    ray.setFromCamera(toNdc(x, y), camera);
    if (ray.ray.intersectPlane(dropPlane, _hit)) bubbles.emit(_hit.x, Math.max(_hit.y, TANK.sand + 0.2), TANK.d / 2 - 0.2, 0.04, 0.3, 0.6);
  }
}

function moveBrush(x: number, y: number) {
  brush.style.transform = `translate(${x}px, ${y}px)`;
}

const pointers = new Map<number, { x: number; y: number }>();
let pinchDist = 0;
function pinchGap() {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
view.addEventListener("pointerdown", (e) => {
  if (paused) return;
  if (rig.inPov || panels.isOpen()) {
    if (panels.isOpen() && !rig.inPov) panels.close();
    return;
  }
  // a second finger starts a pinch zoom (and cancels whatever the first finger was doing)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    view.setPointerCapture(e.pointerId);
    clearTimeout(press.timer);
    press.consumed = true;
    if (items.dragging) items.endDrag();
    pinchDist = pinchGap();
    return;
  }
  if (press.id !== -1) return;
  view.setPointerCapture(e.pointerId);
  Object.assign(press, { swipe: false, rotated: false, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false, consumed: false, dragAcc: 0, lx: e.clientX, ly: e.clientY });
  // a snail that climbed out of the tank: tap it to put it back (Look tool only)
  const esc = tool === "look" ? pickEscaped(e.clientX, e.clientY) : null;
  if (esc) {
    press.consumed = true;
    rescueEscapee(esc);
    return;
  }
  if (wallpaper) wallActive();
  // wallpaper mode: a sideways swipe along the bottom strip (where the toolbar usually is) goes to the next tank
  if (wallpaper && state.tanks.length > 1 && e.clientY > appSize.h - WALL_SWIPE_ZONE) press.swipe = true;
  if (tool === "clean") {
    if (!press.swipe) {
      moveBrush(e.clientX, e.clientY);
      scrubAt(e.clientX, e.clientY);
    }
    // wallpaper mode: scrubbing works as normal, a tap knocks on the glass, holding still leaves
    if (wallpaper) {
      if (!press.swipe) view.classList.add("wall-touch");
      press.timer = setTimeout(() => {
        if (press.id === -1 || press.moved || pointers.size > 1) return;
        press.consumed = true;
        exitWallpaper(press.x, press.y);
      }, WALL_EXIT_MS);
    }
  } else if (tool === "move") {
    if (items.beginDrag(toNdc(e.clientX, e.clientY), camera, e.clientY)) {
      press.consumed = true;
      const d = items.dragging!;
      if (!d.gear) {
        // the first touch only selects a plant or decoration (no turn yet); taps after that turn it
        press.rotated = selected !== d.it; // this press just selected it: its release must not turn it
        select(d.it as ItemSave);
      }
    }
  } else {
    // long-press a fish to swim as it; keep holding the tank away from any fish for wallpaper mode
    press.timer = setTimeout(() => {
      if (press.id === -1 || press.moved) return;
      const f = pickFish(press.x, press.y);
      if (f) {
        press.consumed = true;
        if (f.dead) { if (!visit) removeCorpse(f); }
        else enterPov(f);
      } else if (visit) {
        // a visit: no photo frame or wallpaper mode
      } else if (tool === "look" && onPhoto(press.x, press.y)) {
        press.consumed = true;
        haptics.buzz("tap");
        openPhotoPopup();
      } else if (tool === "look" && onTank(press.x, press.y)) {
        press.timer = setTimeout(() => {
          if (press.id === -1 || press.moved || pointers.size > 1) return;
          press.consumed = true;
          enterWallpaper(press.x, press.y);
        }, WALL_HOLD_MS - 420);
      }
    }, 420);
  }
});

view.addEventListener("pointermove", (e) => {
  if (rig.inPov) return;
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size >= 2) {
    // pinch: fingers apart zoom in, together zoom out
    const d = pinchGap();
    if (pinchDist > 8 && d > 8 && !wallpaper) rig.zoomBy(pinchDist / d); // wallpaper mode stays on the front view
    pinchDist = d;
    return;
  }
  if (e.pointerId === press.id && press.swipe) {
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
    return; // a tank swipe: no scrubbing
  }
  if (tool === "clean") moveBrush(e.clientX, e.clientY);
  if (e.pointerId !== press.id) return;
  const wasMoved = press.moved;
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) press.moved = true;
  if (tool === "feed" && press.moved) {
    // dragging sprinkles a trail of food: one pinch every FEED_STEP px, each costing food, so a long drag overfeeds
    if (!wasMoved) dropFood(press.x, press.y, true);
    press.dragAcc += Math.hypot(e.clientX - press.lx, e.clientY - press.ly);
    while (press.dragAcc >= FEED_STEP) {
      press.dragAcc -= FEED_STEP;
      dropFood(e.clientX, e.clientY, true);
    }
  }
  // Look tool: drag the water to swing round the tank. With the lid on you can swing round the sides and peek a little
  // from above, but not look down through the hood (lid off: full top view)
  if (tool === "look" && press.moved && !press.consumed) rig.orbitBy(e.clientX - press.lx, e.clientY - press.ly, env.lidActive() ? 0.3 : undefined);
  press.lx = e.clientX;
  press.ly = e.clientY;
  if (tool === "clean") scrubAt(e.clientX, e.clientY);
  else if (tool === "move" && items.dragging && press.moved) {
    items.drag(toNdc(e.clientX, e.clientY), camera, e.clientY);
    const now = performance.now();
    if (now - lastStir > 70) {
      lastStir = now;
      const d = items.dragging;
      // only things that rest on the gravel kick up sand: the feeder, filter, heater and chiller hang on the back glass or rim
      if (!d.gear || d.gear.free) stir(d.mesh.position, 2, d.gear ? undefined : (d.it as ItemSave).id);
    }
  }
});

const endPress = (e: PointerEvent) => {
  pointers.delete(e.pointerId);
  // the finger lifting is the "user gesture" a browser needs before it allows full screen (on touch screens the
  // hold itself doesn't count), so wallpaper mode asks for it here
  if (wallFsPending && e.type === "pointerup") requestWallFullscreen();
  pinchDist = 0;
  if (e.pointerId !== press.id) return;
  clearTimeout(press.timer);
  press.id = -1;
  if (wallpaper) {
    wallActive(); // (the fish may still be reacting to the touch)
    view.classList.remove("wall-touch");
    if (press.swipe) {
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      if (e.type === "pointerup" && !press.consumed && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) wallStepTank(dx < 0 ? 1 : -1, e.clientX, e.clientY);
      return;
    }
    // a tap (no drag, no hold) knocks on the glass: nearby fish dart off or come to look
    if (e.type === "pointerup" && !press.moved && !press.consumed && tool === "clean") tapGlass(e.clientX, e.clientY);
    return;
  }
  if (tool === "look" && press.moved && !press.consumed && !rig.inPov) rig.orbitRelease(); // a light peek springs back, a hard drag stays
  // Look tool: tap the top of the tank, by the lid, to put the lid on or take it off
  if (tool === "look" && !press.moved && !press.consumed && !rig.inPov && env.has("lid") && !visit) {
    ray.setFromCamera(toNdc(e.clientX, e.clientY), camera);
    if (ray.intersectObject(stage.lidHit).length) {
      state.env.lidOn = !env.lidActive();
      hud.toast(state.env.lidOn ? "Lid on: keeps the heat in and snails from climbing out" : "Lid off: look in from the side and top");
      save();
      return;
    }
  }
  if (tool === "move") {
    const dragged = items.dragging;
    if (dragged) items.endDrag();
    // a tap anywhere in the tank (on an item or not) turns the selected item one step clockwise
    if (!press.moved && !press.rotated && selected && !dragged?.gear) rotateItem(selected, 1);
    else if (dragged) save();
    return;
  }
  if (press.consumed || press.moved || rig.inPov) return;
  if (tool === "look") {
    const f = pickFish(e.clientX, e.clientY);
    if (f?.dead) { if (!visit) removeCorpse(f); }
    else if (f) enterPov(f);
    else if (visit) tapGlass(e.clientX, e.clientY);
    else {
      // tap a plant a goldfish dug up to replant it
      const hit = items.pick(toNdc(e.clientX, e.clientY), camera);
      if (hit?.it.up) {
        items.replant(hit.it);
        refreshPlants();
        sound.buy();
        haptics.buzz("buy");
        hud.toast("Replanted!", "sprout");
        save();
      } else tapGlass(e.clientX, e.clientY);
    }
  } else if (tool === "feed" && e.type === "pointerup") {
    dropFood(e.clientX, e.clientY);
  }
};
view.addEventListener("pointerup", endPress);
view.addEventListener("pointercancel", endPress);
view.addEventListener("contextmenu", (e) => e.preventDefault());

// mouse wheel over an item turns it, one 45° step per notch (trackpad scrolling is accumulated)
let wheelAcc = 0, wheelTimer = 0 as unknown as ReturnType<typeof setTimeout>;
view.addEventListener("wheel", (e) => {
  if (wallpaper) return void e.preventDefault(); // no zooming in wallpaper mode
  if (paused || rig.inPov || panels.isOpen() || items.dragging) return;
  const hit = tool === "move" && !e.ctrlKey ? items.pick(toNdc(e.clientX, e.clientY), camera) : null;
  const target = tool === "move" && !e.ctrlKey ? hit?.it ?? selected : null;
  if (!target) {
    // otherwise the wheel (or a trackpad pinch, which arrives as ctrl + wheel) zooms the tank
    e.preventDefault();
    const dy = e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
    rig.zoomBy(Math.exp(dy * (e.ctrlKey ? 0.01 : 0.0015)));
    return;
  }
  e.preventDefault();
  if (hit) select(hit.it);
  wheelAcc += e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => (wheelAcc = 0), 250);
  if (Math.abs(wheelAcc) >= 50) {
    rotateItem(target, Math.sign(wheelAcc));
    wheelAcc = 0;
  }
}, { passive: false });

// keyboard shortcuts in 2D
window.addEventListener("keydown", (e) => {
  // P: the tank floats in its own window (desktop Chrome / Edge), and P again brings it back
  if (tankPip.isOpen) {
    if (e.code === "KeyP" && !e.repeat) tankPip.close();
    return; // the page only says where the tank went
  }
  if (e.code === "KeyP" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e)) return openPip();
  if (paused) {
    if (e.code === "Escape") setPaused(false);
    return;
  }
  if (wallpaper) {
    wallActive();
    if (e.code === "Escape") exitWallpaper();
    else if ((e.code === "KeyA" || e.code === "ArrowLeft") && !e.repeat) wallStepTank(-1);
    else if ((e.code === "KeyD" || e.code === "ArrowRight") && !e.repeat) wallStepTank(1);
    return;
  }
  if (store.isOpen || noclip.enabled) return; // WASD etc. fly the free camera instead
  if (rig.inPov || (e.target as HTMLElement)?.tagName === "INPUT") return;
  if (visit) {
    // a visit has no tools, shop or tank sheets: Esc closes a sheet, or goes home
    if (e.code === "Escape") {
      if (panels.isOpen()) panels.close();
      else leaveVisit();
    }
    return;
  }
  const map: Record<string, Tool> = { Digit1: "feed", Digit2: "clean", Digit3: "move" };
  if (map[e.code]) setTool(tool === map[e.code] ? "look" : map[e.code]);
  else if (e.code === "Escape" && tool !== "look") setTool("look");
  if (e.code === "KeyS") openStore();
  if (e.code === "Tab") { e.preventDefault(); panels.openTank(); }
  if (e.code === "Escape") panels.close();
});

// ------------------------------------------------------------------ wallpaper mode
// Hold the tank (Look tool, away from any fish) and the game becomes a live wallpaper: a ripple rolls across the
// screen, the HUD hides, the camera settles on the front view and the page goes full screen. Orbiting and zooming are
// off, but the scrub brush still works. Hold the tank again (or press Esc, or leave full screen) to go back.
// iPhone Safari has no full-screen API for pages, so there it only hides the HUD (the installed app is already full screen).
const WALL_HOLD_MS = 650;
const WALL_EXIT_MS = 800;
// ---- battery saver: in wallpaper mode, while nobody is touching it, draw at 30 fps instead of the screen's full rate.
// Fish move about a pixel per frame, so it's hard to see. Anything you do (a touch, a key, a tank switch, the ripple)
// brings full speed straight back, for 2.5 s after the last of it, so fish reacting to a glass tap stay smooth.
const WALL_IDLE_FPS = 30;
const WALL_ACTIVE_MS = 2500;
let wallActiveUntil = 0;
/** something happened in wallpaper mode: full frame rate for a while */
function wallActive() {
  wallActiveUntil = performance.now() + WALL_ACTIVE_MS;
}
function wallIdleCapped(now: number) {
  return wallpaper && press.id === -1 && now > wallActiveUntil && !screenRipple.active && !document.hidden;
}
/** px from the bottom of the screen where a sideways swipe changes tank (the toolbar's strip) */
const WALL_SWIPE_ZONE = 140;
let wallSwitchAt = 0;
/** wallpaper mode: go to the next (1) or previous (-1) tank, wrapping round, with a ripple instead of the bubbles */
function wallStepTank(dir: 1 | -1, x?: number, y?: number) {
  const n = state.tanks.length;
  const now = performance.now();
  if (!wallpaper || n < 2 || now - wallSwitchAt < 700) return;
  wallSwitchAt = now;
  wallActive();
  const i = (state.active + dir + n) % n;
  goToTank(i, "ripple", x === undefined ? { x: dir > 0 ? appSize.w * 0.85 : appSize.w * 0.15, y: appSize.h / 2 } : { x, y: y ?? appSize.h / 2 });
  haptics.buzz("tap");
  // name the tank for a moment, in the hint pill
  clearTimeout(wallHintTimer);
  wallHint.textContent = `${state.tanks[state.active].name} · ${state.active + 1} of ${n}`;
  wallHint.classList.add("show");
  wallHintTimer = window.setTimeout(() => wallHint.classList.remove("show"), 1800);
}
let wallpaper = false;
let wallPrevTool: Tool = "look";
/** waiting for the finger to lift so full screen can be requested */
let wallFsPending = false;
/** full screen was turned on by wallpaper mode, so leaving one leaves the other */
let wallOwnsFs = false;
let wallHintTimer = 0;
const wallHint = $("wallHint");
// ---- wallpaper alerts: the HUD is hidden, so anything that needs the player pulses as a marker at the top centre.
// Each one appears with a chime and a buzz; tapping it leaves wallpaper mode where the problem can be fixed.
type WallAlertId = "escape" | "dead" | "sick" | "hungry" | "water";
interface WallAlertDef { label: string; html: string; color: string; act: () => void }
const WALL_ALERTS: Record<WallAlertId, WallAlertDef> = {
  // a snail climbed out: the Look tool shows its own marker, which puts it back
  escape: { label: "A pet climbed out of the tank", html: "!", color: "#ff5a5f", act: () => setTool("look") },
  // a pet died: tap it in the Look tool to say goodbye
  dead: { label: "A pet passed away", html: icon("heartBroken"), color: "#7d8f96", act: () => setTool("look") },
  // sick: medicine is in Tank → Pets
  sick: { label: "A pet is sick", html: icon("sick"), color: "#2fc27a", act: () => panels.openTank() },
  hungry: { label: "Your pets are hungry", html: icon("feed"), color: "#ff8a3d", act: () => setTool("feed") },
  // dirty, airless or the wrong temperature: the Water gauges are in the Tank panel
  water: { label: "The water needs attention", html: icon("bubbles"), color: "#3fa9ff", act: () => panels.openTank() },
};
const WALL_ORDER: WallAlertId[] = ["escape", "dead", "sick", "hungry", "water"];
const wallAlerts = $("wallAlerts");
const wallAlertEls = new Map<WallAlertId, HTMLButtonElement>();
for (const id of WALL_ORDER) {
  const d = WALL_ALERTS[id];
  const b = document.createElement("button");
  b.className = "wall-alert hidden";
  b.dataset.alert = id;
  b.style.setProperty("--c", d.color);
  b.setAttribute("aria-label", `${d.label}: tap to leave wallpaper mode`);
  b.innerHTML = d.html;
  b.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
    ev.preventDefault();
    if (!wallpaper) return;
    const r = b.getBoundingClientRect();
    exitWallpaper(r.left + r.width / 2, r.top + r.height / 2);
    d.act();
  });
  wallAlerts.appendChild(b);
  wallAlertEls.set(id, b);
}
const wallAlertOn = new Set<WallAlertId>();
let wallAlertTimer = 0;
/** what needs the player right now (only worked out while in wallpaper mode) */
function wallAlertState(): Partial<Record<WallAlertId, boolean | "urgent">> {
  const e = state.env;
  let worstTemp = 1;
  for (const f of fish) if (!f.dead) worstTemp = Math.min(worstTemp, env.tempScore(f.def.tempMin, f.def.tempMax));
  const living = fish.filter((f) => !f.dead);
  return {
    escape: escaped.length ? (escaped.some((x) => x.left < 45) ? "urgent" : true) : false,
    dead: corpses.length > 0,
    sick: living.some((f) => f.sick) ? (living.some((f) => f.sick && f.health < 15) ? "urgent" : true) : false,
    // the same line the "getting hungry" toast uses
    hungry: living.some((f) => f.hunger < 30) ? (living.some((f) => f.hunger < 10) ? "urgent" : true) : false,
    // the same lines that turn the Water gauges red
    water: e.cleanliness < 40 || e.oxygen < 30 || worstTemp < 0.6 ? (e.cleanliness < 20 || e.oxygen < 15 ? "urgent" : true) : false,
  };
}
function updateWallAlerts(dt: number) {
  if (!wallpaper || store.isOpen) {
    if (wallAlertOn.size) {
      for (const b of wallAlertEls.values()) b.classList.add("hidden");
      wallAlertOn.clear();
    }
    return;
  }
  wallAlertTimer -= dt;
  if (wallAlertTimer > 0) return;
  wallAlertTimer = 0.25;
  const now = wallAlertState();
  let fresh = false;
  for (const id of WALL_ORDER) {
    const v = now[id] ?? false;
    const b = wallAlertEls.get(id)!;
    if (v && !wallAlertOn.has(id)) {
      wallAlertOn.add(id);
      fresh = true;
    } else if (!v) wallAlertOn.delete(id);
    b.classList.toggle("hidden", !v);
    b.classList.toggle("urgent", v === "urgent");
  }
  if (fresh) {
    sound.notify();
    haptics.buzz("tap");
  }
}

// ---- keep the screen awake while it's a wallpaper (the Screen Wake Lock API; the browser drops the lock whenever the
// page is hidden, so it's asked for again when the page comes back)
let wakeLock: WakeLockSentinel | null = null;
let wakeAsking = false;
async function holdWake() {
  if (!wallpaper || wakeLock || wakeAsking || document.hidden || !("wakeLock" in navigator)) return;
  wakeAsking = true;
  try {
    const lock = await navigator.wakeLock.request("screen");
    if (!wallpaper) void lock.release().catch(() => {}); // left while the request was in flight
    else {
      wakeLock = lock;
      lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
    }
  } catch { /* not allowed (low battery, no permission): the screen just sleeps as usual */ }
  wakeAsking = false;
}
function dropWake() {
  const lock = wakeLock;
  wakeLock = null;
  if (lock) void lock.release().catch(() => {});
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void holdWake();
});

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: (o?: FullscreenOptions) => void };
const fsElement = () => document.fullscreenElement ?? (document as FsDoc).webkitFullscreenElement ?? null;

function onPhoto(x: number, y: number) {
  ray.setFromCamera(toNdc(x, y), camera);
  return ray.intersectObject(stage.photoHit).length > 0;
}

/** hold the sideboard frame: put your own picture in it, or bring the fish drawing back */
function openPhotoPopup() {
  const set = (url: string | undefined) => {
    state.photo = url;
    stage.setPhoto(url);
    save();
  };
  photoPopup(
    !!state.photo,
    (file) => {
      const failed = () => hud.toast("That picture couldn't be used. Try another one.", "warning");
      loadPhoto(file).then(
        (img) =>
          cropPopup(img, (url) => {
            if (!isPhoto(url)) return failed();
            set(url);
            hud.toast("Your picture is in the frame!", "star");
          }),
        failed,
      );
    },
    () => set(undefined),
  );
}

function onTank(x: number, y: number) {
  ray.setFromCamera(toNdc(x, y), camera);
  if (!ray.ray.intersectPlane(glassPlane, _hit)) return false;
  return Math.abs(_hit.x) <= TANK.w / 2 + 0.2 && _hit.y >= -0.3 && _hit.y <= TANK.h + TANK.head;
}

function playWallRipple(x: number | undefined, y: number | undefined, entering: boolean) {
  if (prefs.reducedMotion) return;
  screenRipple.play(x ?? appSize.w / 2, y ?? appSize.h / 2, appSize.w, appSize.h, entering);
}

function enterWallpaper(x?: number, y?: number) {
  if (wallpaper || rig.inPov || paused || store.isOpen || panels.isOpen() || visit) return;
  wallpaper = true;
  wallPrevTool = tool;
  setTool("clean");
  rig.orbitReset();
  rig.zoomReset();
  document.documentElement.classList.add("wallpaper");
  playWallRipple(x, y, true);
  sound.wallEnter();
  haptics.buzz("tap");
  wallFsPending = true;
  if (x === undefined) requestWallFullscreen(); // from a key press, which already counts as a gesture
  void holdWake();
  wallAlertTimer = 0;
  clearTimeout(wallHintTimer);
  wallHint.textContent = state.tanks.length > 1 ? "Hold to leave · swipe the bottom or A/D for other tanks" : "Hold the tank to leave wallpaper mode";
  wallHint.classList.add("show");
  wallHintTimer = window.setTimeout(() => wallHint.classList.remove("show"), 3200);
}

function exitWallpaper(x?: number, y?: number) {
  if (!wallpaper) return;
  wallpaper = false;
  wallFsPending = false;
  dropWake();
  view.classList.remove("wall-touch");
  clearTimeout(wallHintTimer);
  wallHint.classList.remove("show");
  document.documentElement.classList.remove("wallpaper");
  setTool(wallPrevTool);
  playWallRipple(x, y, false);
  sound.wallExit();
  haptics.buzz("tap");
  if (wallOwnsFs && fsElement()) {
    const d = document as FsDoc;
    try {
      if (d.exitFullscreen) void d.exitFullscreen().catch(() => {});
      else d.webkitExitFullscreen?.();
    } catch { /* already out */ }
  }
  wallOwnsFs = false;
}

function requestWallFullscreen() {
  wallFsPending = false;
  if (!wallpaper || fsElement()) return; // already full screen (or the installed app, which has no browser bar)
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) void el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    else el.webkitRequestFullscreen?.();
  } catch { /* not allowed here: wallpaper mode still hides the HUD */ }
}

function onFullscreenChange() {
  if (fsElement()) {
    if (wallpaper) wallOwnsFs = true;
  } else if (wallpaper && wallOwnsFs) {
    wallOwnsFs = false; // the player left full screen (Esc, a swipe, the back button): leave wallpaper mode too
    exitWallpaper();
  }
}
document.addEventListener("fullscreenchange", onFullscreenChange);
document.addEventListener("webkitfullscreenchange", onFullscreenChange);

// ------------------------------------------------------------------ picture-in-picture (desktop Chrome / Edge)
// P floats the tank in a small window above every other app. The canvas and its overlays move into that window and
// the game keeps running in it (its frames come from that window, so they don't stop when this tab is in the
// background). There it is only watched: a click knocks on the glass, and P, Esc or the window's own close button bring
// it back. This page shows a note in its place until then.
const PIP_W = 520, PIP_H = 360;
const pipNote = $("pipNote");
const typing = (e: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? "");
const tankPip = new TankPip(view, {
  opened(win) {
    sizeFrom(win); // taps and the camera's shape follow the floating window
    document.documentElement.classList.add("pip");
    pipNote.classList.remove("hidden");
    win.addEventListener("resize", onResize);
    // the page's own handlers on the tank (tools, holding, swiping into a fish) never see the window's pointer
    const quiet = (e: Event) => {
      e.stopPropagation();
      if (e.type === "wheel" || e.type === "contextmenu") e.preventDefault();
      if (e.type === "pointerdown" && (e as PointerEvent).button === 0) tapGlass((e as PointerEvent).clientX, (e as PointerEvent).clientY);
    };
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "contextmenu", "dblclick"]) {
      win.document.addEventListener(type, quiet, { capture: true, passive: false });
    }
    win.addEventListener("keydown", (e) => {
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) tankPip.close();
    });
    onResize();
    loopIn(win);
  },
  closed() {
    sizeFrom(null);
    document.documentElement.classList.remove("pip");
    pipNote.classList.add("hidden");
    onResize();
    loopIn(window);
  },
});
pipNote.addEventListener("click", () => tankPip.close());
holdUpdatesWhile(() => tankPip.isOpen); // a new build waits until the tank is back in the page

function openPip() {
  if (!pipSupported() || rig.inPov || paused || store.isOpen || noclip.enabled || upgrading || resetting) return;
  exitWallpaper();
  panels.close();
  setTool("look");
  rig.orbitReset();
  rig.zoomReset();
  void tankPip.open(PIP_W, PIP_H);
}

// ------------------------------------------------------------------ POV mode
function enterPov(f: Pet) {
  if (rig.inPov || paused) return;
  if (!f.rideable) {
    hud.toast(`${f.name} is too tiny to control. Try a bamboo or vampire shrimp, or a mystery snail! 🦐🐌`);
    return;
  }
  panels.close();
  pov.reset();
  pov.enabled = true;
  rig.enter(f);
  hud.show3D(true);
  $("fcName").textContent = f.name;
  $("fcSpecies").textContent = petTitle(f.def.id, f.variant);
  $("fcSci").textContent = f.def.scientific;
}
function exitPov() {
  if (!rig.inPov || rig.mode === "toFront") return;
  pov.enabled = false;
  pov.reset();
  rig.exit();
  hud.show3D(false);
  setTool(tool);
}
pov.onExit = exitPov;

// ------------------------------------------------------------------ persistence
/** set while wiping the save: the pagehide save would otherwise write the old tank back */
let resetting = false;
function save() {
  if (resetting) return;
  // visiting: the scene holds someone else's tank (never saved); your own game waits in visit.home and is saved from there
  if (visit) return void (writeState(visit.home), noteSave(autoSaving));
  state.fish = [...fish, ...corpses].map((f) => f.toSave());
  state.escaped = escaped.map((e) => ({ s: e.f.toSave(), left: +e.left.toFixed(1), x: +e.spot.x.toFixed(2), z: +e.spot.z.toFixed(2), face: +e.face.toFixed(2) }));
  state.env.waste = cleaning.wastePositions();
  state.env.wasteK = cleaning.wasteSizes();
  state.env.algae = cleaning.toSave();
  state.env.shells = shells.toSave();
  state.env.food = food.toSave();
  state.paused = paused && !upgrading;
  writeState(state);
  noteSave(autoSaving);
}
// ------------------------------------------------------------------ several tanks
/** a pet is still alive in one of the tanks on the shelf (so an empty active tank isn't game over) */
function otherTanksAlive() {
  return state.tanks.some((t, i) => i !== state.active && (t.fish.some((f) => !f.dead) || !!t.escaped?.length));
}
/** switch to another tank: the scene is built for one tank size when the page loads, so save, swap and reload */
function goToTank(i: number, via: "bubbles" | "ripple" = "bubbles", at?: { x: number; y: number }) {
  if (i === state.active || !state.tanks[i] || upgrading || resetting || store.isOpen || rig.inPov || visit) return;
  save();
  panels.close();
  sound.click();
  if (via === "ripple") {
    // wallpaper mode: the ripple rolls over the swap, so the screen never goes blank (and full screen stays on)
    swapTank(i);
    playWallRipple(at?.x, at?.y, true);
    return;
  }
  upgrading = true; // nothing else may start while the bubbles cover the screen
  void bubbleWipe(() => swapTank(i)).finally(() => (upgrading = false));
}

/** Make tank i the active one without reloading the page (time away in the new tank is caught up on load). */
function swapTank(i: number) {
  save(); // the old tank as it is now (it kept running under the bubbles), before it's packed away
  switchTank(state, i);
  rebuildActiveTank();
}

/**
 * Take the current tank's pets, food, waste, algae and shells out of the scene, rebuild the room and tank for the
 * active tank's size, and load its world from the save. Used for switching tanks and for upgrading to a bigger one.
 */
function rebuildActiveTank() {
  // (the save must already hold the world to load: save() before any switchTank, since it writes the live pets
  // into whichever tank is active)
  // ---- clear the old tank
  if (items.dragging) items.endDrag();
  select(null);
  for (const f of fish) f.dispose();
  for (const f of corpses) f.dispose();
  for (const e of escaped) {
    e.mark.remove();
    e.f.dispose();
  }
  fish.length = corpses.length = escaped.length = 0;
  food.clear();
  bubbles.clear();
  silt.clear();
  cleaning.clear();
  shells.clear();
  hungerHinted.clear();
  // ---- the new size: TANK, the stage, effects and everything placed from the glass
  setTankSize(state.tank ?? "tiny");
  stage.rebuild();
  stage.setBackground(state.look.background);
  stage.setSubstrate(state.look.substrate);
  stage.setFrame(state.look.frame ?? "framed");
  ripples.resize();
  fx.resize();
  placeTankCorners();
  glassPlane.constant = -TANK.d / 2;
  items.rebuild();
  // ---- the new tank's world, as a page load would build it
  loadWorld();
  refreshPlants();
  updateFoodChips();
  lampK = env.lightK(state.time);
  lastLid = env.lidActive();
  shadeK = 0;
  rig.orbitReset();
  rig.zoomReset();
  onResize();
  renderTankSwitch();
  if (!visit) refreshHud(); // (its gauge warnings are about your own water, never a visited tank's)
  save();
}/** the My Tanks button under the clock (icon only; its label names the tank you're looking at); it opens the My Tanks list */
function renderTankSwitch() {
  const label = `My tanks (now: ${state.tanks[state.active].name})`;
  $("btnTanks").setAttribute("aria-label", label);
}
$("btnTanks").addEventListener("click", () => {
  if (store.isOpen || rig.inPov || upgrading) return;
  sound.unlock();
  sound.click();
  if (panels.isShown("tanksPanel")) panels.close("tanksPanel");
  else panels.openTanks();
});
renderTankSwitch();

// ------------------------------------------------------------------ multiplayer: visits, gifts and trades
// (net/multiplayer.ts talks to the server; ui/players.ts draws the Players sheet and the visit bar)

/** your own game: the live one, or the copy that waits while you visit someone */
const own = (): GameState => visit?.home ?? state;
/** the saved pets of one of your tanks (the one on screen is live: its saved copy is only fresh after save()) */
function ownTankPets(i: number): FishSave[] {
  const g = own();
  if (i !== g.active) return g.tanks[i].fish;
  return visit ? g.fish : fish.map((f) => f.toSave());
}
const ownTankSize = (i: number) => {
  const g = own();
  return TANK_SIZES[i === g.active ? g.tank ?? "tiny" : g.tanks[i].tank];
};
const matches = (p: { id: number; species: string; seed?: number }, ref: PetRef) => p.id === ref.id && p.species === ref.species && (ref.seed === undefined || p.seed === ref.seed);
/** every living pet in your tanks, with the tank it's in */
function ownPets() {
  const out: { pet: FishSave; tank: number }[] = [];
  own().tanks.forEach((_, i) => {
    for (const pet of ownTankPets(i)) if (!pet.dead) out.push({ pet, tank: i });
  });
  return out;
}
function ownRoom(i: number) {
  return ownTankPets(i).filter((p) => !p.dead).length < ownTankSize(i).maxPets;
}

const mpHost: MpHost = {
  busy: () => upgrading || resetting || rig.inPov,
  tanks() {
    save(); // packs the tank on screen (or, on a visit, your waiting game) into the tank list
    return own().tanks.filter((t) => !t.hidden); // hidden tanks never leave the device
  },
  photo: () => own().photo, // shown in your frame to friends who visit

  findPet: (ref) => ownPets().find(({ pet }) => matches(pet, ref))?.pet ?? null,
  takePet(ref) {
    const g = own();
    if (!visit) {
      const f = fish.find((x) => matches({ id: x.id, species: x.def.id, seed: x.seed }, ref));
      if (f) {
        const s = f.toSave();
        f.dispose();
        fish.splice(fish.indexOf(f), 1);
        return s;
      }
    }
    for (let i = 0; i < g.tanks.length; i++) {
      if (i === g.active && !visit) continue; // handled live above
      const list = i === g.active ? g.fish : g.tanks[i].fish;
      const k = list.findIndex((p) => !p.dead && matches(p, ref));
      if (k >= 0) return list.splice(k, 1)[0];
    }
    return null;
  },
  givePet(p) {
    const g = own();
    // the tank on screen if it has room, else the first one that does (else the one on screen anyway)
    let i = g.active;
    if (!ownRoom(i)) {
      const j = g.tanks.findIndex((_, k) => ownRoom(k));
      if (j >= 0) i = j;
    }
    const size = ownTankSize(i);
    const s: FishSave = { ...p, id: g.nextId++, x: +((Math.random() - 0.5) * size.w * 0.5).toFixed(2), y: +(size.h * 0.75).toFixed(2), z: 0 };
    delete s.dead;
    if (i === g.active && !visit) {
      state.fish.push(s);
      spawnFish(s);
      sound.welcome();
    } else (i === g.active ? g.fish : g.tanks[i].fish).push(s);
    return g.tanks[i].name;
  },
  hasRoom: () => own().tanks.some((_, i) => ownRoom(i)),
  money: () => own().cents,
  pay(cents) {
    const g = own();
    g.cents = Math.max(0, g.cents + cents);
    if (cents > 0) g.stats.earned += cents;
    if (!visit) refreshHud();
  },
  done: () => (own().mpDone ??= []),
  outbox: () => (own().mpOut ??= []),
  save: () => save(),
  toast: (msg, ic) => hud.toast(msg, ic),
};
const mp = new Multiplayer(mpHost);

// ------------------------------------------------------------------ cloud save (net/cloud.ts)
const cloud = new CloudSync({
  player: () => mp.profile,
  save: () => save(),
  load(text) {
    // another device's game (sanitised): restart on it, behind the usual boot bubbles
    resetting = true; // the pagehide save would otherwise write this game back
    putSave(text);
    location.reload();
  },
  quiet: () => !visit && !upgrading && !resetting && !rig.inPov && !store.isOpen,
  ask: askCloud,
  changed: () => panels.refreshSync(),
});
mp.cloud = cloud;

/** another device saved newer progress while this one has progress of its own: the player picks one whole game */
function askCloud(c: Conflict): boolean {
  if (document.getElementById("confirmPopup")) return false; // (asked once that popup is gone)
  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString();
  };
  const what = (s: Conflict["mine"]) => (s ? `$${fmtMoney(s.cents)} · ${s.pets} ${s.pets === 1 ? "pet" : "pets"} · ${s.tanks} ${s.tanks === 1 ? "tank" : "tanks"}` : "");
  const other = c.remote.deviceLabel || "your other device";
  choicePopup(
    "Which game do you want?",
    `You played on ${other} too, and both games have progress the other doesn't. Pick the one to keep: it becomes your game on every device. Gifts, sales and trades from either one still count.`,
    [
      { label: "Use this device", sub: `${what(c.mine)} · played here ${ago(c.mine?.savedAt ?? Date.now())}` },
      c.theirs
        ? { label: "Use the other device", sub: `${what(c.theirs)} · saved on ${other} ${ago(Date.parse(c.remote.updatedAt) || c.theirs.savedAt)}` }
        : { label: "Use the other device", sub: "It needs a newer version of the game: Settings → Check for updates", disabled: true },
    ],
    (k) => void cloud.choose(k === 0 ? "mine" : "theirs").then(() => mp.kick(500)),
    "Decide later",
  );
  return true;
}

/** Show one of another player's tanks. The first time, your own game is saved and set aside until you leave. */
function visitTank(player: VisitedPlayer, i: number) {
  const t = player.tanks[i];
  if (!t || upgrading || resetting || store.isOpen || rig.inPov || paused) return;
  exitWallpaper();
  panels.close();
  if (!visit) setTool("look");
  upgrading = true; // nothing else may start while the bubbles cover the screen
  void bubbleWipe(() => {
    if (!visit) {
      save(); // your tank as it is now (it kept running under the bubbles)
      visit = { player, tank: i, home: JSON.parse(JSON.stringify(state)) as GameState };
    } else Object.assign(visit, { player, tank: i });
    // the scene is built from the flat tank fields, as for your own tanks: they now hold a copy of theirs
    const c = JSON.parse(JSON.stringify(t)) as TankSave;
    Object.assign(state, { tank: c.tank, fish: c.fish, items: c.items, gear: c.gear, gearPos: c.gearPos, gearV: c.gearV, env: c.env, escaped: [], savedAt: Date.now() });
    state.look = { ...c.look, owned: state.look.owned };
    $("app").classList.add("visiting");
    stage.setPhoto(player.photo); // their picture in the frame (or the fish drawing)
    rebuildActiveTank();
    playersUi.showVisit(visit);
  }).finally(() => (upgrading = false));
}

/** Go home: your own game comes back exactly as you left it (time away on a visit counts like a pause). */
function leaveVisit() {
  if (!visit || upgrading) return;
  if (rig.inPov) return exitPov();
  panels.close();
  upgrading = true;
  void bubbleWipe(() => {
    const home = visit!.home;
    const time = state.time; // the room's clock kept going
    visit = null;
    for (const k of Object.keys(state)) delete (state as unknown as Record<string, unknown>)[k];
    Object.assign(state, home, { time, savedAt: Date.now() });
    $("app").classList.remove("visiting");
    playersUi.showVisit(null);
    stage.setPhoto(state.photo); // your own picture back in the frame
    rebuildActiveTank();
    setTool("look");
    mp.kick(500); // offers that arrived during the visit
  }).finally(() => (upgrading = false));
}

const playersUi = new PlayersUi(mp, panels, {
  renderer,
  myPets: () => ownPets().map(({ pet, tank }) => ({ pet, tank: own().tanks[tank].name })),
  visiting: () => (visit ? { player: visit.player, tank: visit.tank } : null),
  visit: visitTank,
  leaveVisit,
  canOpen: () => !store.isOpen && !rig.inPov && !upgrading && !paused && !wallpaper,
  toast: (msg, ic) => hud.toast(msg, ic),
});
mp.onChange = () => playersUi.refreshButton();
mp.start();

let saveTimer = 0;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) save();
});
window.addEventListener("pagehide", save);
initUpdates(save); // new builds switch on at start-up or when the app is backgrounded, never mid-play (also while paused or shopping)

// ------------------------------------------------------------------ HUD refresh
let hudTimer = 0;
const boostRing = $("boostRing") as unknown as SVGCircleElement;
const boostBtn = $("btnBoost");
let lastBoostState = "";

function refreshHud() {
  const e = state.env;
  const inp = envInputs();
  const lvl = (v: number, bad: number, warn: number): GaugeLevel => (v < bad ? "bad" : v < warn ? "warn" : "ok");
  hud.setGauge("clean", e.cleanliness / 100, `${Math.round(e.cleanliness)}%`, lvl(e.cleanliness, 40, 65));
  hud.setGauge("o2", e.oxygen / 100, `${Math.round(e.oxygen)}%`, lvl(e.oxygen, 30, 55));
  let worst = 1;
  for (const f of fish) worst = Math.min(worst, env.tempScore(f.def.tempMin, f.def.tempMax));
  const arrow = env.heaterActive() ? "↑" : env.chillerActive() ? "↓" : "";
  hud.setGauge("temp", (e.temp - 14) / 20, `${e.temp.toFixed(1)}°${arrow}`, worst < 0.6 ? "bad" : worst < 1 ? "warn" : "ok");
  const cap = env.capacity(inp.plantCount);
  const ratio = inp.bioload / cap;
  hud.setGauge("pop", ratio, `${inp.bioload.toFixed(1)}/${cap.toFixed(0)}`, ratio > 1.25 ? "bad" : ratio > 1 ? "warn" : "ok");
  let hunger = 0, happy = 0;
  for (const f of fish) { hunger += f.hunger; happy += f.happiness; }
  const n = Math.max(1, fish.length);
  hud.setGauge("food", hunger / n / 100, `${Math.round(hunger / n)}%`, lvl(hunger / n, 25, 45));
  hud.setGauge("mood", happy / n / 100, `${Math.round(happy / n)}%`, lvl(happy / n, 35, 55));
  hud.setMoney(state.cents, checkinProgress());
  if (rig.fish) {
    ($("fcHunger") as HTMLElement).style.width = rig.fish.hunger + "%";
    ($("fcHappy") as HTMLElement).style.width = rig.fish.happiness + "%";
  }
}

let lastDashNope = -99;
function refreshBoost() {
  const cd = rig.boostCooldown / BOOST.cooldown;
  boostRing.style.strokeDashoffset = String(100.5 * cd);
  // snails can't dash: no button while playing as one
  boostBtn.classList.toggle("hidden", rig.fish?.canBoost === false);
  const tired = !!rig.fish && rig.fish.hunger < BOOST.minHunger;
  if (rig.boostDenied) {
    rig.boostDenied = false;
    if (state.time - lastDashNope > 3) {
      lastDashNope = state.time;
      sound.nope();
    }
    hud.toast(`${rig.fish?.name ?? "Your fish"} is too hungry to dash! Feed them first.`, "fish");
  }
  boostBtn.toggleAttribute("disabled", tired);
  boostBtn.classList.toggle("tired", tired);
  const st = rig.boostTime > 0 ? "active" : cd > 0 ? "cooling" : "ready";
  if (st !== lastBoostState) {
    if (st === "active") sound.whoosh();
    boostBtn.classList.toggle("active", st === "active");
    boostBtn.classList.toggle("cooling", st === "cooling");
    lastBoostState = st;
  }
}

// ------------------------------------------------------------------ water look
const _water = new Color();
const _dirtyWater = new Color();
const _roomTint = new Color();
/** how brown the murk is (0 green, 1 brown), drifting toward what is fouling the tank: overfeeding browns it, too much light greens it */
let murkBrown = 0.5;
const _timeTone = new Color();
const WHITE = new Color(1, 1, 1);
/** the room's light in the 3D views: through the window at sunset / sunrise, and from its own lamp after dark */
const TONE_DUSK = new Color(1, 0.66, 0.46);
const TONE_LAMP = new Color(1, 0.8, 0.56);
function updateWater() {
  const e = state.env;
  const dirt = Math.pow(1 - e.cleanliness / 100, 1.3);
  murkBrown += (brownShare() - murkBrown) * Math.min(1, world.dt * 0.05);
  _dirtyWater.copy(WATER_DIRTY).lerp(WATER_BROWN, murkBrown);
  _water.copy(WATER_CLEAN).lerp(_dirtyWater, dirt);
  stage.murk.material.color.copy(MURK_GREEN).lerp(MURK_BROWN, murkBrown);
  stage.fog.color.copy(_water);
  const b = rig.blend;
  const frontDist = Math.max(stage.front.pos.z - TANK.d / 2, camera.position.distanceTo(stage.front.target) - TANK.d / 2); // zooming out moves the camera back: the fog must start behind the tank
  const nearF = frontDist + 0.5, farF = frontDist + MathUtils.lerp(70, 7, dirt);
  const nearP = 0.3, farP = MathUtils.lerp(26, 5, dirt);
  stage.fog.near = MathUtils.lerp(nearF, nearP, b);
  stage.fog.far = MathUtils.lerp(farF, farP, b);
  // the room stays out of the water fog: from inside the tank it is seen through the water and glass as one even
  // tint, a little dimmer and bluer (murkier the dirtier the water)
  _roomTint.setRGB(1, 1, 1).lerp(_water, b * (0.3 + 0.45 * dirt)).multiplyScalar(1 - b * (0.2 + 0.25 * dirt));
  // ...and the time of day. The front view reads it from the sky in the window behind the tank; the 3D views mostly
  // look away from it, so the room itself takes the tone: a golden glow through the window as the sun goes down or
  // comes up, and a warm lamp-lit cast in the evening
  const nAmt = nightAmount(state.time), twilight = 4 * nAmt * (1 - nAmt);
  _timeTone.setRGB(1, 1, 1).lerp(TONE_DUSK, twilight).lerp(TONE_LAMP, nAmt * Math.max(0, roomLights) * 0.85);
  _roomTint.multiply(_timeTone.lerp(WHITE, 1 - b));
  // from inside a lit tank the night overlay only darkens the tank, so the room takes its own night here
  const [sr, sg, sb] = nightTint.roomShade;
  _roomTint.r *= sr; _roomTint.g *= sg; _roomTint.b *= sb;
  stage.setRoomTint(_roomTint);
  causticStrength.value = 0.2 * (1 - dirt * 0.8);
  // the camera in the water (the fish's view, once the swoop has passed through the front glass): from there the
  // glass is hazed from inside; from anywhere outside, by the algae films and the side panes' water sheets
  const cp = camera.position;
  const inWater = !noclip.enabled && Math.abs(cp.x) < TANK.w / 2 && Math.abs(cp.z) < TANK.d / 2 && cp.y > 0 && cp.y < TANK.h;
  stage.haze.visible = inWater;
  stage.hazeMin.value = 0.03 + dirt * 0.5;
  stage.murk.material.opacity = dirt * 0.45;
  stage.murk.visible = !inWater && dirt > 0.02;
  stage.glassMat.opacity = 0.06 + dirt * 0.12;
  stage.sideWaterMat.opacity = 0.5 + dirt * 0.35;
  renderer.setClearColor(b > 0.5 ? _water : 0x1d3b42);
  const inPov = b > 0.02;
  // the 3D room only shows once the camera is inside it: on a portrait phone the 2D camera starts beyond its far
  // wall, and seeing the room from outside flashed the screen pale for a few frames at the start / end of the swoop
  const inRoom = camera.position.z < stage.roomFrontZ - 0.3;
  // noclip flies outside the tank too: show the whole room, and see through the tank's side panels
  for (const o of stage.povOnly) o.visible = ((inPov || rig.orbited) && inRoom) || noclip.enabled;
  // the ceiling, though, is needed while the camera flies in from out there: without it the view looks past the tops
  // of the walls into empty space
  for (const o of stage.overhead) o.visible = inPov || rig.orbited || noclip.enabled;
  // furniture between the camera and the tank steps out of the way (the desk chair in the front view, the bed or
  // wardrobe as the view swings round)
  stage.roomCutaway(camera.position, noclip.enabled, inPov || rig.orbited);
  for (const o of stage.sidePanels) o.visible = !inWater && !noclip.enabled;
  if (noclip.enabled) renderer.setClearColor(0xf3dcab);
}

// ------------------------------------------------------------------ resize & adaptive resolution
function onResize() {
  pausedDirty = true;
  fitApp();
  stage.resize();
  store.resize();
}
window.addEventListener("resize", onResize);
watchViewport(onResize);
onResize();

let pr = stage.maxPixelRatio;
let prCeil = stage.maxPixelRatio; // highest ratio we are still willing to try
let frameAcc = 0, frameN = 0, prCooldown = 4, goodWindows = 0, lastRaise = -99, slowWindows = 0;
// Low / High graphics: each quality has its own resolution ceiling; the adaptive loop works below it
graphics.onChange(() => {
  pausedDirty = true;
  pr = prCeil = graphics.maxPixelRatio();
  stage.setPixelRatio(pr);
  prCooldown = 4;
  goodWindows = 0;
});
function adaptResolution(rawDt: number) {
  frameAcc += rawDt;
  frameN++;
  prCooldown -= rawDt;
  if (frameN >= 90) {
    const avg = frameAcc / frameN;
    // already at the lowest resolution and still under ~40 fps for ~3 windows in a row: High is too heavy here (Auto only)
    slowWindows = pr <= 1 && prCooldown <= 0 && avg > 1 / 40 ? slowWindows + 1 : 0;
    if (slowWindows >= 3 && graphics.reportSlow()) {
      slowWindows = 0;
      hud.toast("Switched graphics to Low to keep things smooth", "sparkle");
    } else if (prCooldown <= 0 && avg > 1 / 50 && pr > 1) {
      // dropped soon after a raise: that level is too heavy, stop trying it
      if (state.time - lastRaise < 30) prCeil = Math.max(1, pr - 0.25);
      pr = Math.max(1, pr - 0.25);
      stage.setPixelRatio(pr);
      prCooldown = 3;
      goodWindows = 0;
    } else if (avg < 1 / 57 && pr < prCeil) {
      // steady 57+ fps for ~7s: win the sharpness back
      if (++goodWindows >= 5 && prCooldown <= 0) {
        pr = Math.min(prCeil, pr + 0.25);
        stage.setPixelRatio(pr);
        prCooldown = 4;
        goodWindows = 0;
        lastRaise = state.time;
      }
    } else goodWindows = 0;
    frameAcc = 0;
    frameN = 0;
  }
}

// ------------------------------------------------------------------ main loop
let last = performance.now();
let bubblerAcc = 0, filterAcc = 0, simAcc = 0, surfTick = false;
let feederCool = 20, feederSensorCool = 20, feederWarned = false, lastLid = true, storeWasOpen = false;
/** while the Pet Store is open the home tank is off screen: silence its sounds and buzzes and skip its "+$" pop-ups */
function setTankOffstage(on: boolean) {
  sound.hushed = on;
  haptics.hushed = on;
  hud.offstage = on;
}

/** the cheapest pet in the store (prices are fixed), for the game-over check every frame */
const CHEAPEST_PET = Math.min(...Object.values(SPECIES).map((d) => d.price));
/** glofish to glow at night: the list and its entries are reused each frame rather than made anew */
const glowList: { pos: Vector3; radius: number; color: number }[] = [];
function glowers() {
  let n = 0;
  for (const f of fish) {
    if (f.def.id !== "glofish" || f.dead) continue;
    const g = (glowList[n] ??= { pos: f.pos, radius: 0, color: 0 });
    g.pos = f.pos;
    g.radius = f.model.total * 0.5;
    g.color = GLOFISH_COLORS.find((c) => c.id === f.variant)?.color ?? 0xff2a3a;
    n++;
  }
  glowList.length = n;
  return glowList;
}
let pausedDirty = true;
let pausedDrawT = 0;
/** the window whose frames drive the game: this one, or the picture-in-picture window while the tank is in it */
let loopWin: Window = window;
let loopId = 0;
function nextFrame() {
  loopId = loopWin.requestAnimationFrame(frame);
}
function loopIn(win: Window) {
  try {
    loopWin.cancelAnimationFrame(loopId);
  } catch { /* that window is already closing */ }
  loopWin = win;
  nextFrame();
}
/** the tank can be seen: this tab is showing, or the tank floats in its own window */
const tankShown = () => (tankPip.win ? !tankPip.win.document.hidden : !document.hidden);
function frame() {
  // (this page's clock: another window's frame times count from when that window opened)
  const now = performance.now();
  nextFrame();
  // wallpaper battery saver: idle on battery, run every other 60 Hz frame (skipped time is added to the next dt)
  const capped = wallIdleCapped(now);
  if (capped && now - last < 1000 / WALL_IDLE_FPS - 4) return;
  const rawDt = (now - last) / 1000;
  last = now;
  const frameDt = Math.min(0.05, rawDt);
  let dt = frameDt;
  // (not while capped: 30 fps on purpose must not look like a slow device and cost resolution or quality)
  if (tankShown() && !capped) adaptResolution(Math.min(rawDt, 0.1));

  if (paused) {
    applyUpdate(); // nobody is playing: a downloaded new version can switch on now
    simAcc = 0;
    sound.setAmbience(false, false);
    // nothing moves while paused, so the frame is only drawn again when something changed (a resize, a graphics
    // setting), plus every 0.5 s as a safety net, instead of up to 120 times a second
    pausedDrawT -= frameDt;
    if (pausedDirty || pausedDrawT <= 0) {
      pausedDirty = false;
      pausedDrawT = 0.5;
      renderer.render(scene, camera);
    }
    return;
  }
  pausedDirty = true; // the first paused frame is drawn straight away
  // while the store is open the home tank is off screen: simulate it at ~5 Hz (one heavy tick would otherwise hitch every few frames on 120/144 Hz screens), only animate/draw the store
  if (store.isOpen) {
    applyUpdate(); // shopping, not playing: a downloaded new version can switch on now
    sound.setAmbience(false, false); // the home tank is off screen
    if (!storeWasOpen) {
      hud.clearFloaters(); // a "+$" from just before going in shouldn't float over the store
      halos.hide();
    }
    storeWasOpen = true;
    simAcc += frameDt;
    timeUniform.value = state.time + simAcc; // keep plant sway etc. smooth between sim ticks
    if (simAcc < 0.2) {
      store.update(frameDt);
      renderer.render(store.scene, store.camera);
      return;
    }
    dt = Math.min(0.25, simAcc);
    simAcc = 0;
  } else {
    simAcc = 0;
    storeWasOpen = false;
  }
  // the home tank keeps living while you shop, but you can't hear, feel or see it from there
  setTankOffstage(store.isOpen);

  dt *= debugSpeed; // debug panel: fast-forward the whole simulation
  state.time += dt;
  timeUniform.value = state.time;
  world.dt = dt;
  world.time = state.time;
  world.temp = state.env.temp;
  world.oxygen = state.env.oxygen;

  // a visited tank is only shown: its water, pets and timers stand still and nothing is saved or paid
  const live = !visit;
  if (live) env.update(dt, state.time, envInputs());
  // the lid: shown only when it's bought and switched on. With it on you can swing round the sides but not look down through it.
  const lidOn = env.lidActive();
  stage.setLid(lidOn);
  if (lidOn !== lastLid) {
    lastLid = lidOn;
    if (lidOn) rig.orbitReset(); // a view from above the hood would look down through it
  }
  // moonlight mode (Lv 3): whenever auto mode switches the light off it glows a dim blue instead,
  // on the same timer, so daylight and moonlight crossfade
  const dayK = env.lightK(state.time), moonMix = env.moonK(state.time);
  lampK += (dayK + moonMix * env.moonPower - lampK) * Math.min(1, dt * 3);
  const lampPower = MathUtils.lerp(env.lightPower, 0.35, moonMix);
  const lampColor = lampCol.setHex(env.lightColor).lerp(lampMoon.setHex(LIGHT_MOON), moonMix).getHex();
  // the glow lights the water only (additive, hottest under the bar): strength follows brightness
  // a thick mat of duckweed shades the water: the lamp's beam, glow and light shafts all weaken under it
  shadeK += (matShade(items.surfaceCover()) - shadeK) * Math.min(1, dt * 1.5);
  const lampShown = lampPower * (1 - shadeK);
  stage.setShadows(lampK * lampShown > 0.02);
  stage.setBeamSpot(env.lightSpotX, env.lightSpotZ, env.lightWidth);
  items.setLightBarZ(BEAM.pos.z - 0.2);
  stage.setLightRig(lampColor, lampK * lampShown);
  fishFx.light.value = Math.min(1, lampK * lampShown);
  fishFx.time.value = state.time;
  // the lid strip and the light bar's face glow in the light's colour (warm white when it is the plain white light)
  LID_ON.setHex(lampColor === LIGHT_WHITE ? 0xfff0c0 : lampColor);
  (stage.lidStrip.material as MeshBasicMaterial).color.setHex(0x2a3840).lerp(LID_ON, lampK);
  items.setLightGlow(lampColor, lampK, lampShown);
  // the room's own lamp and screens follow the clock (off 11 PM to 6:30 AM), switching over quickly
  const hour = gameHour(state.time), lightsTo = roomLightsOn(hour) ? 1 : 0;
  roomLights = roomLights < 0 ? lightsTo : roomLights + (lightsTo - roomLights) * Math.min(1, dt * 5);
  stage.setRoomTime(hour, nightAmount(state.time), roomLights, state.time);
  // keep the room dark at night (only the water glows), but while its lamp is on in the evening it is half as dark and lamp-warm
  // (the Tank Light alone keeps a little of the room in view; the lamp lights it properly)
  const tankDim = 1 - Math.min(0.2, lampK * 0.2 * lampPower);
  const nightDim = MathUtils.lerp(tankDim, LAMP_DIM, roomLights);
  // a tank light is steady: while it shines, the tank keeps its daytime look and only the room goes dark
  const tankLit = Math.min(1, lampK);
  const dn = nightTint.update(state.time, nightDim, tankLit, tankLit > 0.004 ? tankOutline() : null, roomLights);
  const ck = clockInfo(state.time);
  // fluorescent fish glow in the dark: halos above the night tint (the Tank Light, when it shines, already lights them)
  halos.update(
    glowers(),
    camera,
    nightAmount(state.time) * (1 - tankLit),
  );
  if (ck.text !== lastClock) {
    lastClock = ck.text;
    $("btnShop").classList.toggle("closed", !isShopOpen(state.time));
    $("clockText").textContent = ck.text;
    $("clockIcon").innerHTML = ck.night ? MOON : SUN;
  }
  if (dn === "dusk" && live) hud.toast("Night falls over the tank. Sweet dreams, fish!", "star");
  else if (dn === "dawn" && live) hud.toast("Good morning! The sun is up.", "star");
  food.update(dt, state.time);
  cleaning.update(dt, state.env.cleanliness, brownShare());
  shells.update(dt);
  const decay = state.env.decay;
  if (decay?.length) {
    for (let i = decay.length - 1; i >= 0; i--) if ((decay[i] -= dt) <= 0) decay.splice(i, 1);
  }
  pov.poll();
  if (!rig.inPov || rig.mode === "toFront") pov.input.boost = false;
  updateFish(dt);
  separateFish();
  if (live) breedTimer -= dt;
  if (live) huntTimer -= dt;
  if (breedTimer <= 0) {
    breedTimer = 25;
    tryBreed();
  }
  if (huntTimer <= 0) {
    huntTimer = 40;
    tryHunt();
    tryPredation();
  }

  // bubbler + filter outflow bubbles
  const bp = items.bubblerPos();
  if (bp && env.bubblerActive()) {
    bubblerAcc += dt * 22;
    while (bubblerAcc > 1) {
      bubblerAcc--;
      bubbles.emit(bp.x, bp.y + 0.18, bp.z, 0.055, 0.3, 1);
    }
  }
  const fp = items.filterPos();
  if (fp) filterAcc += dt * (2 + env.filterLevel * 2);
  while (fp && filterAcc > 1) {
    filterAcc--;
    bubbles.emit(fp.x - 0.1, TANK.h - 0.9 * (0.9 + env.filterLevel * 0.2), fp.z + 0.3, 0.03, 0.2, 0.8);
  }
  if (live) updateEscaped(dt);
  // auto feeder: every N in-game hours (set in Tank → Equipment) it drops food from your stock. It waits for morning
  // rather than feeding a sleeping tank. Lv 1 picks the food, Lv 2 the number of pinches, and the Lv 3 sensor also
  // dispenses at once when a fish begs (then rests a while so the food can be eaten).
  feederCool -= dt;
  feederSensorCool -= dt;
  const fdp = items.feederPos();
  if (live && fdp && env.feederActive()) {
    const alive = fish.some((f) => f.def.kind === "fish" && !f.dead);
    const timed = feederCool <= 0 && !world.night && alive;
    const sensed = feederSensorCool <= 0 && env.feederSensorActive() && fish.some((f) => f.begging && !f.dead);
    if (timed || sensed) {
      const type = env.feederFood;
      const n = Math.min(env.feederPinches(fish.filter((f) => f.def.kind === "fish" && !f.dead).length), state.food[type]);
      if (n > 0) {
        state.food[type] -= n;
        updateFoodChips();
        for (let i = 0; i < n; i++) {
          const fx = fdp.x + (Math.random() - 0.5) * 0.3 * (1 + i * 0.5), fz = fdp.z + 0.2 + Math.random() * 0.15 * i;
          food.drop(type, fx, fz);
          ripples.emit(fx, fz, 0.5, 0.45);
          for (const f of fish) f.notice(fx, fz);
        }
        sound.plop();
        feederCool = env.feederHours * GAME_HOUR;
        feederSensorCool = 45;
      } else {
        feederCool = 30;
        feederSensorCool = 30;
        if (!feederWarned) { feederWarned = true; hud.toast(`The auto feeder is out of ${type === "flake" ? "flakes" : "treats"}! Buy more in Supplies → Food & Care`, "shop"); }
      }
    }
  }
  if (state.food[env.feederFood] > 0) feederWarned = false;
  bubbles.update(dt, state.time);
  ripples.update(dt, state.time);
  if (live) growDuckweed(dt);
  sound.setAmbience(!store.isOpen && !!fp, !store.isOpen && !!bp && env.bubblerActive());
  silt.update(dt);
  items.updateFloaters(state.time); // duckweed rides the same waves
  if (graphics.high || ((surfTick = !surfTick))) stage.updateSurface(state.time); // Low: ripple at half rate

  // parents' check-in: random visits between 8 AM and 8 PM in-game
  if (live && state.time >= state.checkinAt!) {
    state.checkinFrom = state.time;
    state.checkinAt = nextCheckinTime(state.time);
    if (fish.length) checkin(); // parents don't pay allowance for an empty tank
  }

  // game over: nothing alive, the dead cleared out, and too little money for even the cheapest fish
  if (live && !fish.length && !corpses.length && !escaped.length && state.cents < CHEAPEST_PET && !otherTanksAlive()) {
    exitWallpaper();
    $("gameOver").classList.remove("hidden");
  }

  rig.update(dt);
  noclip.update(dt);
  updateWater();
  fx.update(dt, state.time, fish, { lamp: Math.min(1.3, lampK * lampShown), color: lampColor, night: nightAmount(state.time) * (1 - tankLit), dirt: Math.pow(1 - state.env.cleanliness / 100, 1.3) });

  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.25;
    if (live) refreshHud();
  }
  if (rig.inPov) refreshBoost();

  saveTimer += dt;
  if (saveTimer > 8) {
    saveTimer = 0;
    autoSaving = true;
    save();
    autoSaving = false;
  }

  setTankOffstage(false); // the store's own sounds (and anything the player does) play as normal
  if (store.isOpen) {
    store.update(frameDt);
    renderer.render(store.scene, store.camera);
  } else {
    placeEscapeMarks();
    if (live) updateWallAlerts(frameDt);
    screenRipple.render(scene, camera, frameDt);
  }
  if (store.isOpen) for (const e of escaped) e.mark.style.display = "none";
}

// debug hook for automated checks: dev server and SPLASH_DEV=1 builds only, compiled out of production
if (process.env.NODE_ENV !== "production") (window as unknown as { __game: unknown }).__game = { spawnFish, state, fish, rig, enterPov, exitPov, noclip, setTool, food, cleaning, shells, items, sound, ripples, escaped, letEscape, floorHeight, camera, enterWallpaper, exitWallpaper, goToTank, wallStepTank, newTank, TANK, scene, panels, store, corpses, mp, cloud, save, playersUi, visitTank, leaveVisit, get visit() { return visit; }, get tool() { return tool; }, get capped() { return wallIdleCapped(performance.now()); } };

requestAnimationFrame(() => {
  last = performance.now();
  frame();
  (window as unknown as { __booted: boolean }).__booted = true;
  document.documentElement.classList.add("booted");
  try { sessionStorage.removeItem("splashscreen.reloaded"); } catch { /* private mode */ }
  // lift the loading screen once a couple of frames have really been drawn (shaders compiled, tank visible):
  // the page has been under a screen of bubbles since it first loaded: pop them to show the tank
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      void bubbleOpen();
      const from = cloud.takeLoaded();
      if (from) setTimeout(() => hud.toast(`Picked up your game from ${from}`, "cloudSync"), 700);
      // first start: ask for a player name (it can wait: "Later" plays on without one)
      if (mp.needsName) setTimeout(() => !document.getElementById("confirmPopup") && playersUi.askName(true), 900);
    }),
  );
});
