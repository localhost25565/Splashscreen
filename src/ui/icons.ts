// Hand-drawn SVG icon set (no emoji, no image files), soft duotone style to match the UI:
// rounded 1.8px lines in one colour, with a pale tint of the same colour as fill. Icons use
// `currentColor`: inside toolbar/tab/button contexts they take the label colour (see styles.css);
// elsewhere each icon has a default tone from the palette.
// `icon(name)` returns inline SVG markup; `hydrateIcons()` fills every `<i data-icon="name">` placeholder.

/** pale tint fill */
const T = `fill="currentColor" fill-opacity=".2"`;
/** stronger tint fill */
const T2 = `fill="currentColor" fill-opacity=".45"`;
/** solid detail, no line */
const S = `fill="currentColor" stroke="none"`;

const TONE = {
  pink: "#ff6a9a",
  red: "#ff4d5e",
  orange: "#ff8a3d",
  amber: "#f0a000",
  green: "#2fc27a",
  teal: "#22b3c4",
  blue: "#3fa9ff",
  purple: "#9a74e0",
  brown: "#a8693c",
  slate: "#5d7a82",
};
type Tone = keyof typeof TONE;

/** cog outline: n teeth between inner radius r and outer radius R */
function cog(n: number, r: number, R: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / n;
  const p = (rad: number, a: number) => `${(12 + rad * Math.cos(a)).toFixed(2)} ${(12 + rad * Math.sin(a)).toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const a = i * step;
    pts.push(p(r, a - step * 0.3), p(R, a - step * 0.18), p(R, a + step * 0.18), p(r, a + step * 0.3));
  }
  return `M${pts.join("L")}z`;
}

/** six-armed snowflake */
function snowflake() {
  let d = "";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const tip = `${(12 + 9 * Math.cos(a)).toFixed(2)} ${(12 + 9 * Math.sin(a)).toFixed(2)}`;
    const bx = 12 + 5.8 * Math.cos(a);
    const by = 12 + 5.8 * Math.sin(a);
    const br = (da: number) => `${(bx + 2.6 * Math.cos(a + da)).toFixed(2)} ${(by + 2.6 * Math.sin(a + da)).toFixed(2)}`;
    d += `M12 12L${tip}M${br(Math.PI * 0.78)}L${bx.toFixed(2)} ${by.toFixed(2)}L${br(-Math.PI * 0.78)}`;
  }
  return d;
}

const HAND =
  "M7 13V7.5a1.5 1.5 0 0 1 3 0V12V5.5a1.5 1.5 0 0 1 3 0V12V6.5a1.5 1.5 0 0 1 3 0V12.5V9a1.5 1.5 0 0 1 3 0v5.5c0 4-2.7 7-6.5 7-2.6 0-4.3-1.2-5.6-3.2L4.6 14.6a1.5 1.5 0 0 1 2.4-1.8z";
const HEART = "M12 20.2C5.6 16.1 3 12.6 3 9.3 3 6.6 5.1 4.6 7.7 4.6c1.8 0 3.3.9 4.3 2.3 1-1.4 2.5-2.3 4.3-2.3 2.6 0 4.7 2 4.7 4.7 0 3.3-2.6 6.8-9 10.9z";
const SPEAKER = `<path d="M3.5 9.5h3.4L11.5 5.6v12.8l-4.6-3.9H3.5z" ${T}/>`;
const FACE = `<circle cx="12" cy="12" r="9" ${T}/>`;
const EYES = `<circle cx="9" cy="10.2" r="1.15" ${S}/><circle cx="15" cy="10.2" r="1.15" ${S}/>`;

const ICONS: Record<string, [Tone, string]> = {
  eyeOff: ["slate", `<path d="M2.5 12c2.5-4.2 5.7-6.3 9.5-6.3s7 2.1 9.5 6.3c-2.5 4.2-5.7 6.3-9.5 6.3S5 16.2 2.5 12z" ${T}/><circle cx="12" cy="12" r="3.2"/><path d="M4 4l16 16"/>`],
  look: ["blue", `<path d="M2.5 12c2.5-4.2 5.7-6.3 9.5-6.3s7 2.1 9.5 6.3c-2.5 4.2-5.7 6.3-9.5 6.3S5 16.2 2.5 12z" ${T}/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="1.4" ${S}/>`],
  feed: ["orange", `<g transform="rotate(50 12 11)"><rect x="8" y="5" width="8" height="12" rx="2" ${T}/><path d="M8 8.2h8"/></g>
    <circle cx="19.2" cy="14.4" r="1.1" ${S}/><circle cx="21" cy="18.4" r=".95" ${S}/><circle cx="17.2" cy="19.6" r="1" ${S}/>`],
  clean: ["teal", `<rect x="3" y="10.2" width="14" height="8.8" rx="2.6" ${T}/><path d="M3 14h14"/>
    <circle cx="18.4" cy="6.4" r="2.4"/><circle cx="13" cy="4.6" r="1.5"/><circle cx="21" cy="11" r="1.2"/>`],
  move: ["slate", `<path d="${HAND}" ${T}/>`],
  rotateCw: ["slate", `<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 3.5v4.6h-4.6"/>`],
  rotateCcw: ["slate", `<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3.5v4.6h4.6"/>`],
  wave: ["slate", `<g transform="rotate(-14 12 13)"><path d="${HAND}" ${T}/></g><path d="M3.2 6.5a5 5 0 0 1 2.5-3.2M20.2 15.5a5 5 0 0 1-1.6 3.4"/>`],
  tank: ["slate", `<path d="${cog(8, 7.2, 9.6)}" ${T}/><circle cx="12" cy="12" r="2.8"/>`],
  // a fishbowl: rim, round bowl, tinted water under the water line, a fish and two bubbles (the Tanks button)
  aquarium: ["teal", `<path d="M4.6 10h14.8c.6 1.4.9 2.8.9 4 0 3.5-2.9 6.5-6.3 6.5h-4c-3.4 0-6.3-3-6.3-6.5 0-1.2.3-2.6.9-4z" ${T}/><path d="M4.5 4h15"/><path d="M7 4C5 6.2 3.7 10.4 3.7 14c0 3.5 2.9 6.5 6.3 6.5h4c3.4 0 6.3-3 6.3-6.5 0-3.6-1.3-7.8-3.3-10"/><path d="M4.6 10h14.8"/><path d="M9.6 15.6c.8-1 1.8-1.5 2.9-1.5 1.1 0 2.2.6 3.1 1.5-.9.9-2 1.5-3.1 1.5-1.1 0-2.1-.5-2.9-1.5z"/><path d="M9.6 15.6l-1.5-1.2v2.4z" ${S}/><circle cx="16.6" cy="11.9" r=".8" ${S}/><circle cx="16" cy="13.4" r=".6" ${S}/>`],
  // a square with a solid top and dashed sides and bottom (Tank style: framed vs rimless glass)
  tankStyle: ["slate", `<path d="M14 21h1"/><path d="M21 14v1"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2"/><path d="M3 9v1"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 21h1"/>`],
  // two arrows trading places (switch to another tank)
  players: ["teal", `<circle cx="9" cy="8" r="3.4" ${T}/><path d="M2.8 19.5c.6-3.6 3-5.6 6.2-5.6s5.6 2 6.2 5.6z" ${T}/><circle cx="16.6" cy="8.6" r="2.6"/><path d="M17 13.9c2.4.3 4 2 4.4 4.9h-3.6"/>`],
  gift: ["pink", `<rect x="3.5" y="8.5" width="17" height="4" rx="1" ${T2}/><path d="M5 12.5v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" ${T}/><path d="M12 8.5v12"/><path d="M12 8.5C10.6 5 6.8 4.6 7 6.8c.2 1.6 2.8 1.7 5 1.7zM12 8.5c1.4-3.5 5.2-3.9 5-1.7-.2 1.6-2.8 1.7-5 1.7z"/>`],
  swap: ["slate", `<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>`],
  // a phone buzzing (the Haptics setting)
  vibrate: ["purple", `<rect x="8" y="5" width="8" height="14" rx="2" ${T}/><path d="m2 8 2 2-2 2 2 2-2 2"/><path d="m22 8-2 2 2 2-2 2 2 2"/>`],
  // an arcade joystick (the fish cam controls setting)
  joystick: ["blue", `<path d="M21 17a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z" ${T}/><path d="M6 15v-2"/><path d="M12 15V9"/><circle cx="12" cy="6" r="3" ${T}/>`],
  // a dashed circle trailing a solid one: motion, toned down (the Reduce motion setting)
  calm: ["teal", `<circle cx="9" cy="12" r="6.5" stroke-dasharray="2.6 2.4"/><circle cx="15" cy="12" r="6.5" ${T}/>`],
  // two beamed notes (the Music setting)
  music: ["purple", `<path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><path d="M21 6 9 9.5"/><circle cx="18" cy="16" r="3" ${T}/><circle cx="6" cy="19" r="3" ${T}/>`],
  // a cloud with arrows going round (Settings → Updates)
  cloudSync: ["blue", `<path d="M20.996 15.251A4.5 4.5 0 0 0 17.495 8h-1.79a7 7 0 1 0-12.709 5.607"/><path d="m17 18-1.535 1.605a5 5 0 0 1-8-1.5"/><path d="M17 22v-4h-4"/><path d="M7 10v4h4"/><path d="m7 14 1.535-1.605a5 5 0 0 1 8 1.5"/>`],
  // a database drum (Settings → Backup)
  database: ["blue", `<ellipse cx="12" cy="5" rx="9" ry="3" ${T}/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>`],
  // an exclamation mark in a circle (Settings → Start Over)
  alert: ["red", `<circle cx="12" cy="12" r="10" ${T}/><path d="M12 8v4"/><path d="M12 16h.01"/>`],
  shop: ["amber", `<path d="M6.2 7h14.3l-2.3 8.3H7.8z" ${T}/><path d="M2.5 4h2.6l2.6 11.8h11"/><circle cx="9" cy="19.4" r="1.5" ${S}/><circle cx="17" cy="19.4" r="1.5" ${S}/>`],
  soundOn: ["slate", `${SPEAKER}<path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/>`],
  soundOff: ["slate", `${SPEAKER}<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>`],
  flake: ["orange", `<path d="M6 7.5l5-2.8 6.2 1.6 1.8 5.4-2.4 5.6-6 1.6-4.4-4z" ${T2}/>`],
  pellet: ["brown", `<circle cx="9" cy="14" r="4.8" ${T2}/><circle cx="16.5" cy="8.4" r="3.4" ${T2}/>`],
  heart: ["pink", `<path d="${HEART}" ${T2}/>`],
  heartBroken: ["red", `<path d="${HEART}" ${T}/><path d="M12 6.9l-1.6 3.5 2.6 2.3-1.9 3.3.6 4"/>`],
  sparkle: ["teal", `<path d="M11 3l1.9 6.1 6.1 1.9-6.1 1.9L11 19l-1.9-6.1L3 11l6.1-1.9z" ${T}/><path d="M18.5 14.6l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z" ${S}/>`],
  bubbles: ["blue", `<circle cx="9" cy="14.5" r="4.4" ${T}/><circle cx="16.6" cy="7.4" r="2.8" ${T}/><circle cx="17.4" cy="16.8" r="1.9" ${T}/>`],
  temp: ["red", `<path d="M10 14.4V5a2 2 0 0 1 4 0v9.4a4.2 4.2 0 1 1-4 0z" ${T}/><path d="M12 9.5v6.5"/><circle cx="12" cy="17.8" r="1.9" ${S}/>`],
  fish: ["orange", `<path d="M21 12c-1.6 3.2-4.4 5-7.8 5-2.6 0-4.8-1.2-6.6-3L3 16.6V7.4L6.6 10c1.8-1.8 4-3 6.6-3 3.4 0 6.2 1.8 7.8 5z" ${T}/>
    <path d="M10.4 9.4c1 1.7 1 3.5 0 5.2"/><circle cx="16.6" cy="11" r="1.05" ${S}/>`],
  gear: ["slate", `<path d="${cog(8, 6.2, 9.4)}" ${T}/><circle cx="12" cy="12" r="2.6"/>`],
  pause: ["slate", `<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" ${T2}/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" ${T2}/>`],
  play: ["green", `<path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.6-6.8a1 1 0 0 0 0-1.7L9.5 4.3a1 1 0 0 0-1.5.9z" ${T2}/>`],
  boost: ["blue", `<path d="M3 8.5h9.5a2.6 2.6 0 1 0-2.6-2.6M3 12.5h14.5a2.6 2.6 0 1 1-2.6 2.6M3 16.5h6.5"/>`],
  close: ["slate", `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke-width="2.4"/>`],
  check: ["green", `<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="2.4"/>`],
  up: ["green", `<path d="M12 19.5V5.5M6 11.5l6-6 6 6" stroke-width="2.4"/>`],
  plant: ["green", `<path d="M12 21C10.6 15.4 8 11 3.8 8.2c.3 5.6 3 10.2 8.2 12.8z" ${T}/><path d="M12 21c3.6-1.8 6.6-5.4 7.8-10.6-4.6 1.6-7.2 5.6-7.8 10.6z" ${T}/>
    <path d="M12 21c-1.8-5.2-1.4-11 0-17.6 1.6 6.6 2 12.4 0 17.6z" ${T2}/>`],
  sprout: ["green", `<path d="M12 20.5v-7"/><path d="M12 13.5c-.4-3.2-2.5-5.4-6.4-5.4.1 3.6 2.6 5.5 6.4 5.4z" ${T}/>
    <path d="M12 14.6c.3-3.4 2.7-6 6.6-6-.2 3.8-2.8 6-6.6 6z" ${T2}/><path d="M5 20.5h14"/>`],
  decor: ["purple", `<path d="M4 21V7h2.4v2.2h2.2V7H11v2.2h2V7h2.4v2.2h2.2V7H20v14z" ${T}/><path d="M9.8 21v-3.6a2.2 2.2 0 0 1 4.4 0V21"/>`],
  wrench: ["slate", `<g transform="rotate(45 12 12)"><path d="M7.5 6a4.5 4.5 0 0 0 3 4.24V20.5a1.5 1.5 0 0 0 3 0V10.24A4.5 4.5 0 0 0 16.5 6c0-1.2-.5-2.4-1.3-3.2V6.5H8.8V2.8C8 3.6 7.5 4.8 7.5 6z" ${T}/></g>`],
  pill: ["pink", `<g transform="rotate(-45 12 12)"><path d="M12 7.5H8.5a4.5 4.5 0 0 0 0 9H12z" ${T2}/><path d="M12 7.5h3.5a4.5 4.5 0 0 1 0 9H12z" ${T}/></g>`],
  flame: ["orange", `<path d="M12 21.5c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.3-5.4 3.6-8 .9 1.4 1.5 2.8 1.6 4.2C12.6 9.8 13.5 6 12.6 2.5c3.7 2 6.9 6.5 6.9 11.6 0 4.3-3.1 7.4-7.5 7.4z" ${T}/>
    <path d="M12 21.5c-1.9 0-3.2-1.3-3.2-3.1 0-1.8 1.3-3 2.3-4.6.9 1.1 1.4 1.7 1.8 2.8.5-.8.8-1.6.9-2.6 1.2 1.2 1.9 2.6 1.9 4.2 0 1.9-1.6 3.3-3.7 3.3z" ${T2} stroke="none"/>`],
  sun: ["amber", `<circle cx="12" cy="12" r="4" ${T}/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6"/>`],
  moon: ["purple", `<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z" ${T}/>`],
  clock: ["blue", `<circle cx="12" cy="12" r="8.5" ${T}/><path d="M12 7.2V12l3.2 2"/>`],
  bulb: ["amber", `<path d="M9 17.2v-1.6c0-1.3-.6-2.3-1.6-3.3A5.6 5.6 0 0 1 12 3a5.6 5.6 0 0 1 4.6 9.3c-1 1-1.6 2-1.6 3.3v1.6z" ${T}/><path d="M9.4 19.6h5.2M10.4 21.8h3.2M12 17v-4"/>`],
  snowflake: ["blue", `<path d="${snowflake()}"/>`],
  swirl: ["blue", `<path d="M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5 6 6 0 0 1 6-6 7.5 7.5 0 0 1 7.5 7.5"/>`],
  pencil: ["amber", `<g transform="rotate(45 12 12)"><path d="M9.5 3.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V16L12 21l-2.5-5z" ${T}/><path d="M9.5 5.5h5M9.5 16h5"/></g>`],
  info: ["blue", `<circle cx="12" cy="12" r="9" ${T}/><circle cx="12" cy="7.8" r="1.2" ${S}/><path d="M12 11v5.6" stroke-width="2.2"/>`],
  happy: ["green", `${FACE}${EYES}<path d="M8 13.8c1 1.9 2.4 2.8 4 2.8s3-.9 4-2.8"/>`],
  worried: ["amber", `${FACE}${EYES}<path d="M7.4 7.4l2.6-.9M16.6 7.4L14 6.5M8.6 16.8c1-1.3 2.1-1.9 3.4-1.9s2.4.6 3.4 1.9"/>`],
  sick: ["green", `${FACE}<path d="M7.6 10.3h2.8M13.6 10.3h2.8M8 15.6c.7-.8 1.3-.8 2 0s1.3.8 2 0 1.3-.8 2 0 1.3.8 2 0"/>`],
  warning: ["amber", `<path d="M10.3 4.4a2 2 0 0 1 3.4 0l7.6 13.1a2 2 0 0 1-1.7 3H4.4a2 2 0 0 1-1.7-3z" ${T}/><path d="M12 9.3v4.9" stroke-width="2"/><circle cx="12" cy="17" r="1.1" ${S}/>`],
  star: ["amber", `<path d="M12 3l2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8l-5.3 2.8 1-6-4.4-4.2 6-.9z" ${T2}/>`],
  // a banknote (the allowance pill and money banners)
  money: ["green", `<rect x="2" y="6" width="20" height="12" rx="2" ${T}/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>`],
  flower: ["pink", `${[0, 1, 2, 3, 4]
    .map((i) => {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      return `<circle cx="${(12 + 4.7 * Math.cos(a)).toFixed(2)}" cy="${(12 + 4.7 * Math.sin(a)).toFixed(2)}" r="3.5" ${T}/>`;
    })
    .join("")}<circle cx="12" cy="12" r="2.2" ${S}/>`],
};

export type IconName =
  | "look" | "eyeOff" | "feed" | "clean" | "move" | "wave" | "tank" | "aquarium" | "tankStyle" | "swap" | "vibrate" | "joystick" | "calm" | "music" | "cloudSync" | "database" | "alert" | "shop" | "soundOn" | "soundOff" | "flake" | "pellet"
  | "heart" | "heartBroken" | "sparkle" | "bubbles" | "temp" | "fish" | "boost" | "close" | "check" | "plant"
  | "sprout" | "decor" | "wrench" | "pill" | "flame" | "bulb" | "sun" | "moon" | "clock" | "snowflake" | "swirl" | "pencil" | "info" | "happy"
  | "worried" | "sick" | "warning" | "star" | "money" | "flower" | "pause" | "play" | "gear" | "rotateCw" | "rotateCcw" | "up" | "players" | "gift";

/** inline SVG markup for an icon (coloured with its default tone unless the context overrides it) */
export function icon(name: IconName, cls = "") {
  const [tone, body] = ICONS[name];
  return `<svg class="ic${cls ? " " + cls : ""}" style="--tone:${TONE[tone]}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/** icon followed by plain text (the text is escaped) */
export function iconText(name: IconName | undefined, text: string) {
  const span = document.createElement("span");
  span.textContent = text;
  return (name ? icon(name) + " " : "") + span.innerHTML;
}

/** fill every `[data-icon]` placeholder under root */
export function hydrateIcons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon as IconName)));
}
