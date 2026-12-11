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
- **Sync now** (Settings → Online) sends your tanks and fetches your offers straight away, instead of waiting for
  the next check-in, and shows when the last sync was.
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

## How it works

| Part | Where |
| --- | --- |
| Server: names, tank copies, offers | `server/index.ts` (routes), `server/db.ts` (Postgres tables) |
| Game side: sign-up, check-ins, uploads, offers | `src/net/multiplayer.ts`, `src/net/api.ts` |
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
| GET 🔑 | `/api/offers?sales=1` | your open offers and finished ones your game hasn't settled, plus `addedYou` (how many added you). Without `sales=1` (a game from before sales) sales sent to you are left out |
| POST 🔑 | `/api/offers` | `{ id, to, kind: "gift" \| "sale" \| "trade", pet, wantId?, price? }` (`to` must be on your friends list; `price` in cents) |
| POST 🔑 | `/api/offers/:id/accept` | recipient, `{ sales: true }`; a trade also sends `pet`, the pet they asked for |
| POST 🔑 | `/api/offers/:id/decline` · `/cancel` · `/settle` | recipient says no · sender takes it back · your game applied the outcome |

## Hosting the server on Render

The server is API only (the game itself stays on Netlify) and is plain Bun with Bun's built-in Postgres client, so
it has no npm packages and its Docker image holds just `server/`.

1. Push the repository to GitHub, then in Render: **New → Blueprint**, pick the repository. `render.yaml` creates
   the web service `splashscreen` (Docker, from `Dockerfile`) and the Postgres database `splashscreen-db`, and
   wires `DATABASE_URL`. The tables are created on the first start. Check it:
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
