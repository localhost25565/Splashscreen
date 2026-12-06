// Virtual joystick + hold buttons + keyboard + drag-look for 3D POV mode.
import type { PlayerInput } from "../controls/player";
import { $ } from "./hud";

export class PovControls {
  readonly input: PlayerInput = { moveX: 0, moveY: 0, vertical: 0, lookX: 0, lookY: 0, boost: false };
  private joy = { x: 0, y: 0, id: -1 };
  private keys = new Set<string>();
  private holdUp = false;
  private holdDown = false;
  private lookId = -1;
  private lastX = 0;
  private lastY = 0;
  enabled = false;
  onExit: () => void = () => {};

  constructor(view: HTMLElement) {
    const base = $("joy");
    const knob = $("joyKnob");
    const R = 46;
    const setKnob = (x: number, y: number) => {
      knob.style.transform = `translate(${x * R}px, ${y * R}px)`;
    };
    base.addEventListener("pointerdown", (e) => {
      this.joy.id = e.pointerId;
      base.setPointerCapture(e.pointerId);
      move(e);
    });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== this.joy.id) return;
      const r = base.getBoundingClientRect();
      let x = (e.clientX - (r.left + r.width / 2)) / R;
      let y = (e.clientY - (r.top + r.height / 2)) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.joy.x = x;
      this.joy.y = y;
      setKnob(x, y);
    };
    base.addEventListener("pointermove", move);
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.joy.id) return;
      this.joy = { x: 0, y: 0, id: -1 };
      setKnob(0, 0);
    };
    base.addEventListener("pointerup", end);
    base.addEventListener("pointercancel", end);

    const hold = (id: string, set: (v: boolean) => void) => {
      const el = $(id);
      el.addEventListener("pointerdown", (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); set(true); });
      const off = () => set(false);
      el.addEventListener("pointerup", off);
      el.addEventListener("pointercancel", off);
      el.addEventListener("lostpointercapture", off);
    };
    hold("btnUp", (v) => (this.holdUp = v));
    hold("btnDown", (v) => (this.holdDown = v));
    $("btnBoost").addEventListener("pointerdown", (e) => { e.preventDefault(); this.input.boost = true; });
    $("btnExit").addEventListener("click", () => this.onExit());

    // drag anywhere on the 3D view to look around
    view.addEventListener("pointerdown", (e) => {
      if (!this.enabled || this.lookId !== -1) return;
      this.lookId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    view.addEventListener("pointermove", (e) => {
      if (!this.enabled || e.pointerId !== this.lookId) return;
      this.input.lookX += e.clientX - this.lastX;
      this.input.lookY += e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    const lookEnd = (e: PointerEvent) => { if (e.pointerId === this.lookId) this.lookId = -1; };
    view.addEventListener("pointerup", lookEnd);
    view.addEventListener("pointercancel", lookEnd);

    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      this.keys.add(e.code);
      if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") { this.input.boost = true; e.preventDefault(); }
      if (e.code === "Escape") this.onExit();
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  /** Merge keyboard + touch into input each frame. */
  poll() {
    const k = this.keys;
    const kx = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    const ky = (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0) - (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const kv = (k.has("KeyE") || k.has("KeyR") || k.has("PageUp") ? 1 : 0) - (k.has("KeyQ") || k.has("KeyF") || k.has("PageDown") ? 1 : 0);
    // joystick: up = forward; small deadzone
    const dz = (v: number) => (Math.abs(v) < 0.12 ? 0 : v);
    this.input.moveX = Math.max(-1, Math.min(1, kx + dz(this.joy.x)));
    this.input.moveY = Math.max(-1, Math.min(1, ky - dz(this.joy.y)));
    this.input.vertical = Math.max(-1, Math.min(1, kv + (this.holdUp ? 1 : 0) - (this.holdDown ? 1 : 0)));
  }

  reset() {
    this.keys.clear();
    this.joy = { x: 0, y: 0, id: -1 };
    $("joyKnob").style.transform = "";
    this.holdUp = this.holdDown = false;
    this.input.lookX = this.input.lookY = 0;
    this.input.boost = false;
    this.lookId = -1;
  }
}
