// Camera rig (2D front view <-> 3D fish POV) and the player swim controller.
import { Euler, MathUtils, Quaternion, Vector3 } from "three";
import { TANK } from "../config";
import type { Pet, PetWorld } from "../entities/pets";
import type { Stage } from "../scene/stage";

export interface PlayerInput {
  moveX: number; // turn (-1 left .. 1 right)
  moveY: number; // forward (-1 back .. 1 forward)
  /** a finger / mouse is dragging the view: hold the current tilt */
  looking: boolean;
  lookX: number; // accumulated drag deltas (px) consumed each frame
  lookY: number;
  boost: boolean; // edge-triggered request
}

/** dashing burns energy: a fish below `minHunger` (hungry) is too weak to dash, and each dash costs `hungerCost` */
export const BOOST = { duration: 0.85, cooldown: 3.2, mult: 2.6, minHunger: 35, hungerCost: 6 };

const _fwd = new Vector3();
const _camPos = new Vector3();
const _camLook = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _e = new Euler(0, 0, 0, "YXZ");
const _q = new Quaternion();
const _desired = new Vector3();
const _front = new Vector3();

/** how far the look-mode orbit may go, and how far a drag has to go before the view stays there (otherwise it springs back) */
/** front-view zoom limits (multiples of the fitted camera distance) */
const ZOOM = { min: 0.3, max: 1.5 };
const ORBIT = { maxYaw: 1.25, maxPitch: 1.35, stayYaw: 0.6 * 1.25, stayPitch: 0.6 * 1.35 }; // it stays once dragged past 60% of the way

export class CameraRig {
  mode: "front" | "toPov" | "pov" | "toFront" = "front";
  t = 0; // 0 front .. 1 pov
  fish: Pet | null = null;
  yaw = 0;
  pitch = 0;
  boostTime = 0;
  boostCooldown = 0;
  /** Look-mode orbit (lid off): yaw swings round the tank, pitch lifts the camera toward the top view. */
  orbitYaw = 0;
  orbitPitch = 0;
  private orbitYawT = 0;
  private orbitPitchT = 0;
  private orbitHeld = false;
  /** camera distance multiplier for the front view: below 1 is zoomed in, above 1 zoomed out (mouse wheel / pinch) */
  zoom = 1;
  private zoomT = 1;
  private lookPos = new Vector3();
  private smoothCam = new Vector3();
  private smoothLook = new Vector3();

  constructor(private stage: Stage) {}

  get inPov() {
    return this.mode !== "front";
  }

  /** the camera is (or is staying) away from the front view */
  get orbited() {
    return Math.abs(this.orbitYawT) > 0.02 || this.orbitPitchT > 0.02 || Math.abs(this.orbitYaw) > 0.05 || this.orbitPitch > 0.05;
  }

  /** a finger drag while looking round the tank: dx / dy are pixels */
  orbitBy(dx: number, dy: number, maxPitch = ORBIT.maxPitch) {
    this.orbitHeld = true;
    this.orbitYawT = MathUtils.clamp(this.orbitYawT - dx * 0.006, -ORBIT.maxYaw, ORBIT.maxYaw);
    this.orbitPitchT = MathUtils.clamp(this.orbitPitchT + dy * 0.006, 0, maxPitch);
  }

  /** zoom the front view by a factor (< 1 in, > 1 out); eases to the new distance */
  zoomBy(factor: number) {
    this.zoomT = MathUtils.clamp(this.zoomT * factor, ZOOM.min, ZOOM.max);
  }

  /** the finger lifted: a light peek springs back to the front, a hard drag stays where it was left (drag back toward the middle to return). Returns true if it stays. */
  orbitRelease(): boolean {
    this.orbitHeld = false;
    const stays = Math.abs(this.orbitYawT) > ORBIT.stayYaw || this.orbitPitchT > ORBIT.stayPitch;
    if (!stays) this.orbitReset();
    return stays;
  }

  /** ease back to the fitted zoom */
  zoomReset() {
    this.zoomT = 1;
  }

  /** ease back to the front view */
  orbitReset() {
    this.orbitHeld = false;
    this.orbitYawT = 0;
    this.orbitPitchT = 0;
  }

  /** the front camera, swung round the tank by the current orbit */
  private frontPos(out: Vector3) {
    const fr = this.stage.front;
    _a.subVectors(fr.pos, fr.target);
    const r = _a.length() * this.zoom;
    const p0 = Math.atan2(_a.y, Math.hypot(_a.x, _a.z));
    const p = Math.min(p0 + this.orbitPitch, 1.5);
    const dx = Math.sin(this.orbitYaw) * Math.cos(p), dy = Math.sin(p), dz = Math.cos(this.orbitYaw) * Math.cos(p);
    // At rest a phone's front camera sits far back, beyond the room, so the tank is zoomed out like on desktop. As soon
    // as the view is swung round, the camera is drawn in along its line of sight until it is inside the room and clear
    // of the walls and ceiling (blended in over the first part of the swing, so there is no jump)
    const b = this.stage.roomBounds, m = 1.5;
    const reach = (d: number, from: number, lo: number, hi: number) => (d > 1e-4 ? (hi - m - from) / d : d < -1e-4 ? (lo + m - from) / d : Infinity);
    const fit = Math.max(r * 0.3, Math.min(r, reach(dx, fr.target.x, b.xMin, b.xMax), reach(dy, fr.target.y, b.yMin, b.yMax), reach(dz, fr.target.z, b.zMin, b.zMax)));
    const swing = MathUtils.smoothstep(Math.hypot(this.orbitYaw, this.orbitPitch), 0.03, 0.3);
    const rr = MathUtils.lerp(r, fit, swing);
    return out.set(fr.target.x + dx * rr, fr.target.y + dy * rr, fr.target.z + dz * rr);
  }

  enter(f: Pet) {
    this.fish = f;
    f.playerControlled = true;
    // start with the fish's current heading
    _fwd.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
    this.yaw = Math.atan2(_fwd.x, _fwd.z);
    // a critter on the glass faces up, so the heading says nothing: face the glass it is stuck to
    if (!f.swims && Math.hypot(_fwd.x, _fwd.z) < 0.05 && Math.abs(f.pos.z) > TANK.d / 2 - 0.1) this.yaw = f.pos.z < 0 ? Math.PI : 0;
    this.pitch = 0;
    this.mode = "toPov";
    this.orbitReset(); // swoop in from wherever the camera is: it eases back to the front as it goes
    this.povPose(this.smoothCam, this.smoothLook);
  }

  exit() {
    if (!this.fish) return;
    this.mode = "toFront";
  }

  /** Over-the-shoulder pose behind the controlled fish. */
  private povPose(pos: Vector3, look: Vector3) {
    const f = this.fish!;
    _fwd.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const back = 0.8 + f.model.total * 1.3;
    pos.copy(f.pos).addScaledVector(_fwd, -back);
    pos.y += 0.32 + f.model.length * 0.3;
    // keep the camera inside the water
    const m = 0.08;
    pos.x = MathUtils.clamp(pos.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    pos.z = MathUtils.clamp(pos.z, -TANK.d / 2 + m, TANK.d / 2 - m);
    pos.y = MathUtils.clamp(pos.y, TANK.sand + 0.25, TANK.h - 0.08);
    look.copy(f.pos).addScaledVector(_fwd, 2.2);
  }

  /** set when a dash was refused because the fish is too hungry (main shows a hint, then clears it) */
  boostDenied = false;
  private trailAcc = 0;

  /** Player swimming. Called instead of fish.think() while in POV. */
  drive(inp: PlayerInput, w: PetWorld, emitBubble: (x: number, y: number, z: number) => void) {
    const f = this.fish!;
    const dt = w.dt;
    this.yaw -= inp.moveX * 2.2 * dt + inp.lookX * 0.005;
    this.pitch = MathUtils.clamp(this.pitch - inp.lookY * 0.004, -0.9, 0.9);
    // ease pitch back toward level once you let go of the view
    if (!inp.looking) this.pitch *= 1 - Math.min(1, dt * 0.8);
    inp.lookX = 0;
    inp.lookY = 0;

    // snails plod: they have no dash at all (the button is hidden for them too)
    if (!f.canBoost) inp.boost = false;
    if (inp.boost && this.boostCooldown <= 0) {
      if (f.hunger < BOOST.minHunger) this.boostDenied = true;
      else {
        this.boostTime = BOOST.duration;
        this.boostCooldown = BOOST.cooldown;
        f.hunger = Math.max(0, f.hunger - BOOST.hungerCost);
      }
    }
    inp.boost = false;
    this.boostTime = Math.max(0, this.boostTime - dt);
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    // shrimp & snails crawl (or hop-swim) instead of swimming freely
    if (!f.swims) {
      f.povCrawl(inp.moveY, this.yaw, this.pitch, this.boostTime > 0 ? BOOST.mult : 1, w);
      if (this.boostTime > 0) {
        _a.copy(f.pos).addScaledVector(_fwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), -f.model.total * 0.6);
        _a.y += 0.05;
        emitBubble(_a.x, _a.y, _a.z);
      }
      return;
    }
    const base = Math.max(1.1, f.def.speed * 2) * f.computeVigor(w.temp, w.oxygen);
    const boosting = this.boostTime > 0;
    const speed = base * (boosting ? BOOST.mult : 1);
    _fwd.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    _desired.copy(_fwd).multiplyScalar(speed * Math.max(-0.4, inp.moveY));
    f.vel.lerp(_desired, Math.min(1, dt * (boosting ? 6 : 3)));
    f.integrate(w);
    // orient to the player's heading, even when idle
    _e.set(-this.pitch * 0.8, this.yaw, 0);
    _q.setFromEuler(_e);
    f.model.root.quaternion.slerp(_q, Math.min(1, dt * 8));

    if (boosting) {
      // trail from the tail, pushed slightly below the camera's line of sight
      _a.copy(f.pos).addScaledVector(_fwd, -f.model.total * 0.7);
      _a.y -= 0.12;
      // a steady stream of small bubbles (rate by time, not by frame) with a little spread along the wake
      this.trailAcc += dt * 38;
      while (this.trailAcc >= 1) {
        this.trailAcc -= 1;
        const k = Math.random() * speed * dt * 1.5;
        emitBubble(_a.x - _fwd.x * k, _a.y - _fwd.y * k, _a.z - _fwd.z * k);
      }
    }
  }

  update(dt: number) {
    const cam = this.stage.camera;
    const fr = this.stage.front;
    if (this.mode === "toPov") {
      this.t = Math.min(1, this.t + dt / 0.9);
      if (this.t >= 1) this.mode = "pov";
    } else if (this.mode === "toFront") {
      this.t = Math.max(0, this.t - dt / 0.8);
      if (this.t <= 0) {
        this.mode = "front";
        if (this.fish) this.fish.playerControlled = false;
        this.fish = null;
      }
    }

    // ease the orbit toward its target (straight away while a finger is on it)
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 12);
    const ok = Math.min(1, dt * (this.orbitHeld ? 22 : 7));
    this.orbitYaw += (this.orbitYawT - this.orbitYaw) * ok;
    this.orbitPitch += (this.orbitPitchT - this.orbitPitch) * ok;
    this.frontPos(_front);

    if (this.mode === "front" || !this.fish) {
      cam.position.copy(_front);
      cam.fov = fr.fov;
      cam.near = 1;
      cam.far = 200;
      cam.lookAt(fr.target);
      cam.updateProjectionMatrix();
      return;
    }
    this.povPose(_a, _b);
    const k = Math.min(1, dt * 6);
    this.smoothCam.lerp(_a, k);
    this.smoothLook.lerp(_b, Math.min(1, dt * 8));
    const s = this.t * this.t * (3 - 2 * this.t); // smoothstep
    _camPos.lerpVectors(_front, this.smoothCam, s);
    _camLook.lerpVectors(fr.target, this.smoothLook, s);
    this.lookPos.copy(_camLook);
    cam.position.copy(_camPos);
    // the fish-cam fov is vertical: on a tall phone screen that would be a narrow, zoomed-in slice, so widen it
    // until the horizontal view matches a desktop window (capped so it does not fish-eye)
    const povFov = Math.min(100, 2 * MathUtils.radToDeg(Math.atan(Math.tan(MathUtils.degToRad(34)) * Math.max(1, 1.5 / cam.aspect))));
    cam.fov = MathUtils.lerp(fr.fov, povFov + (this.boostTime > 0 ? 8 : 0), s);
    // On a phone the front camera starts far beyond the room's open south side: while it is still out there, a widening
    // view would take in the empty space round the room. Keep the view inside that opening until the camera is through
    // it (the limit eases off as the camera nears it, so there is no jump)
    const rb = this.stage.roomBounds, out = cam.position.z - rb.zMax;
    if (out > 0) {
      const p = cam.position, dx = this.lookPos.x - p.x, dy = this.lookPos.y - p.y, dz = this.lookPos.z - p.z;
      const tilt = Math.atan2(dy, Math.hypot(dx, dz)), turn = Math.atan2(dx, -dz);
      const edge = (room: number) => Math.atan((0.95 * Math.max(0, room)) / out); // the angle up to one edge of the opening
      const vHalf = Math.min(edge(rb.yMax - p.y) - tilt, edge(p.y - rb.yMin) + tilt);
      const hHalf = Math.min(edge(rb.xMax - p.x) - turn, edge(p.x - rb.xMin) + turn);
      const fit = 2 * MathUtils.radToDeg(Math.min(vHalf, Math.atan(Math.tan(Math.max(0, hHalf)) / cam.aspect)));
      cam.fov = Math.max(fr.fov, Math.min(cam.fov, fit));
    }
    cam.near = MathUtils.lerp(1, 0.05, s);
    cam.lookAt(this.lookPos);
    cam.updateProjectionMatrix();
  }

  /** 0..1 how far into POV we are (for fog / HUD fades) */
  get blend() {
    const t = this.t;
    return t * t * (3 - 2 * t);
  }
}
