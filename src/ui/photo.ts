// The player's own picture in the sideboard frame: hold its window, pick a photo, crop it, and it is shrunk here on the device
// to a small WebP (or JPEG) data URL that lives in the save file (so it goes along with backups too). With a player name,
// it is uploaded along with the tanks so friends who visit see it in the frame (net/multiplayer.ts).

/** the window's shape, and the size the cropped picture is saved at */
const W = 150, H = 250;
/** what a new picture is squeezed down to, in characters of data URL */
const TARGET_CHARS = 5_000;
/** longest data URL accepted from a save: the save is rewritten every few seconds and browsers give it only a few MB */
export const PHOTO_MAX_CHARS = 40_000;
const PHOTO_URL = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

/** is this (from a save or a backup file) a picture we wrote ourselves? */
export const isPhoto = (v: unknown): v is string => typeof v === "string" && v.length <= PHOTO_MAX_CHARS && PHOTO_URL.test(v);

/** read a picture file; rejects if it can't be read as a picture */
export async function loadPhoto(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // (the browser applies the photo's own rotation)
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** squeeze the cropped picture into a small data URL */
function compress(canvas: HTMLCanvasElement): string {
  // WebP is about a third smaller; browsers that can't write it (Safari) hand back a PNG, so use JPEG there
  const type = canvas.toDataURL("image/webp").startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
  // start at a modest quality and step down until it's small enough (a very busy picture keeps the last try)
  let out = "";
  for (const q of [0.45, 0.35, 0.25, 0.18, 0.12, 0.08]) {
    out = canvas.toDataURL(type, q);
    if (out.length <= TARGET_CHARS) break;
  }
  return out;
}

/** how far in the crop can zoom */
const MAX_ZOOM = 4;

/**
 * The crop popup: the picture in the window's shape, dragged to move it and pinched, scrolled or slid to zoom.
 * "Use picture" hands the compressed result to `onDone`.
 */
export function cropPopup(img: HTMLImageElement, onDone: (url: string) => void) {
  if (document.getElementById("confirmPopup")) return;
  const wrap = document.createElement("div");
  wrap.id = "confirmPopup";
  wrap.innerHTML = `<div class="pill"><h2>Crop your picture</h2><p>Drag to move it, pinch or use the slider to zoom.</p><canvas class="crop" width="${W * 2}" height="${H * 2}"></canvas><input class="crop-zoom" type="range" min="1" max="${MAX_ZOOM}" step="0.01" value="1" aria-label="Zoom"><div class="actions"><button class="btn cancel">Cancel</button><button class="btn primary use">Use picture</button></div></div>`;
  const view = wrap.querySelector("canvas")!;
  const slider = wrap.querySelector<HTMLInputElement>(".crop-zoom")!;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const cover = Math.max(W / iw, H / ih); // at zoom 1 the picture just fills the window
  let zoom = 1, cx = iw / 2, cy = ih / 2; // the point of the picture at the window's middle

  const draw = (canvas: HTMLCanvasElement) => {
    const ctx = canvas.getContext("2d")!;
    const k = cover * zoom * (canvas.width / W);
    ctx.fillStyle = "#fff"; // see-through pictures get white paper, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, canvas.width / 2 - cx * k, canvas.height / 2 - cy * k, iw * k, ih * k);
  };
  /** keep the window filled, then redraw */
  const update = () => {
    const halfW = W / 2 / (cover * zoom), halfH = H / 2 / (cover * zoom);
    cx = Math.min(iw - halfW, Math.max(halfW, cx));
    cy = Math.min(ih - halfH, Math.max(halfH, cy));
    draw(view);
  };
  const setZoom = (z: number) => {
    zoom = Math.min(MAX_ZOOM, Math.max(1, z));
    slider.value = String(zoom);
    slider.style.setProperty("--fill", `${((zoom - 1) / (MAX_ZOOM - 1)) * 100}%`); // the pink part of the track
    update();
  };

  const pointers = new Map<number, { x: number; y: number }>();
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  view.addEventListener("pointerdown", (e) => {
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  view.addEventListener("pointermove", (e) => {
    const last = pointers.get(e.pointerId);
    if (!last) return;
    const before = pointers.size === 2 ? gap() : 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // screen px -> picture px
    const k = (cover * zoom * view.clientWidth) / W;
    cx -= (e.clientX - last.x) / k / pointers.size;
    cy -= (e.clientY - last.y) / k / pointers.size;
    if (before > 8) setZoom((zoom * gap()) / before);
    else update();
  });
  const lift = (e: PointerEvent) => pointers.delete(e.pointerId);
  view.addEventListener("pointerup", lift);
  view.addEventListener("pointercancel", lift);
  view.addEventListener("wheel", (e) => {
    e.preventDefault();
    setZoom(zoom * Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  slider.addEventListener("input", () => setZoom(+slider.value));

  const close = () => wrap.remove();
  wrap.querySelector(".cancel")!.addEventListener("click", close);
  wrap.querySelector(".use")!.addEventListener("click", () => {
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    draw(out);
    close();
    onDone(compress(out));
  });
  document.getElementById("app")!.appendChild(wrap);
  setZoom(1);
}

/** The popup for the frame: choose a picture, put the fish drawing back, or cancel. */
export function photoPopup(hasPhoto: boolean, onPick: (file: File) => void, onRemove: () => void) {
  if (document.getElementById("confirmPopup")) return;
  const wrap = document.createElement("div");
  wrap.id = "confirmPopup";
  wrap.innerHTML = `<div class="pill"><h2>Picture frame</h2><p>Put your own picture in the frame. It's shrunk on this device and kept with your saved game. Friends who visit your tank will see it too.</p><input type="file" accept="image/*" hidden><div class="choices"><button class="btn choice choose">Choose a picture</button>${hasPhoto ? '<button class="btn choice remove">Bring back the fish drawing</button>' : ""}</div><div class="actions"><button class="btn cancel">Cancel</button></div></div>`;
  const close = () => wrap.remove();
  const input = wrap.querySelector("input")!;
  wrap.querySelector(".choose")!.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;
    close();
    onPick(file);
  });
  wrap.querySelector(".remove")?.addEventListener("click", () => {
    close();
    onRemove();
  });
  wrap.querySelector(".cancel")!.addEventListener("click", close);
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  document.getElementById("app")!.appendChild(wrap);
}
