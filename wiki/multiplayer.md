# Multiplayer: visiting tanks, gifts and trades

[← Wiki index](README.md)

The game is still a local game first: your save stays on your device and everything works offline. When the
multiplayer server can be reached, you can also add friends, look at their tanks and send each other pets.

## Playing

- **Your player name.** At the very first start the game asks for a name (3 to 16 letters, numbers, spaces, dots,
  dashes or underscores; no two players share one). **Later** plays on without one; the Friends sheet asks again.
  Without a connection the name is kept and you're signed up as soon as the server answers. Rename yourself from the
  Friends sheet. Your player name is also how friends find you, so tell them what it is.
- **The Friends button** (two people, beside My Tanks) shows while the game can reach the server. Its red badge
  counts gifts and trades waiting for your answer plus players who added you. It opens the **Friends** sheet, with
  two tabs:
  - **Friends**: you, an **Add friend** box (type a friend's exact player name; capitals don't matter), the players
    who **added you** that you haven't added back (**Add back**), and your friends with their number of tanks and
    pets and whether they're online (the game checked in within the last 3 minutes). Up to 200 friends.
  - **Offers**: the gifts, sales and trades for you, and the ones you sent that are still waiting. The sheet opens on
    this tab when an offer is waiting.
- **Friends are one-way**, like following: adding someone puts them on your list and shows you on their "Added you"
  list until they add you back. There is no list of everyone: you can only see the tanks of your friends and of
  players who added you, and only send offers to your friends. **Remove from
  friends** is at the bottom of a friend's page.
- **Hiding a tank.** In My Tanks, each tank has a **Friends can see it** / **Hidden from friends** switch. A hidden
  tank is never uploaded (the server drops its copy at the next upload, which happens straight away), so friends
  can't see or visit it, ask for its pets in a trade, or count its pets. Gifts you accept can still land in it.
- **Sync now** (Settings → Online) sends your tanks and your cloud save and fetches your offers straight away,
  instead of waiting for the next check-in, and shows when the last sync was.
- **Same game on all your devices** (Settings → Online): see [Cloud save](#cloud-save-the-same-game-on-all-your-devices).
- **Visiting.** Tap a friend to see their tanks, then a tank to visit it. A visit shows their tank exactly as they
  last left it (pets, plants, decor, gear, water, light, background and substrate), in its own size. Only two things
  work there: **looking around** (drag, pinch or wheel) and **swimming as one of their pets** in 3D (tap it). The
  arrows at the top go through their other tanks, **✕** (or `Esc`) brings you home.
  Nothing in their tank changes while you visit: their pets don't get hungry, nothing is eaten or dug up, and
  no money is earned. Your own tank waits for you like a paused game (no time away is counted for it).
- **Gifts.** **Give a pet** (on a visit, or on a friend's page) lets you pick one of your living pets from any of
  your tanks. It leaves your tank at once and waits "at the pet post office" until they answer. If they say yes it
  moves into their tank; if they say no, don't answer within 7 days, or you **Take back** the gift, it swims back
  into one of your tanks.
- **Sales.** **Sell a pet** (next to Give) lets you pick one of your pets and set a price (it suggests the store
  price; $0.01 to $9,999.99). The pet waits at the post office as with a gift. If they **Buy**, the price leaves
  their money and is added to yours at your next check-in; if they say no, don't answer in time, or you take the
  offer back, the pet comes home. The buyer pays the moment they tap Buy (and gets it back if that fails), so the
  money can't be spent twice while the answer is on its way.
- **Trades.** On a visit, **Their pets** lists the pets in that tank; **Trade** on one of them lets you offer one of
  yours for it. Your pet waits at the post office as with a gift. If they accept, the two pets swap tanks.
- **Answering.** In the Offers tab, **Accept** / **Buy** / **Trade** or **No thanks**. A gift or a sale needs a
  free spot in one of your tanks (and a sale enough money); a trade needs the pet they asked for to still be in
  your tanks.
- A pet that arrives goes into the tank on screen if it has room, else into the first of your tanks that does
  (else into the tank on screen anyway). It keeps its name, look and stats.
- You can have up to 10 offers waiting at once.

## Cloud save: the same game on all your devices

Your whole saved game can live on the server too, so a phone and a laptop signed in as the same player play one game.

- **Signing a device in.** Make a **transfer code** on a device that has your game (Settings → Transfer code) and type
  it on the new one. It carries the save and your player name, and says which cloud revision that save is, so the new
  device starts in step. After that, no more codes: the devices sync by themselves.
- **On / off.** Settings → Online → **Same game on all your devices**. On by default once you have a player name (there
  is nobody to sync as without one). Off: this device keeps its own game and sends or fetches nothing; switched back
  on, it is treated like a device that played offline (see below).
- **When it syncs.** The game checks the cloud copy when it starts, when you come back to it, and at every check-in
  (each minute). It uploads your save about 10 seconds after you do something (feed, buy, move a pet, …), at each
  check-in while you have changes, when gifts, sales or trades change your tanks, and when the app goes to the
  background or closes. Failures are silent and retried at the next check-in; offline play works as always.
- **Which game wins.** The server keeps one copy per player with a revision number. Each upload says which revision
  it was made from, and the server refuses it (409) if another device uploaded since: one device never silently
  overwrites another. When the cloud copy is newer than the one this device last synced:
  - if this device has nothing of its own since then (you didn't do anything here, and it didn't start from a game it
    played offline), it **loads the newer game** (the page reloads onto it and says "Picked up your game from …");
  - otherwise **it asks**: "Which game do you want?", with each game's money, pets, tanks and when it was played.
    **Use this device** uploads this game over the other one; **Use the other device** loads that one here. Either
    way the one you pick becomes your game everywhere; the other device follows at its next check. **Decide later**
    keeps playing here but uploads nothing until you choose (Settings → Online → **Choose a game** asks again).
  - There is no merging: you always get one whole game, so money and pets can't be doubled. A game the other device
    saved with a newer version than this one can't be loaded here; the question then says to update first.
  - A device that has never synced and already has a game asks the first time too; a device with no game at all just
    takes the cloud one.
- **Gifts, sales and trades stay right.** Every step of an offer is recorded in the save it was applied to (`mpDone`).
  After a device switches to another copy (either answer, or loading a newer game), it asks the server for the
  finished offers of the last 30 days again (`/api/offers?all=1`) and applies the steps that copy hasn't seen: a pet
  sold, given or traded away on one device leaves the kept game too and its money or traded pet arrives, and a pet
  received on the other device isn't lost. The same check stops a pet "at the post office" from being brought home by
  mistake when another device of yours already settled its offer. As a last guard the server refuses to send a pet in
  a new offer if the same pet already left in an accepted one (a device that hasn't caught up yet).
- **What isn't synced.** Sound, music, graphics, haptics, reduce motion, left-handed controls and the server address
  are per device (separate `localStorage` keys), as are the player sign-in and the sync bookkeeping
  (`splashscreen.cloud`: this device's revision, a fingerprint of the save at that revision, a random device id, the
  on/off choice). Hidden tanks are in the cloud save (only you can read it) but still never in the copy friends see.
- **Limits.** Saves up to 1 MB (the transfer code's limit); a bigger one isn't synced and Settings says so.

## How it works

| Part | Where |
| --- | --- |
| Server: names, tank copies, offers | `server/index.ts` (routes), `server/db.ts` (Postgres tables) |
| Game side: sign-up, check-ins, uploads, offers | `src/net/multiplayer.ts`, `src/net/api.ts` |
| Cloud save: revisions, uploads, asking which game to keep | `src/net/cloud.ts`; the question and reload in `src/main.ts`, the Settings row in `src/ui/panels.ts` |
| UI: name prompt, Friends sheet (friends and offers tabs), visit bar, pet pickers | `src/ui/players.ts` |
| Visits (showing their tank, going home) and moving pets in and out of your tanks | `src/main.ts` (multiplayer section) |

- **Identity.** Signing up returns an id and a secret token, kept in `localStorage` (`splashscreen.player`, separate
  from the save, so Start over and Load backup keep your name). The server stores only a hash of the token. If the
  server no longer knows you (its database was reset), the game signs up again under the same name.
- **Check-ins.** Every minute while the game is open it asks the server for its offers (this is also the "online"
  heartbeat). Every 3 minutes, and when the app goes to the background, it uploads a copy of all its tanks if they
  changed. Others see that copy, so a visit shows your tanks as they were a few minutes ago.
- **Moving pets safely.** The save is the truth for your pets, so moving one is done in steps that each game applies
  to its own save exactly once. The steps are keyed by the offer's id and remembered in the save (`mpDone`):
  `sent:<id>` (your offered pet leaves), `done:<id>` (a traded pet or a sale's money arrives, or a declined /
  withdrawn / expired pet comes back), `paid:<id>` (you tapped Buy: the price left your money) and `got:<id>` (an
  accepted pet arrives; for a trade the pet they asked for leaves, for a sale the price is paid unless `paid` already
  did). Then the game
  **settles** the offer so the server stops reporting it. A reply that gets lost or a reload in between can't
  duplicate or lose a pet: the step is simply applied at the next check-in. Offer ids are made by the game, so a
  retried send can't send twice. Pets waiting at the post office are also copied into the save (`mpOut`): if the
  server stops listing such an offer (its database was reset), the pet comes home two minutes after it was sent.
- **Visits** reuse the tank switcher: your game is saved and set aside (`visit.home`), the flat tank fields are
  filled with a cleaned copy of their tank (`visitTank` in `save.ts`, the same sanitising as a loaded save) and the
  scene is rebuilt. While visiting, the simulation, money and tools are off, and `save()` writes your waiting game,
  not the visited tank (so a reload mid-visit comes back to your own tank). Going home puts your game back and
  rebuilds the scene.

### API

All JSON. Calls marked 🔑 need `Authorization: Bearer <token>`.

| Method | Path | |
| --- | --- | --- |
| GET | `/api/health` | the server and database are up |
| POST | `/api/register` | `{ name }` → `{ id, name, token }` (409 if the name is taken) |
| GET / PUT 🔑 | `/api/me` | who you are / `{ name }` to rename |
| PUT 🔑 | `/api/me/tanks` | `{ tanks: TankSave[] }`, up to 10 tanks and 600 kB |
| GET 🔑 | `/api/friends` | `{ friends, addedYou }`: your friends, and players who added you that you haven't added back |
| POST 🔑 | `/api/friends` | `{ name }` → the friend (404 if nobody has that name) |
| DELETE 🔑 | `/api/friends/:id` | remove a friend |
| GET 🔑 | `/api/players/:id` | one player's tanks (only for their friends and players they added) |
| GET 🔑 | `/api/offers?sales=1` | your open offers and finished ones your game hasn't settled, plus `addedYou` (how many added you). Without `sales=1` (a game from before sales) sales sent to you are left out. `&all=1` also lists your finished offers of the last 30 days, settled or not (up to 200; each says `settled` for your side), for a cloud-save catch-up |
| GET 🔑 | `/api/save?have=<rev>` | your cloud save: `{ rev, updatedAt, device, deviceLabel, data }`, without `data` when your game already has that `rev`; `{ rev: 0 }` when there is none. Only your own token reads it (120 a minute) |
| PUT 🔑 | `/api/save` | `{ base, data, device, label }`: the whole save (up to 1 MB) made from revision `base` (0 = none yet) → `{ rev, updatedAt, … }`. 409 with the newer revision's details if the cloud moved on since `base` (30 a minute) |
| POST | `/api/transfer` · `/api/transfer/claim` | park a save and player under a one-time 8-letter code (15 minutes) · fetch it once |
| POST 🔑 | `/api/offers` | `{ id, to, kind: "gift" \| "sale" \| "trade", pet, wantId?, price? }` (`to` must be on your friends list; `price` in cents) |
| POST 🔑 | `/api/offers/:id/accept` | recipient, `{ sales: true }`; a trade also sends `pet`, the pet they asked for |
| POST 🔑 | `/api/offers/:id/decline` · `/cancel` · `/settle` | recipient says no · sender takes it back · your game applied the outcome |

## Hosting the server on Render

The server is API only (the game itself stays on Netlify) and is plain Bun with Bun's built-in Postgres client, so
it has no npm packages and its Docker image holds just `server/`.

1. Push the repository to GitHub, then in Render: **New → Blueprint**, pick the repository. `render.yaml` creates
   the web service `splashscreen` (Docker, from `Dockerfile`) and the Postgres database `splashscreen-db`, and
   wires `DATABASE_URL`. The tables are created on the first start (and new ones, such as `saves` for the cloud
   save, on the first start after an update: redeploy the server when it changes). Check it:
   `https://splashscreen-5tu0.onrender.com/api/health` answers `{"ok":true,…}`.
2. Netlify needs nothing: `netlify.toml` sets `MP_SERVER_URL` = `https://splashscreen-5tu0.onrender.com`, and the
   build bakes that address into the game. If the server ever moves to another address, change it there and redeploy. Without `MP_SERVER_URL` the game plays offline only: no name prompt
   and no Friends button.
3. Optionally set `ALLOWED_ORIGINS` on the Render service to your Netlify address (e.g. `https://your-site.netlify.app`;
   comma-separated for several) instead of `*`, so only your game's pages can call the API from a browser.

GitHub Pages needs nothing either: `.github/workflows/deploy.yml` builds with the same address (a repository variable
`MP_SERVER_URL` replaces it). Both copies of the game share one server, so players on Netlify and on GitHub Pages
see each other. They are separate sites, though: each keeps its own save and player name in the browser, so playing
on both makes two players. If you set `ALLOWED_ORIGINS` on Render, list both, e.g.
`https://your-site.netlify.app,https://you.github.io`.

Render's free plan puts the service to sleep after 15 minutes without visitors; the first call then takes up to a
minute while it wakes, and the game waits for it. Free Render Postgres databases expire after a while (see Render's
current limits): when that happens, players sign up again automatically and upload their tanks again, but open
offers are gone. Pets that were waiting at the post office aren't lost: their sender's game keeps a copy and brings
them home a couple of minutes later.

### Running it locally

```bash
# a Postgres database, e.g. with Docker:
docker run -d --name splash-db -e POSTGRES_PASSWORD=splash -p 5432:5432 postgres:16
DATABASE_URL=postgres://postgres:splash@localhost:5432/postgres bun run server   # → http://localhost:8787
```

The dev server (`bun run dev`) has no API of its own: open it with `?server=http://localhost:8787` once (it's
remembered on that device; `?server=` alone forgets it). The same works for pointing any copy of the game at
another server.
