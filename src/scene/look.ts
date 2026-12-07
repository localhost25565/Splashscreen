// Tank looks: back-panel backgrounds (painted on a canvas) and substrate colours.
import * as THREE from "three";

export interface BackgroundDef {
  id: string;
  name: string;
  /** swatch gradient for the picker (top, bottom) */
  swatch: [string, string];
  /** shop price in cents (0 = owned from the start) */
  price: number;
  blurb: string;
  paint(c: CanvasRenderingContext2D, w: number, h: number): void;
}

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function gradient(c: CanvasRenderingContext2D, h: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, 0, 0, h);
  for (const [t, col] of stops) g.addColorStop(t, col);
  return g;
}

function branchCoral(c: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, w: number, depth: number, col: string, r: () => number) {
  if (depth === 0 || len < 4) return;
  const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
  c.strokeStyle = col;
  c.lineWidth = w;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
  branchCoral(c, x2, y2, len * 0.72, ang - 0.5 - r() * 0.3, w * 0.75, depth - 1, col, r);
  branchCoral(c, x2, y2, len * 0.72, ang + 0.5 + r() * 0.3, w * 0.75, depth - 1, col, r);
}

export const BACKGROUNDS: BackgroundDef[] = [
  {
    id: "classic",
    name: "Classic Blue",
    swatch: ["#3c8fa6", "#15546a"],
    price: 0,
    blurb: "The original blue.",
    paint(c, w, h) {
      c.fillStyle = gradient(c, h, [[0, "#3c8fa6"], [1, "#15546a"]]);
      c.fillRect(0, 0, w, h);
    },
  },
  {
    id: "ocean",
    name: "Deep Ocean",
    swatch: ["#2d86d0", "#06204a"],
    price: 400,
    blurb: "Deep blue with light rays.",
    paint(c, w, h) {
      c.fillStyle = gradient(c, h, [[0, "#2d86d0"], [0.55, "#0f4a8c"], [1, "#06204a"]]);
      c.fillRect(0, 0, w, h);
      const r = rand(7);
      for (let i = 0; i < 6; i++) {
        const x = r() * w, top = 20 + r() * 40, spread = 40 + r() * 60;
        const g = c.createLinearGradient(0, 0, 0, h * 0.85);
        g.addColorStop(0, "rgba(190,235,255,0.35)");
        g.addColorStop(1, "rgba(190,235,255,0)");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - top / 2, 0);
        c.lineTo(x + top / 2, 0);
        c.lineTo(x + spread + 20, h * 0.85);
        c.lineTo(x - spread + 20, h * 0.85);
        c.fill();
      }
      c.fillStyle = "rgba(210,240,255,0.35)";
      for (let i = 0; i < 40; i++) {
        c.beginPath();
        c.arc(r() * w, r() * h, 1 + r() * 2.5, 0, Math.PI * 2);
        c.fill();
      }
    },
  },
  {
    id: "reef",
    name: "Coral Reef",
    swatch: ["#2aa6b8", "#d86a8a"],
    price: 600,
    blurb: "A painted coral garden.",
    paint(c, w, h) {
      c.fillStyle = gradient(c, h, [[0, "#3aa9c0"], [0.7, "#1f7e94"], [1, "#165f74"]]);
      c.fillRect(0, 0, w, h);
      const r = rand(23);
      // distant rocks
      c.fillStyle = "rgba(20,70,90,0.55)";
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.ellipse(60 + i * (w / 4.5), h, 70 + r() * 40, 60 + r() * 60, 0, Math.PI, 0);
        c.fill();
      }
      const cols = ["#e8607f", "#f2994a", "#b06ad6", "#f2c94c"];
      for (let i = 0; i < 9; i++) {
        const x = 20 + (i + r() * 0.6) * (w / 9);
        branchCoral(c, x, h + 4, 42 + r() * 40, (r() - 0.5) * 0.5, 7 + r() * 4, 4, cols[i % cols.length], r);
      }
      // brain / dome corals
      for (let i = 0; i < 6; i++) {
        const x = 30 + r() * (w - 60), rad = 16 + r() * 18;
        c.fillStyle = ["#e8809a", "#f4b15a", "#9b7fe0"][i % 3];
        c.beginPath();
        c.arc(x, h + 2, rad, Math.PI, 0);
        c.fill();
        c.strokeStyle = "rgba(0,0,0,0.12)";
        c.lineWidth = 2;
        for (let k = 1; k < 3; k++) {
          c.beginPath();
          c.arc(x, h + 2, rad * (k / 3), Math.PI, 0);
          c.stroke();
        }
      }
      // sea fans
      for (let i = 0; i < 3; i++) {
        const x = 80 + r() * (w - 160);
        c.fillStyle = "rgba(235,90,130,0.8)";
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x - 36, h - 90 - r() * 30);
        c.quadraticCurveTo(x, h - 130, x + 36, h - 90 - r() * 30);
        c.fill();
      }
    },
  },
  {
    id: "lava",
    name: "Lava Cave",
    swatch: ["#3a3030", "#e8541c"],
    price: 600,
    blurb: "Dark rock with glowing lava cracks.",
    paint(c, w, h) {
      c.fillStyle = "#231c1c";
      c.fillRect(0, 0, w, h);
      const r = rand(99);
      for (let i = 0; i < 140; i++) {
        const x = r() * w, y = r() * h, rad = 18 + r() * 44;
        const v = 28 + Math.floor(r() * 30);
        c.fillStyle = `rgb(${v + 6},${v},${v - 2})`;
        c.beginPath();
        const n = 6 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2, rr = rad * (0.7 + r() * 0.4);
          const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
          if (k) c.lineTo(px, py);
          else c.moveTo(px, py);
        }
        c.fill();
      }
      // glowing lava cracks
      for (let i = 0; i < 7; i++) {
        let x = r() * w, y = r() * h * 0.5;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 9; k++) {
          x += (r() - 0.5) * 60;
          y += 16 + r() * 30;
          c.lineTo(x, y);
        }
        c.shadowColor = "#ff7a1a";
        c.shadowBlur = 14;
        c.strokeStyle = "#ff8a2a";
        c.lineWidth = 2 + r() * 2;
        c.stroke();
        c.shadowBlur = 0;
        c.strokeStyle = "#ffd070";
        c.lineWidth = 1;
        c.stroke();
      }
      c.fillStyle = gradient(c, h, [[0, "rgba(0,0,0,0.35)"], [0.6, "rgba(0,0,0,0)"], [1, "rgba(255,90,20,0.28)"]]);
      c.fillRect(0, 0, w, h);
    },
  },
  {
    id: "sunset",
    name: "Sunset",
    swatch: ["#6a3fa0", "#ff9a4a"],
    price: 500,
    blurb: "A warm sunset sky.",
    paint(c, w, h) {
      c.fillStyle = gradient(c, h, [[0, "#3c2a78"], [0.35, "#a8467f"], [0.65, "#ff7a55"], [1, "#ffc36a"]]);
      c.fillRect(0, 0, w, h);
      const sun = c.createRadialGradient(w * 0.7, h * 0.7, 4, w * 0.7, h * 0.7, h * 0.45);
      sun.addColorStop(0, "rgba(255,250,210,1)");
      sun.addColorStop(0.18, "rgba(255,226,150,0.95)");
      sun.addColorStop(1, "rgba(255,150,80,0)");
      c.fillStyle = sun;
      c.fillRect(0, 0, w, h);
      const r = rand(5);
      c.fillStyle = "rgba(255,200,190,0.35)";
      for (let i = 0; i < 5; i++) c.fillRect(r() * w * 0.8, 30 + r() * h * 0.4, 80 + r() * 140, 6 + r() * 6);
      c.fillStyle = "rgba(60,30,70,0.75)";
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) c.lineTo(x, h - 28 - Math.abs(Math.sin(x * 0.02) * 22) - r() * 6);
      c.lineTo(w, h);
      c.fill();
    },
  },
  {
    id: "night",
    name: "Night Sky",
    swatch: ["#0a1030", "#2a3a80"],
    price: 500,
    blurb: "Stars and a full moon.",
    paint(c, w, h) {
      c.fillStyle = gradient(c, h, [[0, "#050818"], [0.6, "#101c4a"], [1, "#27408a"]]);
      c.fillRect(0, 0, w, h);
      const r = rand(31);
      for (let i = 0; i < 160; i++) {
        c.fillStyle = `rgba(255,255,${220 + Math.floor(r() * 35)},${0.3 + r() * 0.7})`;
        const s = r() < 0.1 ? 2.2 : 1.2;
        c.fillRect(r() * w, r() * h * 0.9, s, s);
      }
      const m = c.createRadialGradient(w * 0.22, h * 0.28, 6, w * 0.22, h * 0.28, 90);
      m.addColorStop(0, "rgba(255,255,235,0.5)");
      m.addColorStop(1, "rgba(255,255,235,0)");
      c.fillStyle = m;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#f6f3dc";
      c.beginPath();
      c.arc(w * 0.22, h * 0.28, 24, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(190,185,160,0.5)";
      for (const [dx, dy, rr] of [[-7, -5, 6], [8, 6, 4.5], [-4, 10, 3]]) {
        c.beginPath();
        c.arc(w * 0.22 + dx, h * 0.28 + dy, rr, 0, Math.PI * 2);
        c.fill();
      }
    },
  },
];

export const backgroundById = (id: string) => BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];

const texCache = new Map<string, THREE.CanvasTexture>();
export function backgroundTexture(id: string) {
  const def = backgroundById(id);
  let t = texCache.get(def.id);
  if (!t) {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 346;
    def.paint(cv.getContext("2d")!, cv.width, cv.height);
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(def.id, t);
  }
  return t;
}

// ------------------------------------------------------------------ substrate

export interface SubstrateDef {
  id: string;
  name: string;
  a: number;
  b: number;
  accent: number;
  /** pebble / bead colours mixed in per spot */
  speck?: number[];
  speckAmt?: number;
  /** speckle cells per world unit (bigger = finer grain) */
  grain?: number;
  skirtTop: number;
  skirtBottom: number;
  price: number;
  blurb: string;
}

export const SUBSTRATES: SubstrateDef[] = [
  { id: "sand", name: "Sand", price: 0, blurb: "Soft natural sand.", a: 0xe8d3a2, b: 0xc9a978, accent: 0xa7c1c4, skirtTop: 0xd6bb88, skirtBottom: 0xae8c5e },
  { id: "black", name: "Black Sand", price: 300, blurb: "Dark sand that makes colours pop.", a: 0x2b2b30, b: 0x141418, accent: 0x4a4a55, speck: [0x5a5a66, 0x3a3a44], speckAmt: 0.5, grain: 12, skirtTop: 0x2a2a2e, skirtBottom: 0x111114 },
  { id: "white", name: "White Sand", price: 300, blurb: "Bright white sand.", a: 0xf4efe3, b: 0xdcd5c4, accent: 0xcfe3ea, skirtTop: 0xeae4d4, skirtBottom: 0xc9c1ae },
  { id: "gravel", name: "Gravel", price: 400, blurb: "Mixed brown gravel.", a: 0x9a8268, b: 0x6e5a48, accent: 0xb9b2a3, speck: [0xd9cfc0, 0x4a3d32, 0xa08a6f, 0x7d8080, 0xb59a74], speckAmt: 0.85, grain: 11, skirtTop: 0x8a7560, skirtBottom: 0x5b4a3b },
  { id: "river", name: "River Pebbles", price: 500, blurb: "Smooth river stones.", a: 0x7d8a8c, b: 0x5c6a6e, accent: 0x9bb0b0, speck: [0xa8b4b0, 0x6b6460, 0xc9bfae, 0x4f5d63, 0x8a9a8e, 0xb08f70], speckAmt: 0.9, grain: 4.5, skirtTop: 0x76827f, skirtBottom: 0x4c5a5c },
  { id: "neon", name: "Neon Beads", price: 600, blurb: "Glowing pink, blue and green beads.", a: 0x303050, b: 0x20203a, accent: 0x6060a0, speck: [0xff4fa3, 0x35d6ff, 0x7dff5a, 0xffe14a, 0xb06bff], speckAmt: 1, grain: 14, skirtTop: 0x9a5fd0, skirtBottom: 0x4a68c0 },
  { id: "volcanic", name: "Volcanic Red", price: 400, blurb: "Deep red volcanic sand.", a: 0x8f2a1c, b: 0x5a1610, accent: 0xff7a3a, speck: [0x2a0f0c, 0xc0402a, 0x6a1c12], speckAmt: 0.6, grain: 9, skirtTop: 0x7a2418, skirtBottom: 0x3e0f0b },
  { id: "blue", name: "Ocean Blue", price: 400, blurb: "Ocean blue sand.", a: 0x2f6fb8, b: 0x1a4a8a, accent: 0x7fc8ff, speck: [0x5fb0f0, 0x153e78], speckAmt: 0.4, grain: 9, skirtTop: 0x2a64a8, skirtBottom: 0x153f78 },
];

export const substrateById = (id: string) => SUBSTRATES.find((s) => s.id === id) ?? SUBSTRATES[0];

const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Colour of the substrate at floor position (x, z). */
export function substrateColor(def: SubstrateDef, x: number, z: number, out: THREE.Color) {
  const n = Math.sin(x * 7.1 + z * 3.3) * Math.sin(z * 6.3 - x * 2.1);
  out.setHex(def.a).lerp(_t.setHex(def.b), n * 0.5 + 0.5);
  if (n > 0.75) out.lerp(_t.setHex(def.accent), 0.5);
  if (def.speck) {
    const g = def.grain ?? 10;
    const h = hash(Math.floor(x * g), Math.floor(z * g));
    out.lerp(_t.setHex(def.speck[Math.floor(h * def.speck.length)]), (def.speckAmt ?? 0.5) * (0.65 + 0.35 * hash(x * 40, z * 40)));
  }
  return out;
}

/** Colour of the front skirt (the bed seen through the glass). */
export function skirtColor(def: SubstrateDef, x: number, top: boolean, out: THREE.Color) {
  out.setHex(top ? def.skirtTop : def.skirtBottom);
  if (def.speck) {
    const h = hash(Math.floor(x * (def.grain ?? 10)), top ? 1 : 2);
    out.lerp(_t.setHex(def.speck[Math.floor(h * def.speck.length)]), (def.speckAmt ?? 0.5) * 0.7);
  }
  return out;
}
const _t = new THREE.Color();

/** Shop thumbnail data-URL for a substrate (a patch of its floor colours). */
export function substrateThumb(def: SubstrateDef) {
  const cv = document.createElement("canvas");
  cv.width = 160;
  cv.height = 120;
  const c = cv.getContext("2d")!;
  const col = new THREE.Color();
  for (let y = 0; y < 120; y += 2)
    for (let x = 0; x < 160; x += 2) {
      substrateColor(def, x / 40, y / 40, col);
      c.fillStyle = "#" + col.getHexString();
      c.fillRect(x, y, 2, 2);
    }
  return cv.toDataURL();
}
