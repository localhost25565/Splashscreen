// Picture-in-picture on desktop Chrome and Edge (and the app installed from them): the live tank moves into a small
// window that floats above every other app (the Document Picture-in-Picture API), and comes back when that window
// closes. Other browsers don't have the API, so there it is never offered.

interface DocumentPip {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  window: Window | null;
}
const docPip = () => (window as unknown as { documentPictureInPicture?: DocumentPip }).documentPictureInPicture;

/** this browser can float the tank in its own window */
export const pipSupported = () => !!docPip();

export class TankPip {
  /** the floating window while it is open */
  win: Window | null = null;
  private opening = false;
  private home: { parent: Node; next: Node | null } | null = null;

  /** `el` is what moves into the window (the tank's canvas and its overlays); `opened` and `closed` follow it there and back */
  constructor(private el: HTMLElement, private hooks: { opened(win: Window): void; closed(): void }) {}

  get isOpen() {
    return !!this.win;
  }

  /** open the window and move the tank into it (needs a click or key press); false if it couldn't open */
  async open(width: number, height: number): Promise<boolean> {
    const api = docPip();
    if (!api || this.win || this.opening) return false;
    this.opening = true;
    let win: Window;
    try {
      win = await api.requestWindow({ width, height });
    } catch {
      return false; // not allowed right now (no user gesture, or the browser refused)
    } finally {
      this.opening = false;
    }
    const doc = win.document;
    doc.title = document.title;
    copyStyles(doc);
    // the page's graphics setting picks the vignette the tank's overlay draws (:root[data-gfx])
    for (const a of Array.from(document.documentElement.attributes)) if (a.name.startsWith("data-")) doc.documentElement.setAttribute(a.name, a.value);
    doc.body.style.cssText = "margin:0;overflow:hidden;background:#1d3b42;";
    this.home = { parent: this.el.parentNode!, next: this.el.nextSibling };
    doc.body.append(this.el);
    this.win = win;
    // closed by its own button, by close(), or by the page going away: the tank goes back where it was
    win.addEventListener("pagehide", () => this.putBack(), { once: true });
    this.hooks.opened(win);
    return true;
  }

  close() {
    this.win?.close(); // (its pagehide puts the tank back)
  }

  private putBack() {
    if (!this.win) return;
    this.win = null;
    if (this.home) this.home.parent.insertBefore(this.el, this.home.next);
    this.home = null;
    this.hooks.closed();
  }
}

/** the page's styles, copied into the window (the tank's canvas and overlays are styled by them) */
function copyStyles(doc: Document) {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const style = doc.createElement("style");
      style.textContent = Array.from(sheet.cssRules, (r) => r.cssText).join("\n");
      doc.head.append(style);
    } catch {
      // a sheet from another origin can't be read: link to it instead
      if (!sheet.href) continue;
      const link = doc.createElement("link");
      link.rel = "stylesheet";
      link.href = sheet.href;
      doc.head.append(link);
    }
  }
}
