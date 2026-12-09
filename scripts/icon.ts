// Procedural app icon: draws a round glass fish bowl of water, pixel by pixel,
// and encodes it as PNG. No image files live in the repo; icons are generated at build time.
import { deflateSync } from "node:zlib";

type RGB = [number, number, number];
const hex = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

const WATER_TOP = hex(0x3aa3ad), WATER_BOT = hex(0x14424c), SAND = hex(0xe6cf98), WHITE = hex(0xffffff);
const BG0 = hex(0x7fd1d6), BG1 = hex(0x2a7f8c), GLASS = hex(0xeaf9fb);
const BCX = 0.5, BCY = 0.56, BR = 0.36, RIM_Y = 0.27;

/** colour at (u, v) in [0,1]², v down: a round glass bowl of water. Everything sits inside the maskable safe circle. */
function shade(u: number, v: number): RGB {
  let c = mix(BG0, BG1, v);
  // soft shadow under the bowl
  const sh = Math.hypot((u - 0.5) / 0.3, (v - 0.9) / 0.04);
  if (sh < 1) c = mix(c, hex(0x14424c), 0.35 * (1 - sh));

  const d = Math.hypot(u - BCX, v - BCY);
  const inBowl = d < BR && v > RIM_Y;
  if (inBowl) {
    // water
    const water = 0.33;
    c = v > water ? mix(WATER_TOP, WATER_BOT, clamp01((v - water) / 0.6)) : mix(BG0, GLASS, 0.5);
    if (v > water) {
      const ray = Math.max(0, Math.sin((u + v * 0.35) * 18) * 0.5 + 0.5) ** 6 * (1 - v) * 0.12;
      c = mix(c, WHITE, ray);
      // sand at the bottom of the bowl
      if (v > 0.82 - Math.sin(u * 9) * 0.01) c = mix(SAND, hex(0xc9ad72), clamp01((v - 0.82) * 5));
    }
    // glass: darker edge ring + highlight arc on the upper left
    c = mix(c, GLASS, clamp01((d - (BR - 0.025)) / 0.025) * 0.55);
    const hl = Math.abs(Math.hypot(u - BCX, v - BCY) - (BR - 0.06));
    if (hl < 0.014 && u < BCX - 0.12 && v < BCY - 0.02 && v > BCY - 0.24) c = mix(c, WHITE, 0.7);
  }
  // rim: a lip across the opening
  const rimHalf = Math.sqrt(Math.max(0, BR * BR - (RIM_Y - BCY) ** 2));
  if (Math.abs(v - RIM_Y) < 0.016 && Math.abs(u - BCX) < rimHalf + 0.018) c = GLASS;
  // bowl outline
  if (d < BR + 0.012 && d > BR - 0.002 && v > RIM_Y) c = GLASS;
  return c;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Uint8Array) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Render a size×size opaque PNG (4×4 supersampled for smooth edges). */
export function iconPng(size: number): Uint8Array {
  const SS = 4;
  const raw = new Uint8Array(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    const row = y * (size * 3 + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const c = shade((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size);
          r += c[0]; g += c[1]; b += c[2];
        }
      const n = SS * SS, o = row + 1 + x * 3;
      raw[o] = Math.round(r / n); raw[o + 1] = Math.round(g / n); raw[o + 2] = Math.round(b / n);
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, size);
  dv.setUint32(4, size);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }
  return out;
}
