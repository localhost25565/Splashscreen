// Splashscreen multiplayer server: player names, tank snapshots, and pet gifts / trades between players.
// API only (the game itself is hosted elsewhere, e.g. Netlify, and calls it across origins). Runs on Bun with
// Postgres (DATABASE_URL).
//
//   DATABASE_URL=postgres://… bun server/index.ts
//
// The game itself stays local-first: each client keeps its own save and uploads a copy of its tanks every few
// minutes. Gifts and trades go through the offers table, which both sides poll and settle (see src/net/multiplayer.ts).
import { createHash, randomBytes } from "node:crypto";
import { sql, migrate, OFFER_DAYS, TRANSFER_MINUTES, type OfferRow, type PlayerRow } from "./db";

const PORT = Number(process.env.PORT ?? 8787);
/** comma-separated origins allowed to call the API from a browser ("*" = any; the API uses bearer tokens, not cookies) */
const ORIGINS = (process.env.ALLOWED_ORIGINS ?? "*").split(",").map((s) => s.trim()).filter(Boolean);

/** largest tank upload accepted (all of a player's tanks together) */
const MAX_TANKS_BYTES = 600_000;
const MAX_TANKS = 10;
const MAX_PET_BYTES = 4_000;
/** largest saved game a transfer code can carry */
const MAX_TRANSFER_CHARS = 1_000_000;
/** largest saved game kept for cloud sync (the same as a transfer code carries) */
const MAX_SAVE_CHARS = MAX_TRANSFER_CHARS;
/** finished offers listed again (`/api/offers?all=1`) so a game that took over another device's save can catch up */
const REPLAY_DAYS = 30;
const REPLAY_MAX = 200;
/** transfer code letters: no 0/O, 1/I/L or other look-alikes */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** the frame's picture: a small WebP or JPEG data URL, as the game makes it (src/ui/photo.ts) */
const MAX_PHOTO_CHARS = 40_000;
const PHOTO_URL = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
/** open (unanswered) offers one player may have out at once */
const MAX_OPEN_OFFERS = 10;
/** highest price a pet can be sold for, in cents ($9,999.99) */
const MAX_PRICE = 999_999;
/** most friends one player can have */
const MAX_FRIENDS = 200;
/** most "added you" players listed (and counted for the badge) */
const MAX_ADDED_YOU = 50;
/** a player counts as online when the game checked in this recently */
const ONLINE_MS = 3 * 60_000;

// ---------------------------------------------------------------------------------------------------------------
// helpers
class HttpError extends Error {
  /** `extra` is sent along with the error message (e.g. the newer cloud save's revision on a 409) */
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  const allow = ORIGINS.includes("*") ? "*" : origin && ORIGINS.includes(origin) ? origin : "";
  if (!allow) return {};
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

async function body(req: Request, max = 20_000): Promise<Record<string, any>> {
  const text = await req.text();
  if (text.length > max) throw new HttpError(413, "Too much data");
  try {
    const v = JSON.parse(text || "{}");
    if (!isObj(v)) throw new Error();
    return v;
  } catch {
    throw new HttpError(400, "Bad JSON");
  }
}

/** the player a request's bearer token belongs to (also marks them as seen) */
async function auth(req: Request): Promise<{ id: string; name: string }> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!token || token.length > 200) throw new HttpError(401, "Not signed in");
  const [p] = await sql`update players set last_seen = now() where token_hash = ${hashToken(token)} returning id, name`;
  if (!p) throw new HttpError(401, "Unknown player");
  return p;
}

// ---- simple per-IP rate limits (in memory: fine for one small instance)
const buckets = new Map<string, { n: number; reset: number }>();
function limit(req: Request, key: string, max: number, windowMs: number) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || server.requestIP(req)?.address || "?";
  const k = key + "|" + ip;
  const now = Date.now();
  let b = buckets.get(k);
  if (!b || b.reset < now) buckets.set(k, (b = { n: 0, reset: now + windowMs }));
  if (++b.n > max) throw new HttpError(429, "Slow down a little");
}
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
}, 60_000);

// ---- validation
/** 3–16 letters, digits, spaces, dots, dashes or underscores */
function cleanName(v: unknown): string {
  if (typeof v !== "string") throw new HttpError(400, "Pick a name");
  const name = v.replace(/\s+/g, " ").trim();
  if (name.length < 3 || name.length > 16) throw new HttpError(400, "Names are 3 to 16 characters");
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) throw new HttpError(400, "Use letters, numbers, spaces, dots, dashes or underscores");
  return name;
}

/** a pet as the game saves it; the receiving game sanitises it again before it is used */
function cleanPet(v: unknown): Record<string, unknown> {
  if (!isObj(v)) throw new HttpError(400, "Bad pet");
  if (typeof v.species !== "string" || !/^[a-zA-Z][a-zA-Z0-9]{0,30}$/.test(v.species)) throw new HttpError(400, "Bad pet");
  if (!Number.isInteger(v.id) || typeof v.name !== "string") throw new HttpError(400, "Bad pet");
  if (v.dead === true) throw new HttpError(400, "That pet has passed away");
  if (JSON.stringify(v).length > MAX_PET_BYTES) throw new HttpError(400, "Bad pet");
  return v;
}

/** the pet with this id in a tank snapshot (alive only) */
function findPet(tanks: unknown, id: number): Record<string, any> | null {
  if (!Array.isArray(tanks)) return null;
  for (const t of tanks) if (isObj(t) && Array.isArray(t.fish)) for (const f of t.fish) if (isObj(f) && f.id === id && !f.dead) return f;
  return null;
}

const preview = (f: Record<string, any>) => ({ id: f.id, name: f.name, species: f.species, variant: f.variant, seed: f.seed, grow: f.grow });

function offerOut(o: OfferRow, me: string) {
  const mine = o.from_id === me ? "from" : "to";
  return {
    id: o.id,
    kind: o.kind,
    status: o.status,
    mine,
    from: { id: o.from_id, name: o.from_name },
    to: { id: o.to_id, name: o.to_name },
    pet: o.pet,
    wantId: o.want_id,
    want: o.want_preview,
    wantPet: o.want_pet,
    price: o.price,
    settled: mine === "from" ? o.from_settled : o.to_settled,
    createdAt: o.created_at,
    decidedAt: o.decided_at,
  };
}

async function loadOffer(id: string, me: string): Promise<OfferRow> {
  const [o] = await sql`
    select o.*, f.name as from_name, t.name as to_name from offers o
    join players f on f.id = o.from_id join players t on t.id = o.to_id
    where o.id = ${id}`;
  if (!o || (o.from_id !== me && o.to_id !== me)) throw new HttpError(404, "No such offer");
  return o;
}

function offerId(v: string | undefined): string {
  if (!v || !UUID.test(v)) throw new HttpError(404, "No such offer");
  return v.toLowerCase();
}

// ---------------------------------------------------------------------------------------------------------------
// routes
type Handler = (req: Request, params: Record<string, string>) => Promise<unknown>;
const routes: [string, RegExp, Handler][] = [];
const route = (method: string, path: string, h: Handler) => {
  const re = new RegExp("^" + path.replace(/:(\w+)/g, "(?<$1>[^/]+)") + "$");
  routes.push([method, re, h]);
};

route("GET", "/api/health", async () => {
  await sql`select 1`;
  return { ok: true, time: Date.now() };
});

/** park a saved game under a short one-time code (valid TRANSFER_MINUTES) so another device can load it */
route("POST", "/api/transfer", async (req) => {
  limit(req, "transfer", 10, 3600_000);
  const b = await body(req, MAX_TRANSFER_CHARS + 1000);
  const data = b.data;
  if (typeof data !== "string" || data.length < 2 || data.length > MAX_TRANSFER_CHARS) throw new HttpError(400, "That save is too big to transfer");
  try {
    const parsed = JSON.parse(data);
    if (!isObj(parsed)) throw new Error();
  } catch {
    throw new HttpError(400, "That isn't saved game data");
  }
  await sql`delete from transfers where expires_at < now()`;
  for (let tries = 0; tries < 5; tries++) {
    const bytes = randomBytes(8);
    let code = "";
    for (const x of bytes) code += CODE_CHARS[x % CODE_CHARS.length];
    const r = await sql`insert into transfers (code, data, expires_at) values (${code}, ${data}, now() + ${TRANSFER_MINUTES + " minutes"}::interval) on conflict do nothing returning code`;
    if (r.length) return { code, minutes: TRANSFER_MINUTES };
  }
  throw new HttpError(503, "Try again in a moment");
});

/** hand over the saved game behind a code, once */
route("POST", "/api/transfer/claim", async (req) => {
  limit(req, "claim", 15, 600_000);
  const raw = (await body(req)).code;
  const code = typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  if (code.length !== 8) throw new HttpError(400, "Codes have 8 letters and numbers");
  const [row] = await sql`delete from transfers where code = ${code} returning data, expires_at`;
  if (!row || new Date(row.expires_at).getTime() < Date.now()) throw new HttpError(404, "That code isn't valid any more");
  return { data: row.data };
});

/** pick a name: returns the new player's id and their secret token (kept by the game, sent as a bearer token) */
route("POST", "/api/register", async (req) => {
  limit(req, "register", 10, 3600_000);
  const b = await body(req);
  const name = cleanName(b.name);
  const token = randomBytes(32).toString("hex");
  try {
    const [p] = await sql`insert into players (name, name_key, token_hash) values (${name}, ${name.toLowerCase()}, ${hashToken(token)}) returning id, name`;
    return { id: p.id, name: p.name, token };
  } catch (e) {
    if ((e as { errno?: string; code?: string }).errno === "23505" || String(e).includes("duplicate key")) throw new HttpError(409, "That name is taken");
    throw e;
  }
});

route("GET", "/api/me", async (req) => {
  const me = await auth(req);
  return me;
});

/** change your name */
route("PUT", "/api/me", async (req) => {
  const me = await auth(req);
  const name = cleanName((await body(req)).name);
  try {
    await sql`update players set name = ${name}, name_key = ${name.toLowerCase()} where id = ${me.id}`;
  } catch (e) {
    if (String(e).includes("duplicate key")) throw new HttpError(409, "That name is taken");
    throw e;
  }
  return { id: me.id, name };
});

/** the game uploads a copy of all its tanks every few minutes, with the picture in its frame (null = none) */
route("PUT", "/api/me/tanks", async (req) => {
  limit(req, "tanks", 30, 60_000);
  const me = await auth(req);
  const b = await body(req, MAX_TANKS_BYTES + MAX_PHOTO_CHARS);
  if (!Array.isArray(b.tanks) || b.tanks.length > MAX_TANKS || !b.tanks.every(isObj)) throw new HttpError(400, "Bad tanks");
  const tanks = b.tanks as Record<string, any>[];
  const pets = tanks.reduce((n, t) => n + (Array.isArray(t.fish) ? t.fish.filter((f: any) => isObj(f) && !f.dead).length : 0), 0);
  if (JSON.stringify(tanks).length > MAX_TANKS_BYTES) throw new HttpError(413, "Too much data");
  // (games from before the picture was shared leave it out: it stays as it was)
  if ("photo" in b && b.photo !== null && !(typeof b.photo === "string" && b.photo.length <= MAX_PHOTO_CHARS && PHOTO_URL.test(b.photo))) throw new HttpError(400, "Bad picture");
  const hasPhoto = "photo" in b, photo: string | null = hasPhoto ? b.photo : null;
  await sql`update players set tanks = ${JSON.stringify(tanks)}::text::jsonb, tank_count = ${tanks.length}, pet_count = ${pets},
    photo = case when ${hasPhoto} then ${photo} else photo end, updated_at = now() where id = ${me.id}`;
  return { ok: true };
});

const playerOut = (p: Pick<PlayerRow, "id" | "name" | "tank_count" | "pet_count" | "last_seen">) => ({
  id: p.id,
  name: p.name,
  tanks: p.tank_count,
  pets: p.pet_count,
  lastSeen: p.last_seen,
  online: Date.now() - new Date(p.last_seen).getTime() < ONLINE_MS,
});

/** your friends (most recently seen first), and the players who added you that you haven't added back */
route("GET", "/api/friends", async (req) => {
  const me = await auth(req);
  const friends: PlayerRow[] = await sql`
    select p.id, p.name, p.tank_count, p.pet_count, p.last_seen from friends f join players p on p.id = f.friend_id
    where f.player_id = ${me.id} order by p.last_seen desc limit ${MAX_FRIENDS}`;
  const addedYou: PlayerRow[] = await sql`
    select p.id, p.name, p.tank_count, p.pet_count, p.last_seen from friends f join players p on p.id = f.player_id
    where f.friend_id = ${me.id} and not exists (select 1 from friends g where g.player_id = ${me.id} and g.friend_id = f.player_id)
    order by f.created_at desc limit ${MAX_ADDED_YOU}`;
  return { friends: friends.map(playerOut), addedYou: addedYou.map(playerOut) };
});

/** add a friend by their exact player name (any capitals) */
route("POST", "/api/friends", async (req) => {
  limit(req, "friend", 30, 60_000); // (names can't be fished for quickly)
  const me = await auth(req);
  const name = cleanName((await body(req)).name);
  const [p]: PlayerRow[] = await sql`select id, name, tank_count, pet_count, last_seen from players where name_key = ${name.toLowerCase()}`;
  if (!p) throw new HttpError(404, `Nobody is called "${name}"`);
  if (p.id === me.id) throw new HttpError(400, "That's you!");
  const [already] = await sql`select 1 from friends where player_id = ${me.id} and friend_id = ${p.id}`;
  if (already) return { friend: playerOut(p) };
  const [{ n }] = await sql`select count(*)::int as n from friends where player_id = ${me.id}`;
  if (n >= MAX_FRIENDS) throw new HttpError(429, `You already have ${MAX_FRIENDS} friends`);
  await sql`insert into friends (player_id, friend_id) values (${me.id}, ${p.id}) on conflict do nothing`;
  return { friend: playerOut(p) };
});

route("DELETE", "/api/friends/:id", async (req, { id }) => {
  const me = await auth(req);
  if (!UUID.test(id)) throw new HttpError(404, "No such player");
  await sql`delete from friends where player_id = ${me.id} and friend_id = ${id}`;
  return { ok: true };
});

/** one player's tanks and frame picture, to visit: only for their friends, and for players they added (to see who added you) */
route("GET", "/api/players/:id", async (req, { id }) => {
  limit(req, "visit", 60, 60_000);
  const me = await auth(req);
  if (!UUID.test(id)) throw new HttpError(404, "No such player");
  const [link] = await sql`select 1 from friends where (player_id = ${me.id} and friend_id = ${id}) or (player_id = ${id} and friend_id = ${me.id}) limit 1`;
  if (!link) throw new HttpError(404, "Add them as a friend to see their tanks");
  const [p]: PlayerRow[] = await sql`select id, name, tanks, photo, tank_count, pet_count, updated_at, last_seen from players where id = ${id}`;
  if (!p) throw new HttpError(404, "No such player");
  return { id: p.id, name: p.name, tanks: p.tanks, photo: p.photo, lastSeen: p.last_seen, updatedAt: p.updated_at, online: Date.now() - new Date(p.last_seen).getTime() < ONLINE_MS };
});

// ---- cloud save: the player's whole game, shared by every device signed in as them
const DEVICE_ID = /^[a-z0-9]{8,40}$/;
const saveMeta = (r: { rev: number | string | bigint; updated_at: Date; device: string; device_label: string }) => ({
  rev: Number(r.rev),
  updatedAt: r.updated_at,
  device: r.device,
  deviceLabel: r.device_label,
});

/** your cloud save's revision; its data too unless your game already has that revision (`?have=<rev>`).
 *  `{ rev: 0 }` when there is none yet. Only your own token can read it. */
route("GET", "/api/save", async (req) => {
  limit(req, "save-get", 120, 60_000);
  const me = await auth(req);
  const have = Number(new URL(req.url).searchParams.get("have") ?? -1);
  const [r] = await sql`select rev, updated_at, device, device_label, case when rev = ${Number.isSafeInteger(have) ? have : -1} then null else data end as data
                        from saves where player_id = ${me.id}`;
  if (!r) return { rev: 0 };
  return { ...saveMeta(r), ...(r.data !== null ? { data: r.data } : {}) };
});

/** upload your whole save: `{ base, data, device, label }`. `base` is the revision it was made from (0 = there was
 *  none); if the cloud save has moved on since (another device uploaded), nothing is written and the answer is 409
 *  with the newer revision's details, so the game can ask the player which one to keep. */
route("PUT", "/api/save", async (req) => {
  limit(req, "save-put", 30, 60_000);
  const me = await auth(req);
  const b = await body(req, MAX_SAVE_CHARS + 2000);
  const base = b.base;
  if (!Number.isSafeInteger(base) || base < 0) throw new HttpError(400, "Bad revision");
  const data = b.data;
  if (typeof data !== "string" || data.length < 2) throw new HttpError(400, "That isn't saved game data");
  if (data.length > MAX_SAVE_CHARS) throw new HttpError(413, "That save is too big to sync");
  try {
    const v = JSON.parse(data);
    if (!isObj(v) || (v.version !== 1 && v.version !== 2)) throw new Error();
  } catch {
    throw new HttpError(400, "That isn't saved game data");
  }
  const device = typeof b.device === "string" && DEVICE_ID.test(b.device) ? b.device : "";
  const label = typeof b.label === "string" ? b.label.replace(/[^\p{L}\p{N} ._()\/-]/gu, "").slice(0, 40).trim() : "";
  const [r] =
    base === 0
      ? await sql`insert into saves (player_id, data, rev, device, device_label) values (${me.id}, ${data}, 1, ${device}, ${label})
                  on conflict (player_id) do nothing returning rev, updated_at, device, device_label`
      : await sql`update saves set data = ${data}, rev = rev + 1, device = ${device}, device_label = ${label}, updated_at = now()
                  where player_id = ${me.id} and rev = ${base} returning rev, updated_at, device, device_label`;
  if (r) return saveMeta(r);
  const [cur] = await sql`select rev, updated_at, device, device_label from saves where player_id = ${me.id}`;
  throw new HttpError(409, "Another device saved newer progress", cur ? saveMeta(cur) : { rev: 0 });
});

/** your open offers and the ones whose outcome your game hasn't picked up yet (polled every minute; also the heartbeat) */
route("GET", "/api/offers", async (req) => {
  const me = await auth(req);
  // a game from before sales (cached by a browser) would take a sale for a free gift: it doesn't see them
  const q = new URL(req.url).searchParams;
  const sales = q.get("sales") === "1";
  // all=1: also the finished offers of the last REPLAY_DAYS, settled or not. A game that switched to another device's
  // save (cloud sync) re-applies the steps that save hasn't seen, and checks a pet at the post office is really lost.
  const all = q.get("all") === "1";
  await sql`update offers set status = 'expired', decided_at = now(), to_settled = true
            where status = 'pending' and created_at < now() - make_interval(days => ${OFFER_DAYS}) and (from_id = ${me.id} or to_id = ${me.id})`;
  const rows: OfferRow[] = await sql`
    select o.*, f.name as from_name, t.name as to_name from offers o
    join players f on f.id = o.from_id join players t on t.id = o.to_id
    where (${all} and (o.from_id = ${me.id} or o.to_id = ${me.id}) and o.created_at > now() - make_interval(days => ${REPLAY_DAYS})
           or (o.from_id = ${me.id} and not o.from_settled) or (o.to_id = ${me.id} and not o.to_settled))
      and (${sales} or o.kind <> 'sale' or o.from_id = ${me.id})
    order by o.created_at desc limit ${all ? REPLAY_MAX : 100}`;
  // (for the badge) players who added you that you haven't added back, counted as far as /friends lists them
  const [{ n }] = await sql`select least(count(*), ${MAX_ADDED_YOU})::int as n from friends f where f.friend_id = ${me.id}
                            and not exists (select 1 from friends g where g.player_id = ${me.id} and g.friend_id = f.player_id)`;
  return { offers: rows.map((o) => offerOut(o, me.id)), addedYou: n };
});

/** send a gift, offer a pet for sale, or propose a trade for one of their pets (only to players on your friends list).
 *  The id is made by the game so a retry can't send twice. */
route("POST", "/api/offers", async (req) => {
  limit(req, "offer", 20, 60_000);
  const me = await auth(req);
  const b = await body(req);
  const id = offerId(typeof b.id === "string" ? b.id : undefined);
  const kind = b.kind === "trade" || b.kind === "gift" || b.kind === "sale" ? (b.kind as "trade" | "gift" | "sale") : null;
  if (!kind) throw new HttpError(400, "Bad offer");
  let price: number | null = null;
  if (kind === "sale") {
    if (!Number.isInteger(b.price) || b.price < 1 || b.price > MAX_PRICE) throw new HttpError(400, "Prices go from $0.01 to $9,999.99");
    price = b.price;
  }
  if (typeof b.to !== "string" || !UUID.test(b.to)) throw new HttpError(404, "No such player");
  if (b.to.toLowerCase() === me.id) throw new HttpError(400, "That's you!");
  const pet = cleanPet(b.pet);

  // a retry of an offer that already went through
  const [existing] = await sql`select id, from_id from offers where id = ${id}`;
  if (existing) {
    if (existing.from_id !== me.id) throw new HttpError(409, "Offer id in use");
    return { offer: offerOut(await loadOffer(id, me.id), me.id) };
  }
  const [to]: PlayerRow[] = await sql`select id, tanks from players where id = ${b.to}`;
  if (!to) throw new HttpError(404, "No such player");
  const [friend] = await sql`select 1 from friends where player_id = ${me.id} and friend_id = ${to.id}`;
  if (!friend) throw new HttpError(403, "Add them as a friend first");
  let wantId: number | null = null, want: Record<string, unknown> | null = null;
  if (kind === "trade") {
    if (!Number.isInteger(b.wantId)) throw new HttpError(400, "Pick a pet to trade for");
    const f = findPet(to.tanks, b.wantId);
    if (!f) throw new HttpError(409, "That pet isn't in their tanks any more");
    wantId = b.wantId;
    want = preview(f);
  }
  const [{ n }] = await sql`select count(*)::int as n from offers where from_id = ${me.id} and status = 'pending'`;
  if (n >= MAX_OPEN_OFFERS) throw new HttpError(429, `You already have ${MAX_OPEN_OFFERS} offers waiting for an answer`);
  const [dup] = await sql`select 1 from offers where from_id = ${me.id} and status = 'pending' and (pet->>'id')::int = ${pet.id as number}`;
  if (dup) throw new HttpError(409, "That pet is already on its way to someone");
  // a pet that already left in an accepted offer (pets that come back or arrive get a new id, so this one is gone):
  // another device signed in as this player hasn't caught up yet (cloud sync), and must not hand it out twice
  const seed = typeof pet.seed === "number" && Number.isFinite(pet.seed) ? pet.seed : null;
  const [gone] = await sql`select 1 from offers where from_id = ${me.id} and status = 'accepted' and (pet->>'id')::int = ${pet.id as number}
                           and pet->>'species' = ${pet.species as string}
                           and (case when jsonb_typeof(pet->'seed') = 'number' then (pet->>'seed')::float8 end) is not distinct from ${seed}::float8 limit 1`;
  if (gone) throw new HttpError(409, "That pet already went to someone from your other device. Give the game a moment to catch up.");
  await sql`insert into offers (id, from_id, to_id, kind, pet, want_id, want_preview, price)
            values (${id}, ${me.id}, ${to.id}, ${kind}, ${JSON.stringify(pet)}::text::jsonb, ${wantId}, ${want ? JSON.stringify(want) : null}::text::jsonb, ${price})`;
  return { offer: offerOut(await loadOffer(id, me.id), me.id) };
});

/** the recipient says yes. For a trade the game sends the pet it gives in return; for a sale it pays (in its own save). */
route("POST", "/api/offers/:id/accept", async (req, params) => {
  const me = await auth(req);
  const id = offerId(params.id);
  const b = await body(req);
  const o = await loadOffer(id, me.id);
  if (o.to_id !== me.id) throw new HttpError(403, "Not your offer to accept");
  if (o.status === "accepted") return { offer: offerOut(o, me.id) }; // a retry
  if (o.status !== "pending") throw new HttpError(409, `This offer was ${o.status}`);
  if (o.kind === "sale" && b.sales !== true) throw new HttpError(409, "Update the game to buy pets");
  let wantPet: string | null = null;
  if (o.kind === "trade") {
    const p = cleanPet(b.pet);
    if (p.id !== o.want_id || p.species !== o.want_preview?.species) throw new HttpError(400, "That's not the pet they asked for");
    wantPet = JSON.stringify(p);
  }
  const [done] = await sql`update offers set status = 'accepted', decided_at = now(), want_pet = ${wantPet}::text::jsonb
                           where id = ${id} and status = 'pending' returning id`;
  if (!done) throw new HttpError(409, "This offer was just withdrawn");
  return { offer: offerOut(await loadOffer(id, me.id), me.id) };
});

route("POST", "/api/offers/:id/decline", async (req, params) => {
  const me = await auth(req);
  const id = offerId(params.id);
  const [done] = await sql`update offers set status = 'declined', decided_at = now(), to_settled = true
                           where id = ${id} and to_id = ${me.id} and status = 'pending' returning id`;
  if (!done) throw new HttpError(409, "This offer can't be declined now");
  return { offer: offerOut(await loadOffer(id, me.id), me.id) };
});

/** the sender takes back an offer nobody has answered */
route("POST", "/api/offers/:id/cancel", async (req, params) => {
  const me = await auth(req);
  const id = offerId(params.id);
  const [done] = await sql`update offers set status = 'cancelled', decided_at = now(), to_settled = true
                           where id = ${id} and from_id = ${me.id} and status = 'pending' returning id`;
  if (!done) throw new HttpError(409, "Too late: they already answered");
  return { offer: offerOut(await loadOffer(id, me.id), me.id) };
});

/** the game has applied the outcome to its save (pet added or returned): stop sending this offer to it */
route("POST", "/api/offers/:id/settle", async (req, params) => {
  const me = await auth(req);
  const id = offerId(params.id);
  await sql`update offers set from_settled = from_settled or from_id = ${me.id}, to_settled = to_settled or to_id = ${me.id}
            where id = ${id} and status <> 'pending' and (from_id = ${me.id} or to_id = ${me.id})`;
  return { ok: true };
});

// ---------------------------------------------------------------------------------------------------------------
// server
await migrate();

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    let path: string;
    try {
      path = decodeURIComponent(url.pathname);
    } catch {
      return new Response("Bad request", { status: 400 });
    }
    if (!path.startsWith("/api/")) return new Response("Splashscreen multiplayer server", { status: path === "/" ? 200 : 404 });
    const head = cors(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head });
    for (const [method, re, h] of routes) {
      const m = re.exec(path);
      if (!m || method !== req.method) continue;
      try {
        const out = await h(req, m.groups ?? {});
        return Response.json(out, { headers: { ...head, "Cache-Control": "no-store" } });
      } catch (e) {
        if (e instanceof HttpError) return Response.json({ ...e.extra, error: e.message }, { status: e.status, headers: head });
        console.error(req.method, path, e);
        return Response.json({ error: "Server error" }, { status: 500, headers: head });
      }
    }
    return Response.json({ error: "Not found" }, { status: 404, headers: head });
  },
});
console.log(`Splashscreen server → http://localhost:${server.port}`);
