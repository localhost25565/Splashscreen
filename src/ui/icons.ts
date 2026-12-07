// Hand-drawn SVG icon set (no emoji, no image files). Flat colour fills with a dark ink outline,
// drawn on a 24×24 grid. `icon(name)` returns inline SVG markup; `hydrateIcons()` fills every
// `<i data-icon="name">` placeholder in the static HTML.

const INK = "#1e3a42";

/** a coloured line with a dark outline underneath, so stroke-only icons match the filled ones */
const line = (d: string, color: string, w = 1.9) =>
  `<path d="${d}" stroke="${INK}" stroke-width="${w + 1.6}"/><path d="${d}" stroke="${color}" stroke-width="${w}"/>`;

/** cog outline: n teeth between inner radius r and outer radius R */
function cog(n: number, r: number, R: number) {
  const pts: string[] = [];
  const step = (Math.PI * 2) / n;
  const p = (rad: number, a: number) => `${(12 + rad * Math.cos(a)).toFixed(2)} ${(12 + rad * Math.sin(a)).toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const a = i * step;
    pts.push(p(r, a - step * 0.32), p(R, a - step * 0.2), p(R, a + step * 0.2), p(r, a + step * 0.32));
  }
  return `M${pts.join("L")}z`;
}

/** six-armed snowflake */
function snowflake() {
  let d = "";
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2;
    const at = (len: number, da = 0) => `${(12 + len * Math.cos(a + da)).toFixed(2)} ${(12 + len * Math.sin(a + da)).toFixed(2)}`;
    const bx = 12 + 5.6 * Math.cos(a);
    const by = 12 + 5.6 * Math.sin(a);
    const br = (da: number) => `${(bx + 2.6 * Math.cos(a + da)).toFixed(2)} ${(by + 2.6 * Math.sin(a + da)).toFixed(2)}`;
    d += `M12 12L${at(9)}M${br(Math.PI * 0.8)}L${bx.toFixed(2)} ${by.toFixed(2)}L${br(-Math.PI * 0.8)}`;
  }
  return d;
}

const HAND =
  "M7 13V7.5a1.5 1.5 0 0 1 3 0V12V5.5a1.5 1.5 0 0 1 3 0V12V6.5a1.5 1.5 0 0 1 3 0V12.5V9a1.5 1.5 0 0 1 3 0v5.5c0 4-2.7 7-6.5 7-2.6 0-4.3-1.2-5.6-3.2L4.6 14.6a1.5 1.5 0 0 1 2.4-1.8z";
const HEART = "M12 20.6C5.2 16.3 2.6 12.7 2.6 9.3 2.6 6.4 4.8 4.2 7.6 4.2c1.8 0 3.4.9 4.4 2.4 1-1.5 2.6-2.4 4.4-2.4 2.8 0 5 2.2 5 5.1 0 3.4-2.6 7-9.4 11.3z";
const FACE = (fill: string) => `<circle cx="12" cy="12" r="9.2" fill="${fill}"/>`;
const EYES = `<circle cx="9" cy="10.3" r="1.2" fill="${INK}" stroke="none"/><circle cx="15" cy="10.3" r="1.2" fill="${INK}" stroke="none"/>`;
const BUBBLE = (x: number, y: number, r: number) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#c4ecff"/><path d="M${x - r * 0.55} ${y - r * 0.1}a${r * 0.55} ${r * 0.55} 0 0 1 ${r * 0.45} -${r * 0.45}" stroke="#fff" stroke-width="1.2"/>`;

const ICONS = {
  look: `<path d="M2 12c2.6-4.4 6-6.6 10-6.6s7.4 2.2 10 6.6c-2.6 4.4-6 6.6-10 6.6S4.6 16.4 2 12z" fill="#fff"/>
    <circle cx="12" cy="12" r="3.7" fill="#3fa9ff"/><circle cx="12" cy="12" r="1.6" fill="${INK}" stroke="none"/>
    <circle cx="13.4" cy="10.6" r=".8" fill="#fff" stroke="none"/>`,
  feed: `<g transform="rotate(50 12 11)"><rect x="8" y="5" width="8" height="12" rx="1.6" fill="#ffb020"/>
    <rect x="8" y="5" width="8" height="3" rx="1.2" fill="#ff6a9a"/><path d="M10 12.5h4" stroke="#fff" stroke-width="1.6"/></g>
    <circle cx="19.2" cy="14.2" r="1.2" fill="#ff8a3d"/><circle cx="21.2" cy="18.4" r="1" fill="#ff8a3d"/><circle cx="17.2" cy="19.6" r="1.1" fill="#ff8a3d"/>`,
  clean: `<path d="M5.5 10h9a2.5 2.5 0 0 1 2.5 2.5V14H3v-1.5A2.5 2.5 0 0 1 5.5 10z" fill="#3fcf8e"/>
    <path d="M3 14h14v2.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 3 16.5z" fill="#ffd84a"/>
    <circle cx="6.6" cy="16.4" r=".8" fill="#d9a400" stroke="none"/><circle cx="10.2" cy="17" r=".7" fill="#d9a400" stroke="none"/><circle cx="13.6" cy="16.2" r=".8" fill="#d9a400" stroke="none"/>
    ${BUBBLE(18.6, 6.4, 2.6)}${BUBBLE(13, 4.6, 1.7)}${BUBBLE(21, 11.2, 1.4)}`,
  move: `<path d="${HAND}" fill="#ffd2b0"/>`,
  wave: `<g transform="rotate(-14 12 13)"><path d="${HAND}" fill="#ffd2b0"/></g>
    <path d="M3.2 6.5a5 5 0 0 1 2.5-3.2M20.2 15.5a5 5 0 0 1-1.6 3.4" stroke="${INK}" stroke-width="1.5"/>`,
  tank: `<path d="${cog(8, 7.2, 9.8)}" fill="#a9bec4"/><circle cx="12" cy="12" r="3" fill="#f7fbfc"/>`,
  shop: `<path d="M6.2 7h14.3l-2.3 8.3H7.8z" fill="#ffb020"/><path d="M10.5 7.5l.6 7.3M15 7.5l-.5 7.3" stroke="${INK}" stroke-width="1.2"/>
    <path d="M2.5 4h2.6l2.6 11.8h11" fill="none"/><circle cx="9" cy="19.3" r="1.8" fill="#fff"/><circle cx="17" cy="19.3" r="1.8" fill="#fff"/>`,
  soundOn: `<path d="M3.5 9.5h3.6L12 5.3v13.4l-4.9-4.2H3.5z" fill="#fff"/>
    ${line("M15.3 9a4.2 4.2 0 0 1 0 6M17.9 6.4a8 8 0 0 1 0 11.2", "#3fa9ff", 1.6)}`,
  soundOff: `<path d="M3.5 9.5h3.6L12 5.3v13.4l-4.9-4.2H3.5z" fill="#fff"/>${line("M15.5 9.5l5 5M20.5 9.5l-5 5", "#ff4d5e", 1.8)}`,
  flake: `<path d="M6 7.5l5-2.8 6.2 1.6 1.8 5.4-2.4 5.6-6 1.6-4.4-4z" fill="#ff8a3d"/><path d="M9 10.5l2 1.5M13 9l1.5 2.5" stroke="#ffcf9e" stroke-width="1.2"/>`,
  pellet: `<circle cx="9" cy="14" r="5" fill="#a8693c"/><circle cx="16.5" cy="8.5" r="3.6" fill="#8c5530"/>
    <circle cx="7.4" cy="12.3" r="1.2" fill="#d59a6c" stroke="none"/><circle cx="15.4" cy="7.4" r=".9" fill="#c0855a" stroke="none"/>`,
  heart: `<path d="${HEART}" fill="#ff6a9a"/><path d="M6.4 8.4a2.4 2.4 0 0 1 2-1.6" stroke="#fff" stroke-width="1.3"/>`,
  heartBroken: `<path d="${HEART}" fill="#ff6a9a"/><path d="M12 6.6l-1.7 3.7 2.7 2.4-2 3.4.8 4.4" stroke="${INK}" stroke-width="1.6" fill="none"/>`,
  sparkle: `<path d="M11 2.8l1.9 6.3 6.3 1.9-6.3 1.9L11 19.2l-1.9-6.3-6.3-1.9 6.3-1.9z" fill="#8fe4ff"/>
    <path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="#fff"/>`,
  bubbles: `${BUBBLE(9, 14.5, 4.6)}${BUBBLE(16.6, 7.4, 3)}${BUBBLE(17.4, 16.8, 2)}`,
  temp: `<path d="M10 14.4V5a2 2 0 0 1 4 0v9.4a4.2 4.2 0 1 1-4 0z" fill="#fff"/>
    <rect x="11.2" y="8.5" width="1.6" height="8" rx=".8" fill="#ff4d5e" stroke="none"/><circle cx="12" cy="17.8" r="2.3" fill="#ff4d5e" stroke="none"/>`,
  fish: `<path d="M21 12c-1.6 3.2-4.4 5-7.8 5-2.6 0-4.8-1.2-6.6-3L3 16.6V7.4L6.6 10c1.8-1.8 4-3 6.6-3 3.4 0 6.2 1.8 7.8 5z" fill="#ff9a3d"/>
    <path d="M10.4 9.2c1.1 1.8 1.1 3.8 0 5.6" stroke="${INK}" stroke-width="1.3"/><circle cx="16.8" cy="11" r="1.1" fill="${INK}" stroke="none"/>`,
  boost: line("M3 8.5h9.5a2.6 2.6 0 1 0-2.6-2.6M3 12.5h14.5a2.6 2.6 0 1 1-2.6 2.6M3 16.5h6.5", "#3fa9ff", 2),
  close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2.6"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.6"/>`,
  plant: `<path d="M12 21C10.6 15.4 8 11 3.8 8.2c.3 5.6 3 10.2 8.2 12.8z" fill="#2fb36e"/>
    <path d="M12 21c3.6-1.8 6.6-5.4 7.8-10.6-4.6 1.6-7.2 5.6-7.8 10.6z" fill="#2fb36e"/>
    <path d="M12 21c-1.8-5.2-1.4-11 0-17.6 1.6 6.6 2 12.4 0 17.6z" fill="#5fe0a0"/>`,
  sprout: `<path d="M12 20.5v-7" stroke="${INK}" stroke-width="1.6"/>
    <path d="M12 13.5c-.4-3.2-2.5-5.4-6.4-5.4.1 3.6 2.6 5.5 6.4 5.4z" fill="#5fe0a0"/>
    <path d="M12 14.6c.3-3.4 2.7-6 6.6-6-.2 3.8-2.8 6-6.6 6z" fill="#2fb36e"/>${line("M5 20.5h14", "#b07a4a", 1.8)}`,
  decor: `<path d="M4 21V7h2.4v2.2h2.2V7H11v2.2h2V7h2.4v2.2h2.2V7H20v14z" fill="#cdb9f0"/>
    <path d="M9.8 21v-3.6a2.2 2.2 0 0 1 4.4 0V21" fill="#7a5ab8"/><rect x="11" y="11.5" width="2" height="2.6" rx="1" fill="${INK}" stroke="none"/>`,
  wrench: `<g transform="rotate(45 12 12)"><path d="M7.5 6a4.5 4.5 0 0 0 3 4.24V20.5a1.5 1.5 0 0 0 3 0V10.24A4.5 4.5 0 0 0 16.5 6c0-1.2-.5-2.4-1.3-3.2V6.5H8.8V2.8C8 3.6 7.5 4.8 7.5 6z" fill="#a9bec4"/></g>`,
  pill: `<g transform="rotate(-45 12 12)"><path d="M12 7.5H8.5a4.5 4.5 0 0 0 0 9H12z" fill="#ff6a9a"/><path d="M12 7.5h3.5a4.5 4.5 0 0 1 0 9H12z" fill="#fff"/>
    <path d="M6.5 10.2a2.2 2.2 0 0 1 1.6-.9" stroke="#fff" stroke-width="1.2"/></g>`,
  flame: `<path d="M12 21.5c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.3-5.4 3.6-8 .9 1.4 1.5 2.8 1.6 4.2C12.6 9.8 13.5 6 12.6 2.5c3.7 2 6.9 6.5 6.9 11.6 0 4.3-3.1 7.4-7.5 7.4z" fill="#ff7a3d"/>
    <path d="M12 21.5c-1.9 0-3.2-1.3-3.2-3.1 0-1.8 1.3-3 2.3-4.6.9 1.1 1.4 1.7 1.8 2.8.5-.8.8-1.6.9-2.6 1.2 1.2 1.9 2.6 1.9 4.2 0 1.9-1.6 3.3-3.7 3.3z" fill="#ffd84a" stroke="none"/>`,
  snowflake: line(snowflake(), "#8fd6ff", 1.7),
  swirl: line("M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-3 3 4.5 4.5 0 0 1-4.5-4.5 6 6 0 0 1 6-6 7.5 7.5 0 0 1 7.5 7.5", "#3fa9ff", 1.8),
  pencil: `<g transform="rotate(45 12 12)"><rect x="9.5" y="2" width="5" height="14" rx=".6" fill="#ffd84a"/><path d="M9.5 16h5L12 21z" fill="#ffd2b0"/>
    <path d="M11.3 19.6L12 21l.7-1.4z" fill="${INK}"/><rect x="9.5" y="2" width="5" height="3" rx=".6" fill="#ff6a9a"/></g>`,
  info: `<circle cx="12" cy="12" r="9.2" fill="#3fa9ff"/><circle cx="12" cy="7.6" r="1.4" fill="#fff" stroke="none"/><path d="M12 11v6.2" stroke="#fff" stroke-width="2.6"/>`,
  happy: `${FACE("#ffd84a")}${EYES}<path d="M8 13.6c1 2 2.4 3 4 3s3-1 4-3" stroke="${INK}" stroke-width="1.5"/>`,
  worried: `${FACE("#ffd84a")}${EYES}<path d="M7.4 7.6l2.6-1M16.6 7.6L14 6.6" stroke="${INK}" stroke-width="1.3"/>
    <path d="M8.6 17c1-1.4 2.1-2 3.4-2s2.4.6 3.4 2" stroke="${INK}" stroke-width="1.5"/>`,
  sick: `${FACE("#c4ee9c")}<path d="M7.6 10.4h2.8M13.6 10.4h2.8" stroke="${INK}" stroke-width="1.5"/>
    <path d="M8 15.6c.7-.8 1.3-.8 2 0s1.3.8 2 0 1.3-.8 2 0 1.3.8 2 0" stroke="${INK}" stroke-width="1.4"/>`,
  warning: `<path d="M12 3.2L21.8 20.2H2.2z" fill="#ffb020"/><path d="M12 9.3v5.2" stroke="${INK}" stroke-width="2.2"/><circle cx="12" cy="17.3" r="1.2" fill="${INK}" stroke="none"/>`,
  star: `<path d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="#ffd84a"/>
    <path d="M9.4 9.6l1.3-.2" stroke="#fff" stroke-width="1.3"/>`,
  money: `<rect x="2.5" y="6.5" width="19" height="11" rx="2" fill="#8be0a8"/><circle cx="12" cy="12" r="3" fill="#e9fff2"/>
    <path d="M12 10.3v3.4" stroke="#2a9d5c" stroke-width="1.4"/><circle cx="6" cy="12" r=".9" fill="#2a9d5c" stroke="none"/><circle cx="18" cy="12" r=".9" fill="#2a9d5c" stroke="none"/>`,
  flower: `${[0, 1, 2, 3, 4]
    .map((i) => {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      return `<circle cx="${(12 + 4.8 * Math.cos(a)).toFixed(2)}" cy="${(12 + 4.8 * Math.sin(a)).toFixed(2)}" r="3.8" fill="#ffc2da"/>`;
    })
    .join("")}<circle cx="12" cy="12" r="3" fill="#ffd84a"/>`,
} as const;

export type IconName = keyof typeof ICONS;

/** inline SVG markup for an icon */
export function icon(name: IconName, cls = "") {
  return `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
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
