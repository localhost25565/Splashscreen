// Extra tank looks, all procedural: grounding shadows under pets (Low + High),
// and on High: slow light shafts from the lid and drifting motes of floating particles.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial, Quaternion, SRGBColorSpace, Scene, Vector3 } from "three";
import { TANK } from "../config";
import { floorHeight } from "./stage";
import type { Fish } from "../entities/fish";
import { graphics } from "../graphics";

const MAX_SHADOWS = 48;
const SHAFTS = 6;
const MOTES = 150;

const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const _f = new Vector3();
const _e = new Euler();

function radialTexture(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** a soft-edged beam: bright at the top, fading to nothing at the bottom and the sides */
function shaftGeometry(topW: number, botW: number, h: number) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const rows = [0, 0.45, 1];
  const cols = [-1, -0.5, 0, 0.5, 1];
  for (const r of rows) {
    const w = MathUtils.lerp(topW, botW, r);
    for (const c of cols) {
      pos.push(c * w * 0.5, -r * h, 0);
      const edge = 1 - Math.abs(c);
      const v = Math.pow(edge, 1.3) * Math.pow(1 - r, 1.4);
      col.push(v, v, v);
    }
  }
  for (let r = 0; r < rows.length - 1; r++)
    for (let c = 0; c < cols.length - 1; c++) {
      const a = r * cols.length + c, b = a + 1, d = a + cols.length, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export interface FxMood {
  /** 0 … 1: how far the bought Tank Light is on (no light, no light shafts) */
  lamp: number;
  /** the Tank Light's colour (shafts take its tint) */
  color?: number;
  /** 0 day … 1 night */
  night: number;
  /** 0 clean … 1 filthy */
  dirt: number;
}

export class TankFx {
  private shadows: InstancedMesh;
  private tint = new Color();
  private shafts: Mesh[] = [];
  private shaftBase: { x: number; tilt: number; ph: number; k: number }[] = [];
  private motes: Points;
  private moteData = new Float32Array(MOTES * 4); // phase, speed, ...
  private group = new Group();
  private high = false;

  constructor(scene: Scene) {
    const { w: W, h: H, d: D } = TANK;

    // ---- shadows: dark soft blobs lying on the gravel under each pet
    const sg = new CircleGeometry(1, 20).rotateX(-Math.PI / 2);
    const sm = new MeshBasicMaterial({
      map: radialTexture([[0, "rgba(0,0,0,0.9)"], [0.55, "rgba(0,0,0,0.45)"], [1, "rgba(0,0,0,0)"]]),
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      fog: false,
    });
    this.shadows = new InstancedMesh(sg, sm, MAX_SHADOWS);
    this.shadows.count = 0;
    this.shadows.frustumCulled = false;
    this.shadows.renderOrder = 1;
    this.shadows.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(this.shadows);

    // ---- light shafts (High)
    for (let i = 0; i < SHAFTS; i++) {
      const topW = 0.5 + Math.random() * 0.6;
      const mat = new MeshBasicMaterial({
        vertexColors: true,
        color: 0xcff4ff,
        transparent: true,
        opacity: 0.2,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
      });
      const mesh = new Mesh(shaftGeometry(topW, topW * 2.6, H * 0.95), mat);
      const x = -W / 2 + 0.7 + ((i + Math.random() * 0.6) / SHAFTS) * (W - 1.4);
      mesh.position.set(x, H - 0.05, -D * 0.1 + (Math.random() - 0.5) * D * 0.5);
      mesh.renderOrder = -1; // behind the pets
      this.shafts.push(mesh);
      this.shaftBase.push({ x, tilt: 0.2 + Math.random() * 0.12, ph: Math.random() * 6.3, k: 0.6 + Math.random() * 0.4 });
      this.group.add(mesh);
    }

    // ---- drifting motes (High)
    const pg = new BufferGeometry();
    const pa = new Float32Array(MOTES * 3);
    for (let i = 0; i < MOTES; i++) {
      pa[i * 3] = (Math.random() - 0.5) * (W - 0.4);
      pa[i * 3 + 1] = TANK.sand + Math.random() * (H - TANK.sand);
      pa[i * 3 + 2] = (Math.random() - 0.5) * (D - 0.4);
      this.moteData.set([Math.random() * 6.3, 0.02 + Math.random() * 0.05, 0.4 + Math.random() * 0.6, Math.random()], i * 4);
    }
    pg.setAttribute("position", new BufferAttribute(pa, 3));
    this.motes = new Points(
      pg,
      new PointsMaterial({
        map: radialTexture([[0, "rgba(255,255,255,1)"], [0.4, "rgba(220,245,255,0.5)"], [1, "rgba(220,245,255,0)"]]),
        size: 0.075,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.55,
        blending: AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 2;
    this.group.add(this.motes);
    scene.add(this.group);

    graphics.onChange((q) => {
      this.high = q === "high";
      this.group.visible = this.high;
    });
  }

  /** hide everything while the pet store is on screen */
  setVisible(v: boolean) {
    this.shadows.visible = v;
    this.group.visible = v && this.high;
  }

  update(dt: number, t: number, fish: readonly Fish[], mood: FxMood) {
    // ---- shadows (the Tank Light throws real ones on High, so the blobs step aside while it shines)
    this.shadows.visible = !(this.high && mood.lamp > 0.05);
    let n = 0;
    const dim = 1 - mood.night * 0.45;
    (this.shadows.material as MeshBasicMaterial).opacity = 0.4 * dim * (1 - mood.dirt * 0.4);
    for (const f of fish) {
      if (n >= MAX_SHADOWS) break;
      const mode = (f as { mode?: string }).mode;
      if (mode === "front" || mode === "back") continue; // stuck to the glass
      const p = f.pos;
      const fl = floorHeight(p.x, p.z);
      const h = p.y - fl;
      if (h > 2.6) continue;
      const fade = 1 - Math.max(0, h - 0.1) / 2.6;
      const len = f.model.length;
      const r = Math.max(0.1, len * 0.55) * (0.55 + 0.45 * fade);
      _f.set(0, 0, 1).applyQuaternion(f.model.root.quaternion);
      const yaw = Math.atan2(_f.x, _f.z);
      _q.setFromEuler(_e.set(0, yaw, 0));
      // long and narrow along the swim direction; a pet resting on the gravel throws a tighter shadow
      _s.set(r * 0.55, 1, r * 1.0);
      _p.set(p.x, fl + 0.02, p.z);
      this.shadows.setMatrixAt(n++, _m.compose(_p, _q, _s));
    }
    this.shadows.count = n;
    this.shadows.instanceMatrix.needsUpdate = true;

    if (!this.high) return;
    // ---- shafts: slow sway and a gentle breathing glow; dimmer at night and in dirty water
    const sun = mood.lamp * (1 - mood.night * 0.88) * (1 - mood.dirt * 0.7);
    for (let i = 0; i < this.shafts.length; i++) {
      const b = this.shaftBase[i];
      const m = this.shafts[i];
      m.rotation.z = b.tilt + Math.sin(t * 0.18 + b.ph) * 0.05;
      m.position.x = b.x + Math.sin(t * 0.11 + b.ph * 2) * 0.3;
      (m.material as MeshBasicMaterial).color.setHex(0xcff4ff).lerp(this.tint.setHex(mood.color ?? 0xcff4ff), 0.85);
      (m.material as MeshBasicMaterial).opacity = (0.15 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.35 * b.k + b.ph))) * sun;
    }
    // ---- motes: drift up/sideways, wrap around inside the tank
    const pos = this.motes.geometry.getAttribute("position") as BufferAttribute;
    const a = pos.array as Float32Array;
    for (let i = 0; i < MOTES; i++) {
      const ph = this.moteData[i * 4], sp = this.moteData[i * 4 + 1];
      a[i * 3] += Math.sin(t * 0.3 + ph) * 0.03 * dt;
      a[i * 3 + 1] += sp * dt;
      a[i * 3 + 2] += Math.cos(t * 0.25 + ph * 1.7) * 0.02 * dt;
      if (a[i * 3 + 1] > TANK.h - 0.1) a[i * 3 + 1] = TANK.sand + 0.1;
    }
    pos.needsUpdate = true;
    (this.motes.material as PointsMaterial).opacity = 0.55 * (1 - mood.night * 0.6) * (1 - mood.dirt * 0.3);
  }
}
