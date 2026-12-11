// Cloud save: the player's whole game kept on the server, so every device signed in as the same online player plays
// the same game (no transfer code needed after the first one).
//
// The game stays local-first: it always plays from the save in localStorage, offline included, and the cloud copy
// follows it. The server keeps one copy per player with a revision number (`rev`). Every upload names the revision
// it was made from and is refused (409) if the cloud has moved on since, so a device never overwrites progress it
// hasn't seen. What happens when the cloud copy is newer than the one this device last synced:
//  - this device has nothing of its own since then (no player action, and the page started from the synced copy):
//    the newer game is loaded (the page reloads onto it), as if it had been played here;
//  - else both copies have progress the other lacks: the player picks one whole game ("Use this device" / "Use the
//    other device"). Nothing is merged, so money and pets can't be doubled; until they choose, this device keeps
//    playing and uploads nothing.
// Gifts, sales and trades are applied to a save in steps it records (`mpDone`, see multiplayer.ts), so after
// switching to another copy the game asks the server for the finished offers again and applies the steps that copy
// hasn't seen: a pet sold on one device can't come back on another, and one received there isn't lost.
//
// Only the save itself is synced. Sound, graphics, haptics, motion, left-handed controls and the server address are
// separate keys on each device, and so is the player sign-in (splashscreen.player).
import { api, ApiError, API_BASE } from "./api";
import { saveSummary, sanitizeSave, storedSave } from "../save";

const KEY = "splashscreen.cloud";
/** after something the player did, the save is uploaded this soon */
const ACTION_DELAY = 10_000;
/** a save written this soon after a tap or key press counts as the player's doing */
const INPUT_MS = 2500;
/** largest save the server keeps (MAX_SAVE_CHARS in server/index.ts) */
const MAX_CHARS = 1_000_000;
/** browsers drop a keepalive request (one that outlives the page) bigger than 64 kB */
const KEEPALIVE_CHARS = 60_000;

/** this device's sync bookkeeping (never synced itself) */
interface Stored {
  /** the player's choice (missing = on, once there is an online player) */
  on?: boolean;
  /** the online player the revision below belongs to */
  player?: string;
  /** the cloud revision this device's save comes from (0 = none yet) */
  rev?: number;
  /** fingerprint of the save at that revision (see fingerprint) */
  hash?: string;
  /** when this device last synced (epoch ms) */
  at?: number;
  /** a random id for this device, so its own uploads are recognised */
  device?: string;
  /** the save was swapped for another copy: apply the offer steps it hasn't seen (multiplayer.ts) */
  replay?: boolean;
  /** shown once after the page reloads onto another device's game */
  loaded?: string;
}

/** the cloud copy as the server describes it */
export interface Remote {
  rev: number;
  updatedAt: string;
  device: string;
  deviceLabel: string;
  data?: string;
}

/** a newer cloud copy from another device, while this device has progress of its own */
export interface Conflict {
  remote: Remote;
  /** what the two games hold, to tell them apart (null: the other one can't be read by this version of the game) */
  theirs: ReturnType<typeof saveSummary>;
  mine: ReturnType<typeof saveSummary>;
}

export interface CloudHost {
  /** the online player, if signed in */
  player(): { id: string; token: string } | null;
  /** write the running game to storage now */
  save(): void;
  /** store this (sanitised) save and restart the game on it */
  load(text: string): void;
  /** nothing is in the way of a popup or a reload (not visiting, swimming as a pet, switching tanks) */
  quiet(): boolean;
  /** ask the player which game to keep (false: it can't be shown right now, e.g. another popup is open) */
  ask(c: Conflict): boolean;
  /** the sync status changed (Settings redraws) */
  changed(): void;
}

// A 53-bit string hash (cyrb53): enough to notice that a save changed.
function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
/** what a save holds, ignoring the time it was written (every save stamps the clock, even when nothing changed) */
const fingerprint = (text: string) => hash(text.replace(/"savedAt":[-+.\deE]+/g, ""));

// The save this page started from, read before the game writes anything (this module loads before main.ts runs).
const bootText = storedSave();
const bootPrint = bootText ? fingerprint(bootText) : "";

// What the player does: a save written right after a tap or key press is their doing (not the simulation's).
let lastInput = 0;
let actions = 0;
if (typeof window !== "undefined") {
  const input = () => void (lastInput = Date.now());
  window.addEventListener("pointerdown", input, { capture: true, passive: true });
  window.addEventListener("keydown", input, { capture: true, passive: true });
}
let onAction = () => {};
/** main.ts calls this after every save; `auto` = the regular autosave */
export function noteSave(auto: boolean) {
  if (auto || Date.now() - lastInput > INPUT_MS) return;
  actions++;
  onAction();
}

/** a name for this device, shown on the other one ("iPhone (Safari)") */
function deviceLabel(): string {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? "iPhone"
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad"
    : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android phone" : "Android tablet")
    : /CrOS/.test(ua) ? "Chromebook"
    : /Mac OS X/.test(ua) ? "Mac"
    : /Windows/.test(ua) ? "Windows PC"
    : /Linux/.test(ua) ? "Linux PC"
    : "another device";
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return br ? `${os} (${br})` : os;
}

export class CloudSync {
  private st: Stored = {};
  readonly label = typeof navigator !== "undefined" ? deviceLabel() : "";
  /** the newer cloud copy waiting for the player's choice */
  conflict: Conflict | null = null;
  /** the revision the player was last asked about (they can put the choice off) */
  private askedRev = 0;
  /** `actions` when the last upload's copy was taken: anything after it isn't in the cloud yet */
  private syncedActions = 0;
  /** the page started from a save that isn't the synced one (played offline, or never synced) */
  private bootDirty: boolean;
  /** the last check or upload failed (offline, server away): retried at the next check-in */
  failed = false;
  /** the save is over the server's size limit */
  tooBig = false;
  /** a reload onto the cloud copy is under way */
  reloading = false;
  private chain: Promise<unknown> = Promise.resolve();
  private soon = 0;

  constructor(private host: CloudHost) {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      if (v && typeof v === "object") this.st = v as Stored;
    } catch {
      /* nothing stored */
    }
    if (typeof this.st.device !== "string" || !/^[a-z0-9]{8,40}$/.test(this.st.device)) {
      const b = crypto.getRandomValues(new Uint8Array(8));
      this.st.device = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
      this.store();
    }
    this.bootDirty = !!bootText && bootPrint !== this.st.hash;
    onAction = () => {
      // something the player did: send it before long (the regular check-in would also catch it)
      if (!this.on || this.soon) return;
      this.soon = window.setTimeout(() => {
        this.soon = 0;
        if (this.dirty) void this.upload().catch(() => {}); // (unless a check-in sent it meanwhile)
      }, ACTION_DELAY);
    };
  }

  private store() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.st));
    } catch {
      /* private mode */
    }
  }

  /** cloud sync can work here: a server, and an online player */
  get available() {
    return !!API_BASE && !!this.host.player();
  }
  /** cloud sync is on (the default once there is an online player) */
  get on() {
    return this.available && this.st.on !== false;
  }
  setOn(on: boolean) {
    this.st.on = on;
    if (!on) this.conflict = null;
    else if (storedSave() && fingerprint(storedSave()!) !== this.st.hash) actions++; // played while off: ask before replacing it
    this.store();
    this.host.changed();
  }
  /** when this device last synced (0 = never) */
  get lastSync() {
    return this.st.player === this.host.player()?.id ? this.st.at ?? 0 : 0;
  }
  /** this device has progress the cloud copy doesn't */
  private get dirty() {
    return this.bootDirty || actions > this.syncedActions;
  }

  /** a transfer code carries the revision its save was synced at, so the new device starts in step */
  bundleInfo(): { rev: number; hash: string } | null {
    const text = storedSave();
    if (!this.on || !text || fingerprint(text) !== this.st.hash || !this.st.rev) return null;
    return { rev: this.st.rev, hash: this.st.hash! };
  }
  /** a transfer code was used here: its save (just stored) is the cloud copy at `rev` for that player */
  static adoptTransfer(player: string, info: unknown) {
    const i = info as { rev?: unknown } | null;
    const text = storedSave();
    if (!text || !i || !Number.isSafeInteger(i.rev) || (i.rev as number) < 1) return;
    try {
      const st = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Stored;
      localStorage.setItem(KEY, JSON.stringify({ ...st, player, rev: i.rev as number, hash: fingerprint(text), at: Date.now(), replay: true } satisfies Stored));
    } catch {
      /* private mode */
    }
  }

  /** the save was swapped for another copy: multiplayer.ts re-applies the offer steps that copy hasn't seen */
  get replayWanted() {
    return !!this.st.replay;
  }
  replayDone() {
    delete this.st.replay;
    this.store();
  }
  /** the device the game was just loaded from (once, for a message after the reload) */
  takeLoaded(): string | null {
    const l = this.st.loaded ?? null;
    if (l !== null) {
      delete this.st.loaded;
      this.store();
    }
    return l;
  }

  /** the player changed (signed in on this device, or signed up again): what this device knew is about someone else */
  private checkPlayer(): { id: string; token: string } | null {
    const p = this.host.player();
    if (!p) return null;
    if (this.st.player !== p.id) {
      this.st = { on: this.st.on, device: this.st.device, player: p.id, rev: 0 };
      this.conflict = null;
      // a game this device already had when the page loaded is kept until the player chooses (a device that started
      // with no game at all has only this session's actions to lose, and those are counted anyway)
      this.bootDirty = !!bootText;
      this.store();
    }
    return p;
  }

  /** one operation at a time, in order */
  private run<T>(f: () => Promise<T>): Promise<T> {
    const next = this.chain.then(f, f);
    this.chain = next.catch(() => {});
    return next;
  }

  /** the regular check (start, back to the tab, every minute): is the cloud copy newer? Then upload if this device
   *  has something new. `force` (Sync now) uploads any change, not only the player's own. */
  check(force = false): Promise<void> {
    return this.run(async () => {
      if (!this.on || this.reloading) return;
      const p = this.checkPlayer();
      if (!p) return;
      try {
        const r = await api<Remote>("GET", `/save?have=${this.conflict ? this.conflict.remote.rev : this.st.rev ?? 0}`, { token: p.token, timeout: 30_000 });
        this.failed = false;
        if (this.conflict) {
          if (r.rev !== this.conflict.remote.rev) await this.seen(r); // the other device saved again: ask about that one
          else this.offer();
          return;
        }
        if (r.rev !== (this.st.rev ?? 0)) await this.seen(r);
        // (an empty cloud gets this device's game straight away)
        if (!this.conflict && !this.reloading && (force || this.dirty || !this.st.rev)) await this.push(p, false);
      } catch (e) {
        this.fail(e);
      } finally {
        this.host.changed();
      }
    });
  }

  /** upload now if the save changed (going to the background; Sync now; soon after an action) */
  upload(hiding = false): Promise<void> {
    return this.run(async () => {
      if (!this.on || this.reloading || this.conflict) return;
      const p = this.checkPlayer();
      if (!p) return;
      try {
        await this.push(p, hiding);
        this.failed = false;
      } catch (e) {
        this.fail(e);
      } finally {
        this.host.changed();
      }
    });
  }

  private fail(e: unknown) {
    if (e instanceof ApiError && e.status === 401) return; // signed out: multiplayer.ts signs up again
    this.failed = true;
  }

  /** send the save as it is now, made from the revision this device has (compare-and-set on the server) */
  private async push(p: { id: string; token: string }, hiding: boolean, retry = true): Promise<void> {
    this.host.save();
    const text = storedSave();
    if (!text) return;
    const print = fingerprint(text);
    const acts = actions;
    if (print === this.st.hash && this.st.rev) {
      this.syncedActions = acts; // nothing new to send
      this.bootDirty = false;
      return;
    }
    this.tooBig = text.length > MAX_CHARS;
    if (this.tooBig) return;
    try {
      const r = await api<Remote>("PUT", "/save", {
        body: { base: this.st.rev ?? 0, data: text, device: this.st.device, label: this.label },
        token: p.token,
        timeout: 30_000,
        keepalive: hiding && text.length < KEEPALIVE_CHARS,
      });
      Object.assign(this.st, { rev: r.rev, hash: print, at: Date.now() });
      this.store();
      this.syncedActions = acts;
      this.bootDirty = false;
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 409) throw e;
      // the cloud moved on since this device's revision: fetch it and decide (never overwrite it unasked)
      const r = await api<Remote>("GET", "/save", { token: p.token, timeout: 30_000 });
      const own = r.rev > 0 && r.device === this.st.device;
      await this.seen(r, hiding);
      if (own && retry && !this.conflict) return this.push(p, hiding, false);
    }
  }

  /** the cloud holds revision `r`, not the one this device has */
  private async seen(r: Remote, hiding = false) {
    if (r.rev === 0) {
      // nothing in the cloud (first upload, or the server's database was reset): this device's copy goes up
      this.st.rev = 0;
      this.store();
      return;
    }
    if (r.device === this.st.device && r.data !== undefined) {
      // this device's own upload, whose answer was lost (the page closed): it is this game, a little behind
      this.st.rev = r.rev;
      this.st.hash = fingerprint(r.data);
      this.st.at = Date.now();
      this.bootDirty = this.bootDirty && bootPrint !== this.st.hash;
      this.store();
      return;
    }
    if (r.data === undefined) return;
    const theirs = saveSummary(r.data);
    if (!this.dirty && theirs) {
      // nothing of this device's own since it last synced: carry on with the newer game
      if (!hiding && this.host.quiet()) this.load(r);
      return; // (busy, or going to the background: at the next check-in)
    }
    const local = storedSave();
    this.conflict = { remote: r, theirs, mine: local ? saveSummary(local) : null };
    this.offer();
  }

  /** ask about the waiting conflict, once per newer revision (Settings can ask again) */
  private offer() {
    const c = this.conflict;
    if (!c || c.remote.rev === this.askedRev || document.hidden || !this.host.quiet()) return;
    if (this.host.ask(c)) this.askedRev = c.remote.rev;
  }

  /** restart the game on the cloud copy (sanitised like a loaded backup) */
  private load(r: Remote) {
    let s: unknown = null;
    try {
      s = sanitizeSave(JSON.parse(r.data!));
    } catch {
      /* not a save */
    }
    if (!s) return;
    const text = JSON.stringify(s);
    Object.assign(this.st, { rev: r.rev, hash: fingerprint(text), at: Date.now(), replay: true, loaded: r.deviceLabel || "your other device" });
    this.store();
    this.reloading = true;
    this.host.load(text);
  }

  /** show the question again (Settings) */
  reask() {
    if (this.conflict) this.host.ask(this.conflict);
  }

  /** the player's answer to a conflict */
  async choose(keep: "mine" | "theirs"): Promise<void> {
    const c = this.conflict;
    if (!c) return;
    if (keep === "theirs") {
      if (c.theirs) this.load(c.remote);
      return;
    }
    // this device's game wins: it is uploaded over the newer one (still compare-and-set: if yet another upload came
    // in meanwhile, the player is asked again), and the offer steps only the other copy had are applied to it
    this.conflict = null;
    this.st.rev = c.remote.rev;
    delete this.st.hash; // (so it is sent even if it matches what this device synced before)
    this.st.replay = true;
    actions++; // keep it marked as the player's own until it is uploaded
    this.store();
    this.host.changed();
    await this.upload();
  }

  /** a line for Settings */
  status(): string {
    if (!API_BASE) return "";
    if (!this.host.player()) return "Pick a player name (Friends button) to play the same game on all your devices";
    if (!this.on) return "Off: this device keeps its own game";
    if (this.conflict) return `${this.conflict.remote.deviceLabel || "Another device"} saved newer progress. Choose which game to keep.`;
    if (this.tooBig) return "This game is too big to sync";
    const at = this.lastSync;
    const ago = at ? Math.round((Date.now() - at) / 60000) : -1;
    const when = !at ? "Not synced yet" : ago < 1 ? "Synced just now" : ago < 120 ? `Synced ${ago} min ago` : `Synced ${new Date(at).toLocaleString()}`;
    return when + (this.failed ? " (will try again when the server answers)" : "");
  }
}
