// Multiplayer UI: the name prompt, the Friends sheet (friends list with an "add friend" box, and offers), the visit
// HUD and pet pickers. The networking and the gift / trade steps live in net/multiplayer.ts; visits are done by main.ts.
import type { WebGLRenderer } from "three";
import { SPECIES, TANK_SIZES, type SpeciesId } from "../config";
import type { FishSave, TankSave } from "../save";
import { ApiError } from "../net/api";
import { nameProblem, petLabel, type Multiplayer, type Offer, type PetRef, type PlayerInfo, type VisitedPlayer } from "../net/multiplayer";
import { $, fmtMoney } from "./hud";
import { icon, iconText, type IconName } from "./icons";
import { fishThumb, itemThumb } from "./thumbs";
import type { Panels } from "./panels";
import { SwipeTabs } from "./swipeTabs";
import { sound } from "../audio";

export interface PlayersHost {
  renderer: WebGLRenderer;
  /** your living pets in all your tanks (also while visiting someone else) */
  myPets(): { pet: FishSave; tank: string }[];
  /** the tank you're visiting, if any */
  visiting(): { player: VisitedPlayer; tank: number } | null;
  visit(player: VisitedPlayer, tank: number): void;
  leaveVisit(): void;
  /** the Friends button may be used now (not shopping, swimming or switching tanks) */
  canOpen(): boolean;
  toast(msg: string, ic?: IconName): void;
}

const TANK_THUMB = { tiny: "tankExtra", small: "tankS", medium: "tankM", large: "tankL" } as const;
const known = (species: string): species is SpeciesId => Object.prototype.hasOwnProperty.call(SPECIES, species);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const CHEV = `<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5.5l-6.5 6.5 6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function seenText(iso: string, online: boolean) {
  if (online) return "Online";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `Seen ${min} min ago`;
  if (min < 60 * 24) return `Seen ${Math.floor(min / 60)} h ago`;
  return `Seen ${Math.floor(min / 1440)} d ago`;
}
const badgeText = (n: number) => (n > 9 ? "9+" : String(n));

/** the two tabs of the sheet, or a friend's page (their tanks), or the pets of the tank you're visiting */
type View = { kind: "tabs" } | { kind: "player"; id: string; name: string } | { kind: "visitPets" };
const FRIENDS = 0, OFFERS = 1;

export class PlayersUi {
  private view: View = { kind: "tabs" };
  private tabs: SwipeTabs;
  private friends: PlayerInfo[] | null = null;
  private addedYou: PlayerInfo[] = [];
  private listError: string | null = null;
  private loading = false;
  private player: VisitedPlayer | null = null;
  /** why the friend's page couldn't load (kept apart from the friends list's own error) */
  private playerError: string | null = null;
  /** the add-friend box: what's typed, and the answer to the last try */
  private addValue = "";
  private addMsg: { text: string; bad: boolean } | null = null;
  private adding = false;

  constructor(private mp: Multiplayer, private panels: Panels, private host: PlayersHost) {
    this.tabs = new SwipeTabs($("playersTabs"), $("playersBody"), [["Friends", "players"], ["Offers", "gift"]], () => this.render());
    this.tabs.enabled = () => this.view.kind === "tabs"; // a friend's page and the visit's pets don't swipe
    // a count on each tab: players who added you, and offers waiting for your answer
    $("playersTabs").querySelectorAll(".tab").forEach((t, i) => t.insertAdjacentHTML("beforeend", `<span class="badge hidden" id="${i ? "offersBadge" : "friendsBadge"}"></span>`));
    $("btnPlayers").addEventListener("click", () => {
      if (!this.host.canOpen()) return;
      sound.unlock();
      sound.click();
      if (this.panels.isShown("playersPanel")) this.panels.close("playersPanel");
      else this.open();
    });
    $("visitLeave").addEventListener("click", () => {
      sound.click();
      this.panels.close();
      this.host.leaveVisit();
    });
    $("visitPrev").addEventListener("click", () => this.stepVisit(-1));
    $("visitNext").addEventListener("click", () => this.stepVisit(1));
    $("visitPets").addEventListener("click", () => {
      sound.click();
      if (this.panels.isShown("playersPanel") && this.view.kind === "visitPets") return this.panels.close("playersPanel");
      this.view = { kind: "visitPets" };
      this.panels.openSheet("playersPanel");
      this.render();
    });
    $("visitGift").addEventListener("click", () => {
      const v = this.host.visiting();
      if (v) this.gift(v.player);
    });
    this.refreshButton();
  }

  /** the Friends button shows while the server can be reached; its badge counts offers for you and new friend adds */
  refreshButton() {
    this.badges();
    // redraw the open tab, unless you're typing in it (and fetch the "added you" list again when its count changed)
    if (!this.panels.isShown("playersPanel") || this.view.kind !== "tabs" || this.typing()) return;
    if (this.mp.addedYou !== this.addedYou.length && !this.friendsLoad) void this.loadFriends();
    else this.render();
  }

  private badges() {
    $("btnPlayers").classList.toggle("hidden", !this.mp.online);
    const offers = this.mp.incoming.length, adds = this.mp.addedYou;
    const set = (id: string, n: number) => {
      const b = $(id);
      b.textContent = badgeText(n);
      b.classList.toggle("hidden", !n);
    };
    set("playersBadge", offers + adds);
    set("offersBadge", offers);
    set("friendsBadge", adds);
  }

  private typing() {
    return document.activeElement instanceof HTMLInputElement && $("playersBody").contains(document.activeElement);
  }

  open() {
    this.view = { kind: "tabs" };
    this.tabs.index = this.mp.incoming.length ? OFFERS : FRIENDS;
    this.addMsg = null;
    this.panels.openSheet("playersPanel");
    this.render();
    if (!this.mp.profile && !this.mp.pendingName) return this.askName(false);
    void this.loadFriends();
    void this.mp.refreshOffers().catch(() => {});
  }

  private friendsLoad: Promise<void> | null = null;
  private loadFriends() {
    return (this.friendsLoad ??= this.fetchFriends().finally(() => (this.friendsLoad = null)));
  }
  private async fetchFriends() {
    if (!this.mp.profile) return this.render();
    this.loading = true;
    this.listError = null;
    if (this.view.kind === "tabs") this.render();
    try {
      const r = await this.mp.friends();
      this.friends = r.friends;
      this.addedYou = r.addedYou;
    } catch (e) {
      this.listError = e instanceof ApiError ? e.message : "Can't reach the server";
    }
    this.loading = false;
    this.badges();
    if (this.view.kind === "player" || (this.view.kind === "tabs" && !this.typing())) this.render(); // (a friend's page: its add / remove button)
  }

  private async openPlayer(p: { id: string; name: string }) {
    sound.click();
    this.view = { kind: "player", id: p.id, name: p.name };
    this.player = null;
    this.playerError = null;
    this.render();
    let got: VisitedPlayer | null = null, err: string | null = null;
    try {
      got = await this.mp.player(p.id);
    } catch (e) {
      err = e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : "Can't reach the server";
    }
    // (only if you're still on this friend's page: a slow answer must not fill in another one)
    if (this.view.kind !== "player" || this.view.id !== p.id) return;
    this.player = got;
    this.playerError = err;
    this.render();
  }

  /** the visit HUD: whose tank, which one, and the arrows to their other tanks */
  showVisit(v: { player: VisitedPlayer; tank: number } | null) {
    $("visitHud").classList.toggle("hidden", !v);
    if (!v) return;
    const t = v.player.tanks[v.tank];
    $("visitWho").textContent = `${v.player.name}'s tank${v.player.tanks.length > 1 ? ` ${v.tank + 1} of ${v.player.tanks.length}` : ""}`;
    $("visitTank").textContent = t.name;
    ($("visitPrev") as HTMLButtonElement).hidden = ($("visitNext") as HTMLButtonElement).hidden = v.player.tanks.length < 2;
    ($("visitGift") as HTMLButtonElement).disabled = !this.mp.profile;
    if (this.panels.isShown("playersPanel") && this.view.kind === "visitPets") this.render();
  }

  private stepVisit(dir: 1 | -1) {
    const v = this.host.visiting();
    if (!v || v.player.tanks.length < 2) return;
    sound.click();
    this.host.visit(v.player, (v.tank + dir + v.player.tanks.length) % v.player.tanks.length);
  }

  // ---- rendering ------------------------------------------------------------------------------------------------
  render() {
    const body = $("playersBody");
    body.innerHTML = "";
    const page = el("div", "mp-page"); // (the swipe tabs slide the body's first child)
    body.appendChild(page);
    const head = $("playersTitle");
    $("playersTabs").classList.toggle("hidden", this.view.kind !== "tabs");
    if (this.view.kind === "tabs") {
      head.textContent = "Friends";
      this.tabs.sync();
      if (this.tabs.index === FRIENDS) this.renderFriends(page);
      else this.renderOffers(page);
    } else if (this.view.kind === "player") {
      head.textContent = this.view.name;
      this.renderPlayer(page);
    } else {
      const v = this.host.visiting();
      head.textContent = v ? `${v.player.name}'s pets` : "Pets";
      this.renderVisitPets(page);
    }
  }

  private renderFriends(page: HTMLElement) {
    // ---- you
    const me = el("div", "mp-me");
    const name = this.mp.name;
    me.innerHTML = `<span class="mp-avatar"></span><div class="mp-me-main"><small>You</small><b></b></div>`;
    me.querySelector(".mp-avatar")!.textContent = (name ?? "?").slice(0, 1).toUpperCase();
    me.querySelector("b")!.textContent = name ?? "No name yet";
    const edit = el("button", "btn ghost");
    edit.innerHTML = name ? iconText("pencil", "Rename") : iconText("pencil", "Pick a name");
    edit.addEventListener("click", () => this.askName(false));
    me.appendChild(edit);
    page.appendChild(me);
    if (this.mp.nameIssue) page.appendChild(el("p", "mp-note warn", this.mp.nameIssue));
    if (!this.mp.profile) {
      page.appendChild(el("p", "mp-note", this.mp.pendingName ? "Signing you in… friends show up here once you're connected." : "Pick a player name to add friends. Your friends add you with it too."));
      return;
    }
    page.appendChild(el("p", "mp-note", "Tell your friends your player name so they can add you."));

    // ---- add a friend by their player name
    const form = el("form", "mp-add");
    const input = el("input") as HTMLInputElement;
    input.type = "text";
    input.maxLength = 16;
    input.placeholder = "Friend's player name";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.value = this.addValue;
    input.addEventListener("keydown", (e) => e.stopPropagation()); // typing must not trigger game shortcuts
    input.addEventListener("input", () => (this.addValue = input.value));
    const add = el("button", "btn primary");
    add.type = "submit";
    add.innerHTML = iconText("players", this.adding ? "Adding…" : "Add friend");
    add.disabled = this.adding;
    form.append(input, add);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.addFriend(input.value);
    });
    page.appendChild(form);
    if (this.addMsg) page.appendChild(el("p", "mp-add-msg" + (this.addMsg.bad ? " bad" : ""), this.addMsg.text));

    // ---- players who added you (and you haven't added back)
    if (this.addedYou.length) {
      page.appendChild(el("h3", "mp-h", "Added you"));
      const rows = el("div", "mp-rows");
      for (const p of this.addedYou) {
        const back = el("button", "btn primary mp-addback");
        back.innerHTML = iconText("players", "Add back");
        back.addEventListener("click", (e) => {
          e.stopPropagation();
          void this.addFriend(p.name);
        });
        rows.appendChild(this.playerRow(p, back));
      }
      page.appendChild(rows);
    }

    // ---- your friends
    const h = el("div", "mp-list-head");
    h.appendChild(el("h3", "mp-h", this.friends?.length ? `Friends (${this.friends.length})` : "Friends"));
    const refresh = el("button", "btn ghost");
    refresh.innerHTML = iconText("rotateCw", "Refresh");
    refresh.addEventListener("click", () => {
      sound.click();
      void this.loadFriends();
      void this.mp.refreshOffers().catch(() => {});
    });
    h.appendChild(refresh);
    page.appendChild(h);
    const rows = el("div", "mp-rows");
    page.appendChild(rows);
    if (this.loading && !this.friends) return void rows.appendChild(el("p", "mp-note", "Waking up the server… this can take up to a minute the first time."));
    if (this.listError) return void rows.appendChild(el("p", "mp-note warn", this.listError));
    if (!this.friends?.length) return void rows.appendChild(el("p", "mp-note", "No friends yet. Ask a friend for their player name and add it above."));
    for (const p of this.friends) rows.appendChild(this.playerRow(p));
  }

  private renderOffers(page: HTMLElement) {
    const incoming = this.mp.incoming;
    const outgoing = this.mp.offers.filter((o) => o.mine === "from" && o.status === "pending");
    if (incoming.length) {
      page.appendChild(el("h3", "mp-h", incoming.length === 1 ? "An offer for you" : `${incoming.length} offers for you`));
      for (const o of incoming) page.appendChild(this.offerCard(o));
    }
    if (outgoing.length) {
      page.appendChild(el("h3", "mp-h", "Waiting for an answer"));
      for (const o of outgoing) page.appendChild(this.offerCard(o));
    }
    if (!incoming.length && !outgoing.length) page.appendChild(el("p", "mp-note", "No offers right now. Open a friend to give, sell or trade them a pet."));
  }

  /** one player: their initial, name, tanks and pets, and whether they're online (tap to see their tanks) */
  private playerRow(p: PlayerInfo, extra?: HTMLElement) {
    const b = el("div", "mp-row");
    b.setAttribute("role", "button");
    b.tabIndex = 0;
    b.innerHTML = `<span class="mp-avatar"></span><span class="mp-row-main"><b></b><small></small></span><span class="mp-seen"></span>`;
    b.querySelector(".mp-avatar")!.textContent = p.name.slice(0, 1).toUpperCase();
    b.querySelector("b")!.textContent = p.name;
    b.querySelector("small")!.textContent = `${p.tanks} ${p.tanks === 1 ? "tank" : "tanks"} · ${p.pets} ${p.pets === 1 ? "pet" : "pets"}`;
    const seen = b.querySelector<HTMLElement>(".mp-seen")!;
    seen.textContent = seenText(p.lastSeen, p.online);
    seen.classList.toggle("on", p.online);
    if (extra) b.appendChild(extra);
    b.addEventListener("click", () => void this.openPlayer(p));
    b.addEventListener("keydown", (e) => {
      if (e.target === b && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        void this.openPlayer(p);
      }
    });
    return b;
  }

  private async addFriend(raw: string) {
    if (this.adding) return;
    const name = raw.replace(/\s+/g, " ").trim();
    const bad = name ? nameProblem(name) : "Type your friend's player name";
    if (bad) {
      this.addMsg = { text: bad, bad: true };
      return this.render();
    }
    sound.click();
    this.adding = true;
    this.render();
    try {
      const p = await this.mp.addFriend(name);
      this.addMsg = { text: `${p.name} is your friend now! Tap them to see their tanks.`, bad: false };
      this.addValue = "";
      this.friends = [p, ...(this.friends ?? []).filter((f) => f.id !== p.id)];
      this.addedYou = this.addedYou.filter((f) => f.id !== p.id);
      this.mp.addedYou = this.addedYou.length;
      sound.welcome();
    } catch (e) {
      this.addMsg = { text: e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : "Something went wrong", bad: true };
    }
    this.adding = false;
    this.refreshButton();
    if (this.view.kind === "tabs" || this.view.kind === "player") this.render();
  }

  private removeFriend(p: { id: string; name: string }) {
    popup({
      title: `Remove ${p.name}?`,
      text: `${p.name} leaves your friends list. You can add them again any time with their player name.`,
      ok: "Remove",
      onOk: async () => {
        try {
          await this.mp.removeFriend(p.id);
        } catch (e) {
          return e instanceof ApiError ? (e.status === 0 ? "Can't reach the server right now" : e.message) : "Something went wrong";
        }
        this.friends = (this.friends ?? []).filter((f) => f.id !== p.id);
        this.view = { kind: "tabs" };
        this.render();
        void this.loadFriends(); // if they added you too, they move to "Added you"
        return null;
      },
    });
  }

  private petImg(p: { species: string; variant?: string; seed?: number }) {
    const img = el("img") as HTMLImageElement;
    img.alt = "";
    if (known(p.species)) img.src = fishThumb(this.host.renderer, p.species, p.variant, false, p.seed);
    return img;
  }

  private offerCard(o: Offer) {
    const card = el("div", "mp-offer");
    const pics = el("div", "mp-offer-pics");
    pics.appendChild(this.petImg(o.pet));
    if (o.kind === "trade" && o.want) {
      pics.insertAdjacentHTML("beforeend", icon("swap"));
      pics.appendChild(this.petImg(o.want));
    } else if (o.kind === "sale") {
      pics.insertAdjacentHTML("beforeend", icon("swap"));
      pics.appendChild(el("span", "mp-price", "$" + fmtMoney(o.price ?? 0)));
    } else pics.insertAdjacentHTML("beforeend", icon("gift"));
    card.appendChild(pics);
    const pet = `${o.pet.name} the ${petLabel(o.pet)}`;
    const want = o.want ? `${o.want.name} the ${petLabel(o.want)}` : "";
    const price = "$" + fmtMoney(o.price ?? 0);
    const text =
      o.mine === "to"
        ? o.kind === "gift"
          ? `${o.from.name} wants to give you ${pet}.`
          : o.kind === "sale"
            ? `${o.from.name} wants to sell you ${pet} for ${price}.`
            : `${o.from.name} offers ${pet} for your ${want}.`
        : o.kind === "gift"
          ? `${pet} is waiting for ${o.to.name} to say yes.`
          : o.kind === "sale"
            ? `${pet} is for sale to ${o.to.name} for ${price}: waiting for an answer.`
            : `Your ${pet} for ${o.to.name}'s ${want}: waiting for an answer.`;
    card.appendChild(el("p", "", text));
    const actions = el("div", "mp-offer-actions");
    const btn = (label: string, ic: IconName, cls: string, run: () => Promise<string | null>) => {
      const b = el("button", "btn " + cls);
      b.innerHTML = iconText(ic, label);
      b.addEventListener("click", async () => {
        sound.click();
        actions.querySelectorAll("button").forEach((x) => (x.disabled = true));
        const err = await run();
        if (err) {
          this.host.toast(err, "warning");
          actions.querySelectorAll("button").forEach((x) => (x.disabled = false));
        }
        this.render();
      });
      actions.appendChild(b);
    };
    if (o.mine === "to") {
      btn("No thanks", "close", "ghost", () => this.mp.decline(o));
      if (o.kind === "sale") btn(`Buy ${price}`, "money", "primary", () => this.mp.accept(o));
      else btn(o.kind === "gift" ? "Accept" : "Trade", o.kind === "gift" ? "gift" : "swap", "primary", () => this.mp.accept(o));
    } else btn("Take back", "rotateCcw", "ghost", () => this.mp.cancel(o));
    card.appendChild(actions);
    return card;
  }

  private renderPlayer(body: HTMLElement) {
    const back = el("button", "btn ghost mp-back");
    back.innerHTML = CHEV;
    back.append("Friends");
    back.addEventListener("click", () => {
      sound.click();
      this.view = { kind: "tabs" };
      this.render();
      void this.loadFriends(); // their tank and pet counts may have changed
    });
    body.appendChild(back);
    const p = this.player;
    if (!p) return void body.appendChild(el("p", "mp-note" + (this.playerError ? " warn" : ""), this.playerError ?? "Loading their tanks…"));
    const seen = el("p", "mp-note", seenText(p.lastSeen, p.online));
    body.appendChild(seen);
    if (!p.tanks.length) {
      body.appendChild(el("p", "mp-note", `${p.name} hasn't shared a tank yet.`));
      return this.friendButton(body, p);
    }
    p.tanks.forEach((t, i) => body.appendChild(this.tankCard(p, t, i)));
    if (this.mp.profile) {
      body.appendChild(this.sendButtons(p));
    }
    this.friendButton(body, p);
  }

  /** at the bottom of a player's page: remove them from your friends, or add them (someone who added you) */
  private friendButton(body: HTMLElement, p: { id: string; name: string }) {
    if (!this.mp.profile) return;
    const isFriend = !!this.friends?.some((f) => f.id === p.id);
    const b = el("button", "btn big mp-friend " + (isFriend ? "ghost" : "primary"));
    b.innerHTML = iconText(isFriend ? "close" : "players", isFriend ? `Remove ${p.name} from friends` : `Add ${p.name} as a friend`);
    b.addEventListener("click", () => (isFriend ? this.removeFriend(p) : void this.addFriend(p.name)));
    body.appendChild(b);
  }

  private tankCard(p: VisitedPlayer, t: TankSave, i: number) {
    const size = TANK_SIZES[t.tank];
    const alive = t.fish.filter((f) => !f.dead);
    const card = el("div", "tank-card go");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.innerHTML = `<img alt=""><div class="tc-main"><h3><span></span></h3><small class="tc-size"></small><small class="tc-pets"></small><div class="mp-strip"></div></div><span class="tc-here mp-visit"></span>`;
    (card.querySelector("img") as HTMLImageElement).src = itemThumb(this.host.renderer, TANK_THUMB[t.tank]);
    card.querySelector("h3 span")!.textContent = t.name;
    card.querySelector(".tc-size")!.textContent = size.name;
    card.querySelector(".tc-pets")!.textContent = `${alive.length} ${alive.length === 1 ? "pet" : "pets"}`;
    const strip = card.querySelector(".mp-strip")!;
    for (const f of alive.slice(0, 6)) strip.appendChild(this.petImg(f));
    card.querySelector(".mp-visit")!.innerHTML = iconText("look", "Visit");
    const go = () => {
      sound.click();
      this.panels.close();
      this.host.visit(p, i);
    };
    card.addEventListener("click", go);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        go();
      }
    });
    return card;
  }

  private renderVisitPets(body: HTMLElement) {
    const v = this.host.visiting();
    if (!v) return;
    const t = v.player.tanks[v.tank];
    const pets = t.fish.filter((f) => !f.dead);
    if (this.mp.profile) {
      body.appendChild(this.sendButtons(v.player));
    } else body.appendChild(el("p", "mp-note", "Pick a player name (Friends button) to send gifts, sales and trades."));
    if (!pets.length) return void body.appendChild(el("p", "mp-note", "No pets in this tank."));
    body.appendChild(el("p", "mp-note", `Like one of ${v.player.name}'s pets? Offer one of yours for it.`));
    for (const f of pets) {
      const row = el("div", "mp-pet");
      row.appendChild(this.petImg(f));
      const main = el("div", "mp-pet-main");
      main.appendChild(el("b", "", f.name));
      main.appendChild(el("small", "", (f.grow !== undefined && f.grow < 1 ? "Baby " : "") + petLabel(f)));
      row.appendChild(main);
      if (this.mp.profile) {
        const b = el("button", "btn primary");
        b.innerHTML = iconText("swap", "Trade");
        b.addEventListener("click", () => this.trade(v.player, f));
        row.appendChild(b);
      }
      body.appendChild(row);
    }
  }

  /** Give and Sell, side by side */
  private sendButtons(to: VisitedPlayer) {
    const row = el("div", "mp-send");
    const g = el("button", "btn big mp-gift");
    g.innerHTML = iconText("gift", "Give a pet");
    g.addEventListener("click", () => this.gift(to));
    const s = el("button", "btn big mp-sell");
    s.innerHTML = iconText("money", "Sell a pet");
    s.addEventListener("click", () => this.sell(to));
    row.append(g, s);
    return row;
  }

  // ---- gifts, sales and trades -----------------------------------------------------------------------------------
  private sell(to: VisitedPlayer) {
    sound.click();
    this.pickMyPet(`Sell ${to.name} a pet`, `Which pet do you want to sell to ${to.name}?`, (mine) => {
      const suggest = known(mine.species) ? SPECIES[mine.species].price : 100;
      popup({
        title: `Sell ${mine.name}?`,
        text: `Set a price for ${mine.name} the ${petLabel(mine)} (the store price is $${fmtMoney(suggest)}). If ${to.name} buys, you get the money; until then ${mine.name} waits at the pet post office (you can take the offer back).`,
        ok: "Offer to sell",
        input: fmtMoney(suggest),
        inputMode: "decimal",
        onOk: async (v) => {
          const n = Number(v.replace(/[$,\s]/g, ""));
          if (!Number.isFinite(n) || n <= 0) return "Type a price, like 4.50";
          const cents = Math.round(n * 100);
          if (cents < 1 || cents > 999_999) return "Prices go from $0.01 to $9,999.99";
          const err = await this.mp.send(to, mine, undefined, cents);
          if (err) return err;
          this.host.toast(`${mine.name} is offered to ${to.name} for $${fmtMoney(cents)}`, "money");
          this.render();
          return null;
        },
      });
    });
  }

  private gift(to: VisitedPlayer) {
    sound.click();
    this.pickMyPet(`Give ${to.name} a pet`, `Who should go and live with ${to.name}?`, (mine) => {
      popup({
        title: `Give ${mine.name} away?`,
        text: `${mine.name} the ${petLabel(mine)} goes to ${to.name}. Until ${to.name} says yes, ${mine.name} waits at the pet post office (you can take the gift back).`,
        ok: "Send gift",
        onOk: async () => {
          const err = await this.mp.send(to, mine);
          if (err) return err;
          sound.welcome();
          this.host.toast(`${mine.name} is on the way to ${to.name}!`, "gift");
          this.render();
          return null;
        },
      });
    });
  }

  private trade(to: VisitedPlayer, theirs: FishSave) {
    sound.click();
    this.pickMyPet(`Trade for ${theirs.name}`, `Which of your pets do you offer ${to.name} for ${theirs.name} the ${petLabel(theirs)}?`, (mine) => {
      popup({
        title: "Offer a trade?",
        text: `${to.name} gets ${mine.name} the ${petLabel(mine)} and you get ${theirs.name} the ${petLabel(theirs)}, if ${to.name} says yes. ${mine.name} waits at the pet post office until then.`,
        ok: "Send offer",
        onOk: async () => {
          const err = await this.mp.send(to, mine, theirs);
          if (err) return err;
          this.host.toast(`Trade offer sent to ${to.name}!`, "swap");
          this.render();
          return null;
        },
      });
    });
  }

  /** a list of your living pets, each with its picture; calls onPick with the chosen one */
  private pickMyPet(title: string, text: string, onPick: (p: PetRef) => void) {
    const mine = this.host.myPets();
    const wrap = el("div");
    wrap.id = "confirmPopup";
    wrap.innerHTML = `<div class="pill mp-pick"><h2></h2><p></p><div class="choices"></div><div class="actions"><button class="btn">Cancel</button></div></div>`;
    wrap.querySelector("h2")!.textContent = title;
    wrap.querySelector("p")!.textContent = mine.length ? text : "You have no pets to send right now.";
    const list = wrap.querySelector(".choices")!;
    const close = () => wrap.remove();
    for (const { pet, tank } of mine) {
      const b = el("button", "btn choice mp-choice");
      b.appendChild(this.petImg(pet));
      const m = el("span", "mp-pet-main");
      m.appendChild(el("b", "", pet.name));
      m.appendChild(el("small", "", `${petLabel(pet)} · ${tank}`));
      b.appendChild(m);
      b.addEventListener("click", () => {
        close();
        onPick({ id: pet.id, species: pet.species, name: pet.name, variant: pet.variant, seed: pet.seed, grow: pet.grow });
      });
      list.appendChild(b);
    }
    wrap.querySelector(".actions button")!.addEventListener("click", close);
    wrap.addEventListener("click", (e) => e.target === wrap && close());
    $("app").appendChild(wrap);
  }

  // ---- your name ------------------------------------------------------------------------------------------------
  /** ask for a player name: at the first start (`first`), or to pick / change it from the Players sheet */
  askName(first: boolean) {
    const current = this.mp.name ?? "";
    popup({
      title: first ? "Welcome to Splashscreen!" : current ? "Your player name" : "Pick a player name",
      text: first
        ? "What's your player name? Other players see it when they visit your tanks, and you can send each other pets."
        : "Other players see this name when they visit your tanks.",
      input: current,
      cancel: first ? "Later" : "Cancel",
      ok: first ? "Let's go" : "Save",
      onCancel: first ? () => this.mp.skip() : undefined,
      onOk: async (raw) => {
        const bad = nameProblem(raw);
        if (bad) return bad;
        try {
          if (this.mp.profile) await this.mp.rename(raw);
          else await this.mp.register(raw);
          this.host.toast(`Hi ${this.mp.name}!`, "wave");
        } catch (e) {
          if (!(e instanceof ApiError) || e.status !== 0) return e instanceof Error ? e.message : "Something went wrong";
          if (this.mp.profile) return "Can't reach the server right now. Try again in a bit.";
          // no server right now: keep the name and sign up as soon as it answers
          this.mp.queueName(raw);
          this.host.toast(`Hi ${this.mp.name}! You'll show up for other players once the game can reach the server.`, "wave");
        }
        if (this.panels.isShown("playersPanel")) {
          if (this.view.kind === "tabs" && !this.friends) void this.loadFriends();
          this.render();
        }
        return null;
      },
    });
  }
}

/**
 * A small in-game popup whose OK runs an async action: the buttons wait while it runs, and an error message it
 * returns is shown in the popup instead of closing it. With `input`, a text field (max 16 characters) is shown.
 */
function popup(o: { title: string; text: string; ok: string; cancel?: string; input?: string; inputMode?: string; onOk: (value: string) => Promise<string | null>; onCancel?: () => void }) {
  const wrap = el("div");
  wrap.id = "confirmPopup";
  wrap.innerHTML = `<div class="pill"><h2></h2><p></p>${o.input !== undefined ? '<input type="text" maxlength="16" autocomplete="off" spellcheck="false" autocapitalize="words">' : ""}<p class="mp-err" hidden></p><div class="actions"><button class="btn"></button><button class="btn primary"></button></div></div>`;
  wrap.querySelector("h2")!.textContent = o.title;
  wrap.querySelector("p")!.textContent = o.text;
  const field = wrap.querySelector<HTMLInputElement>("input");
  if (field) {
    field.value = o.input!;
    if (o.inputMode) field.inputMode = o.inputMode;
  }
  const errEl = wrap.querySelector<HTMLElement>(".mp-err")!;
  const [cancel, ok] = wrap.querySelectorAll<HTMLButtonElement>(".actions button");
  cancel.textContent = o.cancel ?? "Cancel";
  ok.textContent = o.ok;
  const close = () => wrap.remove();
  const dismiss = () => {
    if (ok.disabled) return;
    close();
    o.onCancel?.();
  };
  const accept = async () => {
    if (ok.disabled) return;
    const v = field ? field.value.trim().slice(0, 16) : "";
    if (field && !v) return field.focus();
    ok.disabled = cancel.disabled = true;
    const label = ok.textContent;
    ok.textContent = "…";
    const err = await o.onOk(v);
    if (!err) return close();
    ok.disabled = cancel.disabled = false;
    ok.textContent = label;
    errEl.hidden = false;
    errEl.textContent = err;
    field?.focus();
  };
  cancel.addEventListener("click", dismiss);
  field?.addEventListener("input", () => (errEl.hidden = true)); // the last error was about the old text
  wrap.addEventListener("click", (e) => e.target === wrap && dismiss());
  ok.addEventListener("click", () => void accept());
  field?.addEventListener("keydown", (e) => {
    e.stopPropagation(); // typing must not trigger game shortcuts
    if (e.key === "Enter") void accept();
    if (e.key === "Escape") dismiss();
  });
  $("app").appendChild(wrap);
  if (field) {
    field.focus();
    field.select();
  }
}
