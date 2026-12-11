// A fixed row of equal-width tabs with a sliding highlight, over a page you can swipe left/right
// to change tab. Used by Supplies and Tank.
// The page is whatever `render` puts in `body` as its first child; it slides in from the side of its tab.
import { icon, type IconName } from "./icons";

export class SwipeTabs {
  index = 0;
  private ink: HTMLElement;
  private buttons: HTMLButtonElement[] = [];
  /** swiping the body changes tab only while this says so (a sheet that also shows other pages turns it off there) */
  enabled = () => true;

  constructor(
    tabsEl: HTMLElement,
    private body: HTMLElement,
    private tabs: [label: string, ic: IconName][],
    private render: () => void,
  ) {
    tabsEl.classList.add("tabs");
    tabsEl.style.setProperty("--n", String(tabs.length));
    tabs.forEach(([label, ic], i) => {
      const b = document.createElement("button");
      b.className = "tab";
      b.innerHTML = `${icon(ic)}<span></span>`;
      b.querySelector("span")!.textContent = label;
      b.addEventListener("click", () => this.go(i));
      tabsEl.appendChild(b);
      this.buttons.push(b);
    });
    this.ink = document.createElement("i");
    this.ink.className = "tab-ink";
    tabsEl.appendChild(this.ink);
    body.classList.add("swipe-body");
    this.swipe();
  }

  /** mark the active tab and park the highlight under it (call from render) */
  sync() {
    this.buttons.forEach((b, i) => b.classList.toggle("active", i === this.index));
    this.setInk(this.index, true);
  }

  /** the current page element */
  get page() {
    return this.body.firstElementChild as HTMLElement | null;
  }

  private setInk(pos: number, animate: boolean) {
    this.ink.style.transition = animate ? "" : "none";
    this.ink.style.transform = `translateX(${pos * 100}%)`;
  }

  /** switch tab; the new page slides in from its side (from = where the old page was dragged to, px) */
  go(i: number, from = 0) {
    if (i === this.index || i < 0 || i >= this.tabs.length) return;
    const dir = Math.sign(i - this.index);
    this.index = i;
    this.render();
    this.body.scrollTop = 0;
    const page = this.page;
    if (!page) return;
    page.style.transition = "none";
    page.style.transform = `translateX(${dir * this.body.clientWidth + from}px)`;
    void page.offsetWidth;
    page.style.transition = "transform 0.24s cubic-bezier(.2,.8,.3,1)";
    page.style.transform = "translateX(0)";
  }

  /** Swipe the page left/right to change tabs. Vertical drags still scroll it; sliders and text fields are left alone. */
  private swipe() {
    const body = this.body;
    let pid = -1, x0 = 0, y0 = 0, dx = 0, t0 = 0, mode: "" | "x" | "y" = "";
    let page: HTMLElement | null = null;
    // thumbnails would start the browser's own image drag (and cancel the swipe)
    body.addEventListener("dragstart", (e) => e.preventDefault());
    body.addEventListener("pointerdown", (e) => {
      if (pid !== -1 || (e.pointerType === "mouse" && e.button !== 0) || !this.enabled()) return;
      if ((e.target as HTMLElement).closest("input, textarea, [role=slider]")) return;
      pid = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      t0 = e.timeStamp;
      mode = "";
      page = this.page;
    });
    body.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid || !page) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      if (!mode) {
        if (Math.hypot(mx, my) < 10) return;
        mode = Math.abs(mx) > Math.abs(my) * 1.2 ? "x" : "y";
        if (mode === "x") {
          body.setPointerCapture(pid);
          page.style.transition = "none";
        }
      }
      if (mode !== "x") return;
      const i = this.index;
      // rubber-band past the first / last tab
      dx = (i === 0 && mx > 0) || (i === this.tabs.length - 1 && mx < 0) ? mx * 0.3 : mx;
      page.style.transform = `translateX(${dx}px)`;
      this.setInk(i - dx / body.clientWidth, false);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      const p = page, wasX = mode === "x";
      pid = -1;
      mode = "";
      page = null;
      if (!wasX || !p) return;
      const w = body.clientWidth;
      const fast = Math.abs(dx) / Math.max(1, e.timeStamp - t0) > 0.5;
      const i = this.index, next = i - Math.sign(dx);
      if (e.type === "pointerup" && (Math.abs(dx) > w * 0.3 || (fast && Math.abs(dx) > 40)) && next >= 0 && next < this.tabs.length) {
        this.go(next, dx);
      } else {
        p.style.transition = "transform 0.2s ease-out";
        p.style.transform = "translateX(0)";
        this.setInk(i, true);
      }
      // a drag is not a tap: don't let it press a button on the page
      if (Math.abs(dx) > 6) {
        const eat = (c: Event) => (c.stopPropagation(), c.preventDefault());
        body.addEventListener("click", eat, { capture: true, once: true });
        setTimeout(() => body.removeEventListener("click", eat, { capture: true }), 60); // no click came: don't eat the next tap
      }
    };
    body.addEventListener("pointerup", end);
    body.addEventListener("pointercancel", end);
  }
}
