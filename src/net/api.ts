// HTTP calls to the multiplayer server (server/index.ts).
//
// Where the server is:
//  1. `?server=https://…` on the game's URL (remembered on this device; `?server=` alone forgets it), for testing,
//  2. else the MP_SERVER_URL given to the production build (scripts/build.ts; set it in Netlify's build settings).
// With neither, or when the server doesn't answer, multiplayer stays hidden and the game plays offline as before.

declare const __MP_SERVER__: string | undefined;
const SERVER_KEY = "splashscreen.server";

function resolveBase(): string {
  try {
    const q = new URLSearchParams(location.search).get("server");
    if (q !== null) {
      if (/^https?:\/\/[^\s"'<>]+$/.test(q)) localStorage.setItem(SERVER_KEY, q);
      else localStorage.removeItem(SERVER_KEY);
    }
    const saved = localStorage.getItem(SERVER_KEY);
    if (saved) return saved.replace(/\/+$/, "");
  } catch {
    /* private mode */
  }
  if (typeof __MP_SERVER__ === "string" && __MP_SERVER__) return __MP_SERVER__.replace(/\/+$/, "");
  return ""; // no server configured: multiplayer is off
}
export const API_BASE = resolveBase();

export class ApiError extends Error {
  /** HTTP status, or 0 when the server couldn't be reached (offline, timed out, not a server).
   *  `data` is the whole error answer (a 409 on a cloud save upload carries the newer revision's details). */
  constructor(public status: number, message: string, public data?: unknown) {
    super(message);
  }
}

export async function api<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, opts: { body?: unknown; token?: string; timeout?: number; keepalive?: boolean } = {}): Promise<T> {
  if (!API_BASE) throw new ApiError(0, "No multiplayer server set up");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeout ?? 15_000);
  let res: Response;
  try {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (opts.token) headers.Authorization = "Bearer " + opts.token;
    res = await fetch(API_BASE + "/api" + path, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), signal: ctl.signal, cache: "no-store", keepalive: opts.keepalive });
  } catch {
    throw new ApiError(0, "Can't reach the server");
  } finally {
    clearTimeout(timer);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // not JSON: whatever answered isn't the game server (a static host's 404 page, the dev server's index.html)
    throw new ApiError(0, "Can't reach the server");
  }
  if (!res.ok) {
    const msg = data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string" ? (data as { error: string }).error : `Error ${res.status}`;
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}
