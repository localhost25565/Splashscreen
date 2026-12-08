// Debug free-fly camera: switched on from the hidden debug panel. Fly through the walls and look around the
// room and the tank. Not part of normal play.
//   WASD / arrows  fly         Space or E  up         Shift or Q  down
//   drag           look        mouse wheel  speed     R           back to the normal view
//   touch: drag to look, hold a second finger to fly forward
import { Euler, MathUtils, Vector3 } from "three";
import type { Stage } from "../scene/stage";

const _fwd = new Vector3();
const _right = new Vector3();
const _e = new Euler(0, 0, 0, "YXZ");

export class Noclip {
  /** while on, this drives the camera and takes the keyboard / pointer from the game */
  enabled = false;
  private hint: HTMLElement;
  private pos = new Vector3();
  private yaw = 0;
  private pitch = 0;
  private speed = 6;
  private keys = new Set<string>();
  private pointers = new Map<number, { x: number; y: number }>();

  constructor(private stage: Stage, view: HTMLElement) {
    this.reset();
    const hint = (this.hint = document.createElement("div"));
    hint.textContent = "Noclip · WASD fly · Space/E up · Shift/Q down · drag look · wheel speed · R reset";
    hint.style.cssText =
      "position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:50;" +
      "padding:6px 12px;border-radius:999px;background:rgba(20,40,48,.78);color:#fff;font:600 12px system-ui,sans-serif;" +
      "pointer-events:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis;display:none";
    document.body.appendChild(hint);

    // capture the pointer before the game's own tools see it (feeding, scrubbing, ...)
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!this.enabled || !view.contains(e.target as Node)) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      },
      true,
    );
    window.addEventListener("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      // only the first finger / the mouse looks
      if (e.pointerId === this.pointers.keys().next().value) {
        this.yaw -= (e.clientX - p.x) * 0.004;
        this.pitch = MathUtils.clamp(this.pitch - (e.clientY - p.y) * 0.004, -1.55, 1.55);
      }
      p.x = e.clientX;
      p.y = e.clientY;
    });
    const up = (e: PointerEvent) => this.pointers.delete(e.pointerId);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    view.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.speed = MathUtils.clamp(this.speed * (e.deltaY < 0 ? 1.2 : 1 / 1.2), 0.5, 80);
    }, { passive: false });
    window.addEventListener("keydown", (e) => {
      if (!this.enabled || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "KeyR") this.reset();
      this.keys.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  /** switch the free camera on (starting from the normal view) or off (the game's camera takes over again) */
  setEnabled(on: boolean) {
    if (on === this.enabled) return;
    this.enabled = on;
    this.hint.style.display = on ? "" : "none";
    this.keys.clear();
    this.pointers.clear();
    if (on) this.reset();
  }

  /** back to the normal front view */
  reset() {
    const fr = this.stage.front;
    this.pos.copy(fr.pos);
    _fwd.copy(fr.target).sub(fr.pos).normalize();
    this.yaw = Math.atan2(-_fwd.x, -_fwd.z);
    this.pitch = Math.asin(MathUtils.clamp(_fwd.y, -1, 1));
  }

  /** move + aim the camera; call after the camera rig has run */
  update(dt: number) {
    if (!this.enabled) return;
    const k = this.keys;
    const has = (...c: string[]) => c.some((x) => k.has(x));
    const fwd = (has("KeyW", "ArrowUp") ? 1 : 0) - (has("KeyS", "ArrowDown") ? 1 : 0) + (this.pointers.size > 1 ? 1 : 0);
    const side = (has("KeyD", "ArrowRight") ? 1 : 0) - (has("KeyA", "ArrowLeft") ? 1 : 0);
    const rise = (has("Space", "KeyE") ? 1 : 0) - (has("ShiftLeft", "ShiftRight", "KeyQ") ? 1 : 0);
    _e.set(this.pitch, this.yaw, 0);
    const cam = this.stage.camera;
    cam.quaternion.setFromEuler(_e);
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    const v = this.speed * dt;
    this.pos.addScaledVector(_fwd, fwd * v).addScaledVector(_right, side * v);
    this.pos.y += rise * v;
    cam.position.copy(this.pos);
    cam.fov = 62;
    cam.near = 0.05;
    cam.far = 300;
    cam.updateProjectionMatrix();
  }
}
