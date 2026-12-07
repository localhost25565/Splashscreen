// Camera rig (2D front view <-> 3D fish POV) and the player swim controller.
import * as THREE from "three";
import { TANK } from "../config";
import type { Fish, FishWorld } from "../entities/fish";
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
export const BOOST = { duration: 0.85, cooldown: 3.2, mult: 2.6, minHunger: 35, hungerCost: 7 };

const _fwd = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, "YXZ");
const _q = new THREE.Quaternion();
const _desired = new THREE.Vector3();

export class CameraRig {
  mode: "front" | "toPov" | "pov" | "toFront" = "front";
  t = 0; // 0 front .. 1 pov
  fish: Fish | null = null;
  yaw = 0;
  pitch = 0;
  boostTime = 0;
  boostCooldown = 0;
  private lookPos = new THREE.Vector3();
  private smoothCam = new THREE.Vector3();
  private smoothLook = new THREE.Vector3();

  constructor(private stage: Stage) {}

  get inPov() {
    return this.mode !== "front";
  }

  enter(f: Fish) {
    this.fish = f;
    f.playerControlled = true;
    // start with the fish's current heading
    _fwd.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
    this.yaw = Math.atan2(_fwd.x, _fwd.z);
    this.pitch = 0;
    this.mode = "toPov";
    this.povPose(this.smoothCam, this.smoothLook);
  }

  exit() {
    if (!this.fish) return;
    this.mode = "toFront";
  }

  /** Over-the-shoulder pose behind the controlled fish. */
  private povPose(pos: THREE.Vector3, look: THREE.Vector3) {
    const f = this.fish!;
    _fwd.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const back = 0.8 + f.model.total * 1.3;
    pos.copy(f.pos).addScaledVector(_fwd, -back);
    pos.y += 0.32 + f.model.length * 0.3;
    // keep the camera inside the water
    const m = 0.08;
    pos.x = THREE.MathUtils.clamp(pos.x, -TANK.w / 2 + m, TANK.w / 2 - m);
    pos.z = THREE.MathUtils.clamp(pos.z, -TANK.d / 2 + m, TANK.d / 2 - m);
    pos.y = THREE.MathUtils.clamp(pos.y, TANK.sand + 0.25, TANK.h - 0.08);
    look.copy(f.pos).addScaledVector(_fwd, 2.2);
  }

  /** set when a dash was refused because the fish is too hungry (main shows a hint, then clears it) */
  boostDenied = false;
  private trailAcc = 0;

  /** Player swimming. Called instead of fish.think() while in POV. */
  drive(inp: PlayerInput, w: FishWorld, emitBubble: (x: number, y: number, z: number) => void) {
    const f = this.fish!;
    const dt = w.dt;
    this.yaw -= inp.moveX * 2.2 * dt + inp.lookX * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch - inp.lookY * 0.004, -0.9, 0.9);
    // ease pitch back toward level once you let go of the view
    if (!inp.looking) this.pitch *= 1 - Math.min(1, dt * 0.8);
    inp.lookX = 0;
    inp.lookY = 0;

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
    if (f.def.kind !== "fish") {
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

    if (this.mode === "front" || !this.fish) {
      cam.position.copy(fr.pos);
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
    _camPos.lerpVectors(fr.pos, this.smoothCam, s);
    _camLook.lerpVectors(fr.target, this.smoothLook, s);
    this.lookPos.copy(_camLook);
    cam.position.copy(_camPos);
    cam.fov = THREE.MathUtils.lerp(fr.fov, 68 + (this.boostTime > 0 ? 8 : 0), s);
    cam.near = THREE.MathUtils.lerp(1, 0.05, s);
    cam.lookAt(this.lookPos);
    cam.updateProjectionMatrix();
  }

  /** 0..1 how far into POV we are (for fog / HUD fades) */
  get blend() {
    const t = this.t;
    return t * t * (3 - 2 * t);
  }
}
