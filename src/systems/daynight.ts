// Day/night cycle: 6 minutes of day, then 6 minutes of night, with a 1-minute dusk and dawn.
// Driven by the saved play-time counter, so the cycle carries on where you left off.
export const DAY_SECONDS = 360;
export const NIGHT_SECONDS = 360;
const FADE = 60;
const CYCLE = DAY_SECONDS + NIGHT_SECONDS;

const smooth = (x: number) => x * x * (3 - 2 * x);

/** 0 = full daylight, 1 = deep night. */
export function nightAmount(time: number): number {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  if (t < DAY_SECONDS - FADE) return 0;
  if (t < DAY_SECONDS) return smooth((t - (DAY_SECONDS - FADE)) / FADE); // dusk
  if (t < CYCLE - FADE) return 1;
  return 1 - smooth((t - (CYCLE - FADE)) / FADE); // dawn
}

/** In-game clock: the day runs 6 AM to 6 PM, the night 6 PM to 6 AM. */
export function clockInfo(time: number): { text: string; night: boolean } {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  const mins = Math.floor(((6 + (t / CYCLE) * 24) % 24) * 60);
  const h = Math.floor(mins / 60), m = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { text: `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`, night: t >= DAY_SECONDS };
}

/** In-game hour of day, 0..24 (the clock starts at 6 AM). */
export function gameHour(time: number): number {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  return (6 + (t / CYCLE) * 24) % 24;
}

/** Fish rest by the in-game clock: 9 PM to 7 AM. */
export function isRestTime(time: number): boolean {
  const h = gameHour(time);
  return h >= 21 || h < 7;
}

/** real seconds per in-game hour */
export const GAME_HOUR = CYCLE / 24;

/** Parents drop by at random times, only while they're up and about: 8 AM to 8 PM in-game. */
export const CHECKIN_FROM = 8;
export const CHECKIN_TO = 20;

/** When the parents next look in: 1 to 3.5 in-game hours from `now`, moved into the 8 AM-8 PM window (about 5 visits a day). */
export function nextCheckinTime(now: number): number {
  let t = now + GAME_HOUR * (1 + Math.random() * 2.5);
  const h = gameHour(t);
  if (h < CHECKIN_FROM || h >= CHECKIN_TO) {
    // after hours: the first visit of the next day comes some time between 8 and 9:30 AM
    t += ((CHECKIN_FROM - h + 24) % 24) * GAME_HOUR + Math.random() * 1.5 * GAME_HOUR;
  }
  return t;
}

export const SHOP_OPEN_HOUR = 8;
export const SHOP_CLOSE_HOUR = 20;

/** The Pet Store is open from 8 AM to 8 PM in-game. */
export function isShopOpen(time: number): boolean {
  const h = gameHour(time);
  return h >= SHOP_OPEN_HOUR && h < SHOP_CLOSE_HOUR;
}

/** how much of the night's darkness is left in the room while its ceiling lamp is on (the evening, until 11 PM) */
export const LAMP_DIM = 0.68;

/** multiply by white = unchanged; by a deep blue = night (`warm` 0..1 turns it toward a lamp-lit amber instead): 0..255 each */
const tintRGB = (n: number, warm = 0): [number, number, number] => {
  const r = 34 + (128 - 34) * warm, g = 48 + (96 - 48) * warm, b = 104 + (66 - 104) * warm;
  return [Math.round(255 - n * (255 - r)), Math.round(255 - n * (255 - g)), Math.round(255 - n * (255 - b))];
};
const css = ([r, g, b]: [number, number, number]) => `rgb(${r},${g},${b})`;

/** Where the tank sits on screen, for the night tint: a convex outline in 0..1 view coordinates,
 *  or null when the camera is inside the tank (it fills the view). */
export type TankOutline = [number, number][] | null;

/** A moonlit-blue multiply tint laid over the 3D view. While the Tank Light shines the tank is cut out of it
 *  and gets its own, lighter tint, so a lit tank looks the same at night as by day while the room goes dark. */
export class NightTint {
  private room: HTMLDivElement;
  private tank: HTMLDivElement;
  private lastRoom = "";
  private lastTank = "";
  private lastClip = "";
  private wasNight: boolean | null = null;
  /** what the room's 3D materials still need on top of the overlay (r, g, b, 0..1 each; 1 = nothing). While the camera
   *  is inside the tank the overlay can't cut the tank out (it fills the view), so it carries only the tank's lighter
   *  tint, and the room seen through the glass takes the rest of its night here instead */
  readonly roomShade: [number, number, number] = [1, 1, 1];

  constructor(parent: HTMLElement) {
    this.room = document.createElement("div");
    this.room.id = "nightTint";
    this.tank = document.createElement("div");
    this.tank.id = "nightTintTank";
    parent.append(this.room, this.tank);
  }

  /** returns "dusk" / "dawn" the moment the night crosses halfway, else null.
   *  `dim` (0..1) scales how dark the room gets; `lit` (0..1) is how much the Tank Light holds the night off the tank;
   *  `warm` (0..1) is how much the room's own lamp turns its darkness amber. */
  update(time: number, dim = 1, lit = 0, outline: TankOutline = null, warm = 0): "dusk" | "dawn" | null {
    const raw = nightAmount(time);
    const roomRGB = tintRGB(raw * dim, warm);
    // the room's lamp lights the tank too, where the Tank Light isn't already holding the night off it
    const tankRGB = tintRGB(raw * (1 - lit) * (1 - (1 - LAMP_DIM) * warm), warm);
    const roomCol = css(roomRGB), tankCol = css(tankRGB);
    const split = raw > 0.002 && roomCol !== tankCol;
    for (let i = 0; i < 3; i++) this.roomShade[i] = split && !outline ? Math.min(1, roomRGB[i] / Math.max(1, tankRGB[i])) : 1;
    let clip = "";
    if (split) {
      const pts = (outline ?? []).map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`);
      // camera inside the tank: the tank fills the view; else the room keeps a tank-shaped hole (the bridge to it cancels out under evenodd)
      clip = outline ? `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${pts.join(", ")}, ${pts[0]}, 0% 0%)|polygon(${pts.join(", ")})` : "none|none";
    }
    if (clip !== this.lastClip) {
      this.lastClip = clip;
      const [roomClip, tankClip] = clip ? clip.split("|") : ["none", "none"];
      this.room.style.display = clip && !outline ? "none" : "";
      this.room.style.clipPath = roomClip;
      this.tank.style.display = clip ? "block" : "none";
      this.tank.style.clipPath = tankClip;
    }
    if (roomCol !== this.lastRoom) this.room.style.backgroundColor = this.lastRoom = roomCol;
    if (tankCol !== this.lastTank) this.tank.style.backgroundColor = this.lastTank = tankCol;
    const night = raw > 0.5;
    const ev = this.wasNight === null || night === this.wasNight ? null : night ? "dusk" : "dawn";
    this.wasNight = night;
    return ev;
  }
}
