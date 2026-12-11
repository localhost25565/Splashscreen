// Multiplayer: a player name, a copy of your tanks on the server for others to visit, and gifts / trades of pets.
//
// The game stays local-first: the save in localStorage is the truth for your own pets. The server only keeps
//  - a snapshot of your tanks and the picture in your frame, uploaded every few minutes (friends can look at it,
//    never change it), and
//  - offers: a gift (your pet → them), a sale (your pet → them, their money → you) or a trade (your pet ↔ one of
//    theirs), which both games poll every minute. Money stays in each save: the buyer's game pays, the seller's is paid.
//
// Moving pets is done in steps that each game applies to its own save exactly once, keyed by offer id and stored in
// the save (`GameState.mpDone`), so a step the server reports again (a lost reply, a reload) is never applied twice:
//   sent:<id>  sender: the offered pet leaves your tank (it waits on the server)
//   done:<id>  sender, once answered: a trade's pet or a sale's money arrives, or a declined / withdrawn / expired
//              offer's pet comes back
//   got:<id>   recipient, once accepted: the pet arrives (for a trade, the pet they asked for leaves; for a sale,
//              the price is paid)
// After applying a step the game "settles" the offer so the server stops reporting it.
import { api, ApiError, API_BASE } from "./api";
import { cleanFish, visitTank, MP_DONE_MAX, type FishSave, type TankSave } from "../save";
import { petTitle, SPECIES, type SpeciesId } from "../config";
import type { IconName } from "../ui/icons";
import { isPhoto } from "../ui/photo";
import type { CloudSync } from "./cloud";

const money = (cents: number) => (cents / 100).toFixed(2);

const PROFILE_KEY = "splashscreen.player";
/** how often the game checks for offers (also the "online" heartbeat) */
const POLL_MS = 60_000;
/** how often a changed copy of your tanks is uploaded */
const UPLOAD_MS = 3 * 60_000;
/** a pet at the post office whose offer the server no longer knows, this long after it was sent, comes home */
const LOST_MS = 2 * 60_000;

export interface Profile {
  id: string;
  name: string;
  token: string;
}
/** enough of a pet to find it again and to show it (name, species, look) */
export interface PetRef {
  id: number;
  species: string;
  name: string;
  variant?: string;
  seed?: number;
  grow?: number;
}
export interface PlayerInfo {
  id: string;
  name: string;
  tanks: number;
  pets: number;
  lastSeen: string;
  online: boolean;
}
export interface VisitedPlayer {
  id: string;
  name: string;
  tanks: TankSave[];
  /** the picture in their frame (none = the fish drawing) */
  photo?: string;
  online: boolean;
  lastSeen: string;
}
export type OfferStatus = "pending" | "accepted" | "declined" | "cancelled" | "expired";
export interface Offer {
  id: string;
  kind: "gift" | "trade" | "sale";
  status: OfferStatus;
  /** which side of it you are on */
  mine: "from" | "to";
  from: { id: string; name: string };
  to: { id: string; name: string };
  pet: PetRef & Record<string, unknown>;
  wantId: number | null;
  want: PetRef | null;
  wantPet: unknown;
  /** a sale's price in cents */
  price: number | null;
  /** your game already applied its outcome (only finished offers listed again with `all=1` have this set) */
  settled?: boolean;
  createdAt: string;
}

/** What multiplayer needs from the game (main.ts). Your pets live in the live scene and in the shelf tanks. */
export interface MpHost {
  /** in the middle of something (switching tanks, swimming as a pet): apply offers a little later */
  busy(): boolean;
  /** a fresh copy of all your tanks, to upload */
  tanks(): TankSave[];
  /** the picture in your frame, to upload with them (none = the fish drawing) */
  photo(): string | undefined;
  /** your living pet that matches, in any of your tanks */
  findPet(ref: PetRef): FishSave | null;
  /** take that pet out of your tanks (it's leaving); returns it, or null if it isn't there */
  takePet(ref: PetRef): FishSave | null;
  /** a pet arrives: it goes into a tank with room (the one on screen first); returns that tank's name */
  givePet(p: FishSave): string;
  /** one of your tanks has room for another pet */
  hasRoom(): boolean;
  /** your money, in cents */
  money(): number;
  /** add (or, negative, take away) money: a sale's price */
  pay(cents: number): void;
  /** the save's list of applied steps (mutable) */
  done(): string[];
  /** the save's copies of your pets waiting at the post office (mutable) */
  outbox(): { id: string; pet: FishSave; at: number }[];
  save(): void;
  toast(msg: string, ic?: IconName): void;
}

export const petLabel = (p: { species: string; variant?: string }) =>
  Object.prototype.hasOwnProperty.call(SPECIES, p.species) ? petTitle(p.species as SpeciesId, p.variant ?? "") : "pet";

/** 3–16 letters, digits, spaces, dots, dashes or underscores (the server checks the same) */
export function nameProblem(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 16) return "Names are 3 to 16 characters";
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return "Use letters, numbers, spaces, dots, dashes or underscores";
  return null;
}

function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

interface Stored {
  profile?: Profile;
  /** a name picked while the server couldn't be reached: registered as soon as it can be */
  pending?: string;
  /** the player chose to play without a name for now */
  skipped?: boolean;
}

export class Multiplayer {
  profile: Profile | null = null;
  pendingName: string | null = null;
  skipped = false;
  /** the server answers (and the device is online) */
  online = false;
  /** a name that couldn't be registered later on (taken meanwhile): the Players sheet asks for another */
  nameIssue: string | null = null;
  offers: Offer[] = [];
  /** players who added you as a friend that you haven't added back (from the last check-in) */
  addedYou = 0;
  /** the cloud save (net/cloud.ts), checked at every check-in; set by main.ts */
  cloud: CloudSync | null = null;
  /** something the HUD or the Players sheet shows has changed */
  onChange = () => {};
  private timer = 0;
  private running = false;
  /** when your tanks and offers last reached the server (0 = not yet this session) */
  lastSync = 0;
  private lastUpload = 0;
  private lastUploaded = "";

  /** Take over an online identity brought from another device (a transfer code), replacing this device's own.
   *  Written straight to storage: the page reloads right after. False if it isn't a usable profile. */
  static adopt(p: unknown): boolean {
    const o = p as Partial<Profile> | null;
    if (!o || typeof o.id !== "string" || typeof o.token !== "string" || typeof o.name !== "string") return false;
    if (!/^[0-9a-f-]{36}$/i.test(o.id) || !/^[0-9a-f]{20,200}$/i.test(o.token) || o.name.length > 40) return false;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ profile: { id: o.id, name: o.name, token: o.token } } satisfies Stored));
      return true;
    } catch {
      return false;
    }
  }

  constructor(private host: MpHost) {
    try {
      const s = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}") as Stored;
      if (s.profile && typeof s.profile.id === "string" && typeof s.profile.token === "string" && typeof s.profile.name === "string") this.profile = s.profile;
      if (typeof s.pending === "string") this.pendingName = s.pending;
      this.skipped = s.skipped === true;
    } catch {
      /* nothing stored */
    }
  }

  private store() {
    const s: Stored = {};
    if (this.profile) s.profile = this.profile;
    if (this.pendingName) s.pending = this.pendingName;
    if (this.skipped) s.skipped = true;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(s));
    } catch {
      /* private mode */
    }
  }

  /** the name prompt should show at start: no name yet, and the player hasn't put it off */
  get needsName() {
    return !!API_BASE && !this.profile && !this.pendingName && !this.skipped; // (no server set up: no multiplayer)
  }
  get name() {
    return this.profile?.name ?? this.pendingName ?? null;
  }
  /** gifts and trades waiting for your answer */
  get incoming() {
    return this.offers.filter((o) => o.mine === "to" && o.status === "pending");
  }

  start() {
    window.addEventListener("online", () => this.kick());
    window.addEventListener("offline", () => this.setOnline(false));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.kick();
      else if (this.profile && this.online) {
        // last copies before the app goes away
        void this.upload().catch(() => {});
        void this.cloud?.upload(true);
      }
    });
    window.addEventListener("pagehide", () => void (this.profile && this.cloud?.upload(true)));
    this.kick();
  }

  /** check in now (or after `delay` ms) */
  kick(delay = 0) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.tick(), delay);
  }

  private setOnline(on: boolean) {
    if (on === this.online) return;
    this.online = on;
    this.onChange();
  }

  private async tick() {
    if (this.running) return void this.kick(5000); // a sync is running: check in again after it
    this.running = true;
    try {
      if (!navigator.onLine) return this.setOnline(false);
      // a free server sleeps when nobody uses it: the first call can take most of a minute while it wakes up
      // (without a name there is no other regular call to notice the server going away)
      if (!this.online || !this.profile) await api("GET", "/health", { timeout: this.online ? 15_000 : 60_000 });
      this.setOnline(true);
      if (!this.profile && this.pendingName) await this.registerPending();
      if (this.profile) {
        // the cloud save first: if another device's newer game is loaded here, the page restarts on it
        await this.cloud?.check();
        if (this.cloud?.reloading) return;
        await this.refreshOffers();
        if (Date.now() - this.lastUpload > UPLOAD_MS) await this.upload();
        this.lastSync = Date.now();
      }
    } catch (e) {
      this.failed(e);
    } finally {
      this.running = false;
      if (!document.hidden) this.kick(this.online ? POLL_MS : POLL_MS / 2);
    }
  }

  /** a call failed: offline, or the server no longer knows this player (its database was reset) */
  private failed(e: unknown) {
    if (!(e instanceof ApiError)) return console.warn(e);
    if (e.status === 0) this.setOnline(false);
    else if (e.status === 401 && this.profile) {
      // sign up again under the same name, keeping everything else
      this.pendingName = this.profile.name;
      this.profile = null;
      this.store();
      this.kick(1000);
    }
  }

  private async registerPending() {
    const name = this.pendingName!;
    try {
      await this.register(name, true);
    } catch (e) {
      if (e instanceof ApiError && e.status !== 0 && e.status !== 429) {
        // taken (or not allowed) after all: ask again
        this.pendingName = null;
        this.nameIssue = `"${name}": ${e.message}. Pick another name.`;
        this.store();
        this.onChange();
        return;
      }
      throw e;
    }
  }

  /** sign up with a name (throws ApiError: status 0 = no server, 409 = taken, 400 = not allowed) */
  async register(raw: string, quiet = false) {
    const name = raw.replace(/\s+/g, " ").trim();
    const r = await api<{ id: string; name: string; token: string }>("POST", "/register", { body: { name }, timeout: quiet ? 60_000 : 12_000 });
    this.profile = { id: r.id, name: r.name, token: r.token };
    this.pendingName = null;
    this.nameIssue = null;
    this.skipped = false;
    this.lastUpload = 0;
    this.lastUploaded = "";
    this.store();
    this.setOnline(true);
    this.onChange();
    this.kick(200); // upload the tanks straight away
  }

  /** keep a name to register once the server can be reached */
  queueName(raw: string) {
    this.pendingName = raw.replace(/\s+/g, " ").trim();
    this.skipped = false;
    this.nameIssue = null;
    this.store();
    this.onChange();
  }

  skip() {
    this.skipped = true;
    this.store();
  }

  async rename(raw: string) {
    if (!this.profile) return this.register(raw);
    const r = await api<{ name: string }>("PUT", "/me", { body: { name: raw }, token: this.profile.token });
    this.profile.name = r.name;
    this.store();
    this.onChange();
  }

  /** Settings → Sync now: send your tanks right away and fetch the latest offers (null = done, else why not) */
  async syncNow(): Promise<string | null> {
    if (!API_BASE) return "Online play isn't set up in this copy of the game";
    if (!navigator.onLine) return "You're offline";
    if (!this.profile && !this.pendingName) return "Pick a player name first (tap the Friends button)";
    while (this.running) await new Promise((r) => setTimeout(r, 200)); // let a regular check-in finish first
    this.running = true;
    try {
      await api("GET", "/health", { timeout: 60_000 });
      this.setOnline(true);
      if (!this.profile && this.pendingName) await this.registerPending();
      if (!this.profile) return this.nameIssue ?? "Couldn't sign you in";
      await this.cloud?.check(true);
      if (this.cloud?.reloading) return null;
      await this.refreshOffers();
      this.lastUploaded = ""; // send a fresh copy even if nothing changed
      await this.upload();
      this.lastSync = Date.now();
      this.onChange();
      if (this.cloud?.conflict) return "Another device saved newer progress: choose which game to keep";
      if (this.cloud?.on && this.cloud.failed) return "Your tanks and offers are up to date, but the cloud save couldn't be sent. It will try again.";
      return null;
    } catch (e) {
      this.failed(e);
      return e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : "Sync failed";
    } finally {
      this.running = false;
      if (!document.hidden) this.kick(this.online ? POLL_MS : POLL_MS / 2); // carry on with the regular check-ins
    }
  }

  /** upload your tanks if they changed since the last upload (one upload at a time, each with the tanks as they
   *  are when it starts, so an older copy can never land after a newer one) */
  upload(): Promise<void> {
    const run = () => this.uploadNow();
    const next = this.uploads.then(run, run);
    this.uploads = next.catch(() => {});
    return next;
  }
  private uploads: Promise<void> = Promise.resolve();
  private async uploadNow() {
    if (!this.profile) return;
    const tanks = this.host.tanks();
    const photo = this.host.photo() ?? null;
    const json = JSON.stringify({ tanks, photo });
    this.lastUpload = Date.now();
    if (json === this.lastUploaded) return;
    await api("PUT", "/me/tanks", { body: { tanks, photo }, token: this.profile.token, timeout: 30_000 });
    this.lastUploaded = json;
  }

  /** a call made outside the regular check-in: note what its failure says (offline, or signed out) and pass it on */
  private async call<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      this.failed(e);
      throw e;
    }
  }

  // ---- friends ---------------------------------------------------------------------------------------------------
  /** your friends list (kept on the server), and the players who added you that you haven't added back */
  async friends(): Promise<{ friends: PlayerInfo[]; addedYou: PlayerInfo[] }> {
    if (!this.profile) return { friends: [], addedYou: [] };
    const token = this.profile.token;
    const r = await this.call(() => api<{ friends: PlayerInfo[]; addedYou: PlayerInfo[] }>("GET", "/friends", { token, timeout: 60_000 }));
    this.setOnline(true);
    this.addedYou = r.addedYou.length; // (the caller redraws the badges)
    return r;
  }

  /** add a friend by their player name (throws ApiError: 404 = nobody by that name) */
  async addFriend(name: string): Promise<PlayerInfo> {
    if (!this.profile) throw new ApiError(401, "Pick a player name first");
    const token = this.profile.token;
    const r = await this.call(() => api<{ friend: PlayerInfo }>("POST", "/friends", { body: { name }, token }));
    return r.friend;
  }

  async removeFriend(id: string) {
    if (!this.profile) return;
    const token = this.profile.token;
    await this.call(() => api("DELETE", "/friends/" + encodeURIComponent(id), { token }));
  }

  /** one player's tanks, cleaned like a save */
  async player(id: string): Promise<VisitedPlayer> {
    if (!this.profile) throw new ApiError(401, "Pick a player name first");
    const token = this.profile.token;
    const r = await this.call(() => api<{ id: string; name: string; tanks: unknown; photo?: unknown; online: boolean; lastSeen: string }>("GET", "/players/" + encodeURIComponent(id), { token, timeout: 60_000 }));
    const tanks = (Array.isArray(r.tanks) ? r.tanks : []).map((t, i) => visitTank(t, i)).filter((t): t is TankSave => !!t);
    return { id: r.id, name: r.name, tanks, photo: isPhoto(r.photo) ? r.photo : undefined, online: r.online, lastSeen: r.lastSeen };
  }

  // ---- offers ---------------------------------------------------------------------------------------------------
  /**
   * Fetch your offers and apply what they say. Normally only the ones not settled yet; with `all` (or when a pet at
   * the post office seems lost) also the finished ones of the last 30 days, settled or not. That catches a save up
   * after cloud sync switched to another copy of the game: the steps another device applied (and settled) are
   * applied to this copy too, unless it has them already (`mpDone`), so a pet sold there leaves here as well, and a
   * pet that seems lost is only brought home if the server really doesn't know its offer.
   */
  async refreshOffers(all = false) {
    if (!this.profile) return;
    const token = this.profile.token;
    const get = (all: boolean) => this.call(() => api<{ offers: Offer[]; addedYou?: number }>("GET", "/offers?sales=1" + (all ? "&all=1" : ""), { token }));
    const replay = all || !!this.cloud?.replayWanted;
    let r = await get(replay);
    if (!replay && this.seemsLost(r.offers)) r = await get(true);
    this.offers = r.offers;
    this.addedYou = r.addedYou ?? 0;
    this.rescueLost();
    if ((await this.applyAll()) && replay) this.cloud?.replayDone();
    this.onChange();
  }

  /** a pet at the post office whose offer isn't in this list (and was sent a while ago) */
  private seemsLost(offers: Offer[]) {
    const known = new Set(offers.map((o) => o.id));
    return this.host.outbox().some((o) => !known.has(o.id) && Date.now() - o.at >= LOST_MS);
  }

  /**
   * The server lists every offer of yours it hasn't seen you settle, so a pet waiting at the post office whose offer
   * isn't in that list any more was lost with the server's database (or your old sign-up): it swims back home.
   * (Only well after sending, so a list fetched while the offer was being sent can't bring a pet back by mistake.)
   */
  private rescueLost() {
    if (this.host.busy()) return;
    const out = this.host.outbox();
    const known = new Set(this.offers.map((o) => o.id));
    let changed = false;
    for (let i = out.length - 1; i >= 0; i--) {
      const o = out[i];
      if (known.has(o.id) || Date.now() - o.at < LOST_MS) continue;
      out.splice(i, 1);
      if (this.has("done:" + o.id)) continue;
      this.mark("done:" + o.id);
      const where = this.host.givePet({ ...o.pet, dead: false });
      this.host.toast(`The pet post office lost track of ${o.pet.name}, so ${o.pet.name} swam back home to ${where}.`, "wave");
      changed = true;
    }
    if (changed) {
      this.host.save();
      void this.cloud?.upload(); // (the other devices see it soon, see applyAll)
    }
  }

  /** give back a sale's price paid for an accept that didn't go through */
  private unpay(id: string, price: number) {
    const d = this.host.done();
    const k = d.indexOf("paid:" + id);
    if (k < 0) return;
    d.splice(k, 1);
    this.host.pay(price);
    this.host.save();
  }

  private has(k: string) {
    return this.host.done().includes(k);
  }
  private mark(k: string) {
    const d = this.host.done();
    d.push(k);
    if (d.length > MP_DONE_MAX) d.splice(0, d.length - MP_DONE_MAX);
  }

  /** apply every step the server reports that this save hasn't applied yet, then settle the finished offers
   *  (false when it has to wait: the game is busy) */
  private async applyAll(): Promise<boolean> {
    if (this.host.busy()) {
      this.kick(5000);
      return false;
    }
    let changed = false;
    const settle: string[] = [];
    for (const o of this.offers) {
      if (o.mine === "from") {
        if (!this.has("sent:" + o.id)) {
          const pet = this.host.takePet(o.pet) ?? cleanFish(o.pet);
          if (pet) this.host.outbox().push({ id: o.id, pet, at: Date.now() });
          this.mark("sent:" + o.id);
          changed = true;
        }
        if (o.status === "pending") continue;
        if (!this.has("done:" + o.id)) {
          const back = o.status === "accepted" ? (o.kind === "trade" ? cleanFish(o.wantPet) : null) : cleanFish(o.pet);
          const price = o.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : 0;
          if (o.status !== "accepted" || o.kind === "trade") {
            if (!back) continue; // a pet this version of the game doesn't know yet: leave it on the server
            back.dead = false;
          }
          const where = back ? this.host.givePet(back) : "";
          if (o.status === "accepted" && o.kind === "sale") {
            this.host.pay(price);
            this.host.toast(`${o.to.name} bought ${o.pet.name} the ${petLabel(o.pet)}: you earned $${money(price)}!`, "money");
          } else if (o.status === "accepted") {
            this.host.toast(
              o.kind === "trade" ? `${o.to.name} took your trade! ${back!.name} the ${petLabel(back!)} moved into ${where}.` : `${o.to.name} welcomed ${o.pet.name} into their tank. What a kind gift!`,
              o.kind === "trade" ? "swap" : "gift",
            );
          } else {
            const why = o.status === "declined" ? `${o.to.name} said no thanks` : o.status === "expired" ? `${o.to.name} didn't answer in time` : "You took the offer back";
            this.host.toast(`${why}: ${back!.name} swam back home to ${where}.`, "wave");
          }
          this.mark("done:" + o.id);
          const out = this.host.outbox();
          const k = out.findIndex((x) => x.id === o.id);
          if (k >= 0) out.splice(k, 1);
          changed = true;
        }
        settle.push(o.id);
      } else if (o.status === "accepted") {
        if (!this.has("got:" + o.id)) {
          const p = cleanFish(o.pet);
          if (!p) continue;
          p.dead = false;
          if (o.kind === "trade" && o.want && o.wantId !== null) this.host.takePet({ ...o.want, id: o.wantId });
          const price = o.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : 0;
          if (price && !this.has("paid:" + o.id)) this.host.pay(-price); // (normally already paid when you tapped Buy)
          const where = this.host.givePet(p);
          this.host.toast(
            price ? `You bought ${p.name} the ${petLabel(p)} from ${o.from.name} for $${money(price)}. ${p.name} moved into ${where}!` : `${p.name} the ${petLabel(p)} from ${o.from.name} moved into ${where}!`,
            o.kind === "trade" ? "swap" : o.kind === "sale" ? "money" : "gift",
          );
          this.mark("got:" + o.id);
          changed = true;
        }
        settle.push(o.id);
      }
    }
    if (changed) {
      this.host.save();
      this.lastUploaded = ""; // the tanks changed: send a fresh copy at the next check-in
      this.lastUpload = 0;
      // and the cloud save goes up now, so another device signed in as you can't still offer a pet that left. (These
      // steps don't count as progress of this device's own: if the cloud moved on, this device simply takes the newer
      // game and applies the steps to it again.)
      void this.cloud?.upload();
    }
    // (finished offers listed again for a catch-up are already settled: they are only dropped from the list)
    const post = settle.filter((id) => !this.offers.find((o) => o.id === id)?.settled);
    this.offers = this.offers.filter((o) => !o.settled && !settle.includes(o.id));
    if (!post.length || !this.profile) return true;
    const token = this.profile.token;
    await Promise.all(post.map((id) => api("POST", `/offers/${id}/settle`, { token }).catch(() => {})));
    return true;
  }

  private replace(o: Offer) {
    const i = this.offers.findIndex((x) => x.id === o.id);
    if (i >= 0) this.offers[i] = o;
    else this.offers.unshift(o);
  }

  /** send one of your pets to a player, offer it for one of theirs (`want`), or sell it to them (`price`, in cents).
   *  Returns an error message, or null. */
  async send(to: { id: string; name: string }, mine: PetRef, want?: PetRef, price?: number): Promise<string | null> {
    if (!this.profile) return "Pick a player name first";
    const pet = this.host.findPet(mine);
    if (!pet) return `${mine.name} isn't in your tanks any more`;
    const kind = want ? "trade" : price ? "sale" : "gift";
    try {
      const r = await api<{ offer: Offer }>("POST", "/offers", { body: { id: uuid(), to: to.id, kind, pet, wantId: want?.id, price: kind === "sale" ? price : undefined }, token: this.profile.token });
      this.replace(r.offer);
      await this.applyAll(); // the pet leaves your tank now
      this.onChange();
      return null;
    } catch (e) {
      this.failed(e);
      if (e instanceof ApiError && e.status === 409) this.kick(500); // (another device of yours moved it: catch up)
      return e instanceof ApiError ? e.message : "Something went wrong";
    }
  }

  async accept(o: Offer): Promise<string | null> {
    if (!this.profile) return "Pick a player name first";
    let pet: FishSave | null = null;
    if (o.kind === "trade") {
      pet = o.want && o.wantId !== null ? this.host.findPet({ ...o.want, id: o.wantId }) : null;
      if (!pet) return `${o.want?.name ?? "That pet"} isn't in your tanks any more, so this trade can't happen. Decline it instead.`;
    } else if (!this.host.hasRoom()) return "All your tanks are full. Make some room first.";
    const price = o.kind === "sale" ? Math.max(0, Math.round(o.price ?? 0)) : 0;
    if (price && this.host.money() < price) return `You need $${money(price)} to buy ${o.pet.name}. You have $${money(this.host.money())}.`;
    // a sale's price is paid now, before asking the server, so it can't be spent while the answer is on its way
    // ("paid:" tells the arrival step it's done; a failed request gives it back)
    if (price && !this.has("paid:" + o.id)) {
      this.host.pay(-price);
      this.mark("paid:" + o.id);
      this.host.save();
    }
    try {
      const r = await api<{ offer: Offer }>("POST", `/offers/${o.id}/accept`, { body: pet ? { pet, sales: true } : { sales: true }, token: this.profile.token });
      this.replace(r.offer);
      await this.applyAll();
      this.onChange();
      return null;
    } catch (e) {
      if (price && !this.has("got:" + o.id)) this.unpay(o.id, price);
      this.failed(e);
      if (e instanceof ApiError && e.status === 409) void this.refreshOffers().catch(() => {});
      return e instanceof ApiError ? e.message : "Something went wrong";
    }
  }

  async decline(o: Offer): Promise<string | null> {
    return this.answer(o, "decline");
  }
  /** take back an offer nobody has answered yet: the pet comes home */
  async cancel(o: Offer): Promise<string | null> {
    return this.answer(o, "cancel");
  }
  private async answer(o: Offer, what: "decline" | "cancel") {
    if (!this.profile) return "Pick a player name first";
    try {
      const r = await api<{ offer: Offer }>("POST", `/offers/${o.id}/${what}`, { token: this.profile.token });
      if (what === "decline") this.offers = this.offers.filter((x) => x.id !== o.id);
      else this.replace(r.offer);
      await this.applyAll();
      this.onChange();
      return null;
    } catch (e) {
      this.failed(e);
      if (e instanceof ApiError && e.status === 409) void this.refreshOffers().catch(() => {});
      return e instanceof ApiError ? e.message : "Something went wrong";
    }
  }
}
