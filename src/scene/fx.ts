// Extra tank looks, all procedural: grounding shadows under pets (Low + High),
// and on High: slow light shafts from the lid and drifting motes of floating particles.
import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, Points, PointsMaterial, Quaternion, SRGBColorSpace, Scene, ShaderMaterial, Vector3 } from "three";
import { TANK } from "../config";
import { BEAM, floorHeight } from "./stage";
import type { Pet } from "../entities/pets";
import { graphics } from "../graphics";

const MAX_SHADOWS = 48;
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

/** The Tank Light's beam as a volume: for every pixel looking into the tank, march along the ray and add up how much of the
 *  lamp's cone it passes through (brighter near the lamp, fading with distance and water, broken into rays by the rippling surface). */
const BEAM_VERT = `varying vec3 vWorld;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BEAM_FRAG = `varying vec3 vWorld;
uniform vec3 uCam, uLightPos, uLightDir, uColor, uMin, uMax;
uniform float uCosO, uCosI, uTime, uPower, uSurf, uSteps;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 ro = uCam;
  vec3 rd = normalize(vWorld - ro);
  float tEnd = length(vWorld - ro);
  vec3 inv = 1.0 / rd;
  vec3 a = (uMin - ro) * inv, b = (uMax - ro) * inv;
  vec3 tmin = min(a, b);
  float tIn = min(max(max(max(tmin.x, tmin.y), tmin.z), 0.0), tEnd);
  float dt = (tEnd - tIn) / uSteps;
  float jit = hash(gl_FragCoord.xy);
  float acc = 0.0;
  for (int i = 0; i < 20; i++) {
    if (float(i) >= uSteps) break;
    float t = tIn + dt * (float(i) + jit);
    vec3 p = ro + rd * t;
    vec3 L = p - uLightPos;
    float d = length(L);
    float c = dot(L / d, uLightDir);
    float cone = smoothstep(uCosO, uCosI, c);
    float k = (uLightPos.y - uSurf) / max(0.001, uLightPos.y - p.y);
    vec2 s = uLightPos.xz + (p.xz - uLightPos.xz) * k;
    float r1 = sin(s.x * 4.7 + uTime * 0.35 + sin(s.y * 3.1 + uTime * 0.22));
    float r2 = sin(s.y * 6.3 - uTime * 0.27 + sin(s.x * 2.3 - uTime * 0.18));
    float rays = 0.05 + 0.95 * smoothstep(0.38, 0.95, 0.5 + 0.25 * (r1 + r2));
    acc += cone * exp(-0.3 * d) * rays * dt;
  }
  gl_FragColor = vec4(uColor * acc * uPower, 1.0);
  #include <colorspace_fragment>
}`;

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
  private beamMat!: ShaderMaterial;
  private beamMesh!: Mesh;
  private shown = true;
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

    // ---- the Tank Light's beam (High): a volume the camera looks through, matched to the spotlight
    const cosO = Math.cos(BEAM.angle), cosI = Math.cos(BEAM.angle * (1 - BEAM.penumbra));
    this.beamMat = new ShaderMaterial({
      vertexShader: BEAM_VERT,
      fragmentShader: BEAM_FRAG,
      uniforms: {
        uCam: { value: new Vector3() },
        uLightPos: { value: BEAM.pos.clone() },
        uLightDir: { value: BEAM.target.clone().sub(BEAM.pos).normalize() },
        uColor: { value: new Color(0xffffff) },
        uMin: { value: new Vector3(-W / 2, TANK.sand, -D / 2) },
        uMax: { value: new Vector3(W / 2, H, D / 2) },
        uCosO: { value: cosO },
        uCosI: { value: cosI },
        uTime: { value: 0 },
        uPower: { value: 0 },
        uSurf: { value: H },
        uSteps: { value: this.high ? 20 : 8 },
      },
      side: BackSide,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.beamMesh = new Mesh(new BoxGeometry(W, H - TANK.sand, D), this.beamMat);
    this.beamMesh.position.set(0, (H + TANK.sand) / 2, 0);
    this.beamMesh.renderOrder = 3;
    this.beamMesh.frustumCulled = false;
    this.beamMesh.visible = false;
    this.beamMesh.onBeforeRender = (_r, _s, cam) => this.beamMat.uniforms.uCam.value.copy(cam.position);
    scene.add(this.beamMesh); // on every quality: Low samples the beam less often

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
      this.beamMat.uniforms.uSteps.value = this.high ? 20 : 8;
    });
  }

  /** the tank size changed: fit the light beam's volume and the drifting motes to the new water */
  resize() {
    const { w: W, h: H, d: D } = TANK;
    const u = this.beamMat.uniforms;
    u.uMin.value.set(-W / 2, TANK.sand, -D / 2);
    u.uMax.value.set(W / 2, H, D / 2);
    u.uSurf.value = H;
    this.beamMesh.geometry.dispose();
    this.beamMesh.geometry = new BoxGeometry(W, H - TANK.sand, D);
    this.beamMesh.position.set(0, (H + TANK.sand) / 2, 0);
    const pos = this.motes.geometry.getAttribute("position") as BufferAttribute;
    const a = pos.array as Float32Array;
    for (let i = 0; i < MOTES; i++) {
      a[i * 3] = (Math.random() - 0.5) * (W - 0.4);
      a[i * 3 + 1] = TANK.sand + Math.random() * (H - TANK.sand);
      a[i * 3 + 2] = (Math.random() - 0.5) * (D - 0.4);
    }
    pos.needsUpdate = true;
    this.shadows.count = 0;
  }

  /** hide everything while the pet store is on screen */
  setVisible(v: boolean) {
    this.shadows.visible = v;
    this.group.visible = v && this.high;
    this.shown = v;
  }

  update(dt: number, t: number, fish: readonly Pet[], mood: FxMood) {
    // ---- shadows (the Tank Light throws real ones, so the blobs step aside while it shines)
    this.shadows.visible = this.shown && !(mood.lamp > 0.05);
    let n = 0;
    const dim = 1 - mood.night * 0.45;
    (this.shadows.material as MeshBasicMaterial).opacity = 0.4 * dim * (1 - mood.dirt * 0.4);
    for (const f of fish) {
      if (n >= MAX_SHADOWS) break;
      const mode = f.surface;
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

    // ---- the beam: dimmer at night and in dirty water
    const sun = mood.lamp * (1 - mood.night * 0.88) * (1 - mood.dirt * 0.7);
    const u = this.beamMat.uniforms;
    u.uTime.value = t;
    u.uPower.value = 0.26 * sun;
    u.uColor.value.setHex(mood.color ?? 0xcff4ff);
    // the lamp can be moved (Lv 2 Position): follow the spotlight
    u.uLightPos.value.copy(BEAM.pos);
    u.uLightDir.value.copy(BEAM.target).sub(BEAM.pos).normalize();
    u.uCosO.value = Math.cos(BEAM.angle);
    u.uCosI.value = Math.cos(BEAM.angle * (1 - BEAM.penumbra));
    this.beamMesh.visible = this.shown && sun > 0.01;
    if (!this.high) return;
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
