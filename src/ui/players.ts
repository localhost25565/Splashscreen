// Multiplayer UI: the name prompt, the Players sheet (offers, everyone's tanks), the visit HUD and pet pickers.
// The networking and the gift / trade steps live in net/multiplayer.ts; visiting a tank is done by main.ts.
import type { WebGLRenderer } from "three";
import { SPECIES, TANK_SIZES, type SpeciesId } from "../config";
import type { FishSave, TankSave } from "../save";
import { ApiError } from "../net/api";
import { nameProblem, petLabel, type Multiplayer, type Offer, type PetRef, type PlayerInfo, type VisitedPlayer } from "../net/multiplayer";
import { $ } from "./hud";
import { icon, iconText, type IconName } from "./icons";
import { fishThumb, itemThumb } from "./thumbs";
import type { Panels } from "./panels";
import { sound } from "../audio";

export interface PlayersHost {
  renderer: WebGLRenderer;
  /** your living pets in all your tanks (also while visiting someone else) */
  myPets(): { pet: FishSave; tank: string }[];
  /** the tank you're visiting, if any */
  visiting(): { player: VisitedPlayer; tank: number } | null;
  visit(player: VisitedPlayer, tank: number): void;
  leaveVisit(): void;
  /** the Players button may be used now (not shopping, swimming or switching tanks) */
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

function seenText(iso: string, online: boolean) {
  if (online) return "Online";
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `Seen ${min} min ago`;
  if (min < 60 * 24) return `Seen ${Math.floor(min / 60)} h ago`;
  return `Seen ${Math.floor(min / 1440)} d ago`;
}

type View = { kind: "list" } | { kind: "player"; id: string; name: string } | { kind: "visitPets" };

export class PlayersUi {
  private view: View = { kind: "list" };
  private list: PlayerInfo[] | null = null;
  private listError: string | null = null;
  private filter = "";
  private player: VisitedPlayer | null = null;
  private loading = false;

  constructor(private mp: Multiplayer, private panels: Panels, private host: PlayersHost) {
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

  /** the Players button shows while the server can be reached; its badge counts offers waiting for your answer */
  refreshButton() {
    $("btnPlayers").classList.toggle("hidden", !this.mp.online);
    const n = this.mp.incoming.length;
    const badge = $("playersBadge");
    badge.textContent = n > 9 ? "9+" : String(n);
    badge.classList.toggle("hidden", !n);
    if (this.panels.isShown("playersPanel") && this.view.kind === "list") this.render();
  }

  open() {
    this.view = { kind: "list" };
    this.panels.openSheet("playersPanel");
    if (!this.mp.profile && !this.mp.pendingName) {
      this.render();
      return this.askName(false);
    }
    void this.loadList();
    void this.mp.refreshOffers().catch(() => {});
  }

  private async loadList() {
    this.loading = true;
    this.listError = null;
    this.render();
    try {
      this.list = await this.mp.players();
    } catch (e) {
      this.listError = e instanceof ApiError ? e.message : "Can't reach the server";
    }
    this.loading = false;
    if (this.view.kind === "list") this.render();
  }

  private async openPlayer(p: { id: string; name: string }) {
    sound.click();
    this.view = { kind: "player", id: p.id, name: p.name };
    this.player = null;
    this.loading = true;
    this.listError = null;
    this.render();
    try {
      this.player = await this.mp.player(p.id);
    } catch (e) {
      this.listError = e instanceof ApiError ? e.message : "Can't reach the server";
    }
    this.loading = false;
    if (this.view.kind === "player" && this.view.id === p.id) this.render();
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
    const head = $("playersTitle");
    if (this.view.kind === "list") {
      head.textContent = "Players";
      this.renderList(body);
    } else if (this.view.kind === "player") {
      head.textContent = this.view.name;
      this.renderPlayer(body);
    } else {
      const v = this.host.visiting();
      head.textContent = v ? `${v.player.name}'s pets` : "Pets";
      this.renderVisitPets(body);
    }
  }

  private renderList(body: HTMLElement) {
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
    body.appendChild(me);
    if (this.mp.nameIssue) body.appendChild(el("p", "mp-note warn", this.mp.nameIssue));
    else if (!this.mp.profile && this.mp.pendingName) body.appendChild(el("p", "mp-note", "Signing you in… you can visit tanks in the meantime."));

    // ---- offers: waiting for you, then waiting for others
    const incoming = this.mp.incoming;
    const outgoing = this.mp.offers.filter((o) => o.mine === "from" && o.status === "pending");
    if (incoming.length) {
      body.appendChild(el("h3", "mp-h", incoming.length === 1 ? "An offer for you" : `${incoming.length} offers for you`));
      for (const o of incoming) body.appendChild(this.offerCard(o));
    }
    if (outgoing.length) {
      body.appendChild(el("h3", "mp-h", "Waiting for an answer"));
      for (const o of outgoing) body.appendChild(this.offerCard(o));
    }

    // ---- everyone else
    const h = el("div", "mp-list-head");
    h.innerHTML = `<h3 class="mp-h">Players</h3>`;
    const refresh = el("button", "btn ghost");
    refresh.innerHTML = iconText("rotateCw", "Refresh");
    refresh.addEventListener("click", () => {
      sound.click();
      void this.loadList();
      void this.mp.refreshOffers().catch(() => {});
    });
    h.appendChild(refresh);
    body.appendChild(h);
    if (this.list && this.list.length > 6) {
      const search = el("input", "mp-search") as HTMLInputElement;
      search.type = "search";
      search.placeholder = "Find a player";
      search.value = this.filter;
      search.addEventListener("keydown", (e) => e.stopPropagation());
      search.addEventListener("input", () => {
        this.filter = search.value;
        this.fillRows(rows);
      });
      body.appendChild(search);
    }
    const rows = el("div", "mp-rows");
    body.appendChild(rows);
    this.fillRows(rows);
  }

  private fillRows(rows: HTMLElement) {
    rows.innerHTML = "";
    if (this.loading && !this.list) return void rows.appendChild(el("p", "mp-note", "Waking up the server… this can take up to a minute the first time."));
    if (this.listError) return void rows.appendChild(el("p", "mp-note warn", this.listError));
    const f = this.filter.trim().toLowerCase();
    const list = (this.list ?? []).filter((p) => !f || p.name.toLowerCase().includes(f));
    if (!list.length) return void rows.appendChild(el("p", "mp-note", f ? "Nobody by that name." : "No other players yet. Tell a friend!"));
    for (const p of list) {
      const b = el("button", "mp-row");
      b.innerHTML = `<span class="mp-avatar"></span><span class="mp-row-main"><b></b><small></small></span><span class="mp-seen"></span>`;
      b.querySelector(".mp-avatar")!.textContent = p.name.slice(0, 1).toUpperCase();
      b.querySelector("b")!.textContent = p.name;
      b.querySelector("small")!.textContent = `${p.tanks} ${p.tanks === 1 ? "tank" : "tanks"} · ${p.pets} ${p.pets === 1 ? "pet" : "pets"}`;
      const seen = b.querySelector<HTMLElement>(".mp-seen")!;
      seen.textContent = seenText(p.lastSeen, p.online);
      seen.classList.toggle("on", p.online);
      b.addEventListener("click", () => void this.openPlayer(p));
      rows.appendChild(b);
    }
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
    } else pics.insertAdjacentHTML("beforeend", icon("gift"));
    card.appendChild(pics);
    const pet = `${o.pet.name} the ${petLabel(o.pet)}`;
    const want = o.want ? `${o.want.name} the ${petLabel(o.want)}` : "";
    const text =
      o.mine === "to"
        ? o.kind === "gift"
          ? `${o.from.name} wants to give you ${pet}.`
          : `${o.from.name} offers ${pet} for your ${want}.`
        : o.kind === "gift"
          ? `${pet} is waiting for ${o.to.name} to say yes.`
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
      btn(o.kind === "gift" ? "Accept" : "Trade", o.kind === "gift" ? "gift" : "swap", "primary", () => this.mp.accept(o));
    } else btn("Take back", "rotateCcw", "ghost", () => this.mp.cancel(o));
    card.appendChild(actions);
    return card;
  }

  private renderPlayer(body: HTMLElement) {
    const back = el("button", "btn ghost mp-back");
    back.innerHTML = `<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5.5l-6.5 6.5 6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    back.append("All players");
    back.addEventListener("click", () => {
      sound.click();
      this.view = { kind: "list" };
      this.render();
    });
    body.appendChild(back);
    const p = this.player;
    if (!p) return void body.appendChild(el("p", "mp-note" + (this.listError ? " warn" : ""), this.listError ?? "Loading their tanks…"));
    const seen = el("p", "mp-note", seenText(p.lastSeen, p.online));
    body.appendChild(seen);
    if (!p.tanks.length) return void body.appendChild(el("p", "mp-note", `${p.name} hasn't shared a tank yet.`));
    p.tanks.forEach((t, i) => body.appendChild(this.tankCard(p, t, i)));
    if (this.mp.profile) {
      const g = el("button", "btn big mp-gift");
      g.innerHTML = iconText("gift", `Give ${p.name} one of your pets`);
      g.addEventListener("click", () => this.gift(p));
      body.appendChild(g);
    }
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
      const g = el("button", "btn big mp-gift");
      g.innerHTML = iconText("gift", `Give ${v.player.name} one of your pets`);
      g.addEventListener("click", () => this.gift(v.player));
      body.appendChild(g);
    } else body.appendChild(el("p", "mp-note", "Pick a player name (Players button) to send gifts and trades."));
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

  // ---- gifts and trades -----------------------------------------------------------------------------------------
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
          if (this.view.kind === "list" && !this.list) void this.loadList();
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
function popup(o: { title: string; text: string; ok: string; cancel?: string; input?: string; onOk: (value: string) => Promise<string | null>; onCancel?: () => void }) {
  const wrap = el("div");
  wrap.id = "confirmPopup";
  wrap.innerHTML = `<div class="pill"><h2></h2><p></p>${o.input !== undefined ? '<input type="text" maxlength="16" autocomplete="off" spellcheck="false" autocapitalize="words">' : ""}<p class="mp-err" hidden></p><div class="actions"><button class="btn"></button><button class="btn primary"></button></div></div>`;
  wrap.querySelector("h2")!.textContent = o.title;
  wrap.querySelector("p")!.textContent = o.text;
  const field = wrap.querySelector<HTMLInputElement>("input");
  if (field) field.value = o.input!;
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
