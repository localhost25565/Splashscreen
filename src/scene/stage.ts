// Renderer, camera, lights, room, tank frame, gravel floor, water surface and fog.
import * as THREE from "three";
import { TANK } from "../config";
import { paint, merge } from "../models/geo";
import { floorMat, decorMat } from "./materials";
import { backgroundTexture, skirtColor, substrateById, substrateColor } from "./look";
import { createRoom } from "./room";

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  fog: THREE.Fog;
  surface: THREE.Mesh;
  /** 2D front-view camera pose, recomputed on resize */
  front: { pos: THREE.Vector3; target: THREE.Vector3; fov: number };
  setPixelRatio(r: number): void;
  maxPixelRatio: number;
  resize(): void;
  updateSurface(t: number): void;
  floorHeight(x: number, z: number): number;
  glassMat: THREE.MeshBasicMaterial;
  setBackground(id: string): void;
  setSubstrate(id: string): void;
  /** green murk overlay just inside the front glass (2D view only) */
  murk: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** things that should only exist while the fish POV camera is (blending) active */
  povOnly: THREE.Object3D[];
  /** opaque side panels of the tank, hidden in POV so the room shows through the glass */
  sidePanels: THREE.Object3D[];
}

export const WATER_CLEAN = new THREE.Color(0x9fd8e8);
export const WATER_DIRTY = new THREE.Color(0x6f8a3a);

/** Gentle procedural gravel height. Floor top is ~TANK.sand. */
export function floorHeight(x: number, z: number) {
  return TANK.sand + 0.12 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8) + (-z / TANK.d) * 0.18;
}

export function createStage(container: HTMLElement): Stage {
  // phones: 1.5 looks nearly as sharp as 2 with ~45% fewer pixels to fill
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const maxPixelRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true, // MSAA keeps thin fin edges smooth (cheap on tile-based mobile GPUs)
      powerPreference: "high-performance",
      stencil: false,
    });
  } catch (err) {
    throw new Error(
      "This browser couldn't start 3D graphics (WebGL 2). On iPhone, check that Lockdown Mode is off " +
        "and that Settings → Apps → Safari → Advanced → Feature Flags has WebGL 2.0 turned on. " +
        "(" + (err as Error).message + ")",
    );
  }
  renderer.setPixelRatio(maxPixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x1d3b42);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(WATER_CLEAN.getHex(), 60, 120);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 200);

  // ---- lights: soft & even, like a studio box ----
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa9c9d2, 2.4));
  const sun = new THREE.DirectionalLight(0xfff6e8, 0.55);
  sun.position.set(2, 10, 6);
  scene.add(sun);

  // ---- room: back wall gradient + stand cabinet ----
  const W = TANK.w, H = TANK.h, D = TANK.d;
  const room = createRoom();
  scene.add(room.group, room.povOnly);

  const wood = (hex: number) => (_x: number, y: number, _z: number, o: THREE.Color) => o.setHex(hex).offsetHSL(0, 0, y * 0.01);
  const standParts = [
    paint(new THREE.BoxGeometry(W + 1.4, 0.35, D + 1.2), wood(0xb07a4f)).translate(0, -0.55, 0),
    paint(new THREE.BoxGeometry(W + 1.0, 6, D + 0.8), wood(0x8a5a3a)).translate(0, -3.7, 0),
  ];
  const stand = new THREE.Mesh(merge(standParts), decorMat);
  scene.add(stand);

  // ---- tank frame (rounded black-ish trim) ----
  const trim = 0.14;
  const frameParts: THREE.BufferGeometry[] = [];
  const fc = (_x: number, _y: number, _z: number, o: THREE.Color) => o.setHex(0x23313a);
  for (const y of [-0.2, H + 0.25]) {
    for (const z of [-D / 2 - trim / 2, D / 2 + trim / 2]) frameParts.push(paint(new THREE.BoxGeometry(W + trim * 2, y < 0 ? 0.4 : 0.2, trim), fc).translate(0, y, z));
    for (const x of [-W / 2 - trim / 2, W / 2 + trim / 2]) frameParts.push(paint(new THREE.BoxGeometry(trim, y < 0 ? 0.4 : 0.2, D + trim * 2), fc).translate(x, y, 0));
  }
  for (const x of [-W / 2 - trim / 2, W / 2 + trim / 2])
    for (const z of [-D / 2 - trim / 2, D / 2 + trim / 2]) frameParts.push(paint(new THREE.BoxGeometry(trim, H + 0.5, trim), fc).translate(x, H / 2, z));
  // lid with light strip
  frameParts.push(paint(new THREE.BoxGeometry(W + 0.4, 0.22, D + 0.4), (_x, y, _z, o) => o.setHex(y < 0 ? 0xfff6d8 : 0x2c3b45)).translate(0, H + 0.48, 0));
  const frame = new THREE.Mesh(merge(frameParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  scene.add(frame);

  // ---- glass: back + side panes faintly visible; front kept clear ----
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H + 0.3), glassMat);
  back.position.set(0, H / 2, -D / 2);
  scene.add(back);
  // back panel backdrop (swappable painted background, see look.ts)
  const backdropMat = new THREE.MeshBasicMaterial({ map: backgroundTexture("classic") });
  const backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H + 0.4), backdropMat);
  backdropMesh.position.set(0, H / 2, -D / 2 - 0.02);
  scene.add(backdropMesh);
  // side walls: lighter water-colored panels so the tank reads as a volume
  const sideGeo = paint(new THREE.PlaneGeometry(D, H + 0.4, 1, 6), (_x, y, _z, o) => {
    o.setHex(0x5fb0c4).lerp(new THREE.Color(0x2a7088), 1 - THREE.MathUtils.clamp((y + H / 2) / H, 0, 1));
  });
  const sidePanels: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(sideGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
    side.rotation.y = sx * -Math.PI / 2;
    side.position.set(sx * (W / 2 + 0.02), H / 2, 0);
    scene.add(side);
    sidePanels.push(side);
  }
  // front glass glare streaks
  const glare = new THREE.Mesh(
    merge([
      paint(new THREE.PlaneGeometry(0.25, H * 1.1), (_x, _y, _z, o) => o.setHex(0xffffff)).rotateZ(-0.5).translate(-W * 0.32, H / 2, 0),
      paint(new THREE.PlaneGeometry(0.1, H * 1.1), (_x, _y, _z, o) => o.setHex(0xffffff)).rotateZ(-0.5).translate(-W * 0.24, H / 2, 0),
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.07, depthWrite: false, fog: false }),
  );
  glare.position.z = D / 2 + 0.01;
  glare.renderOrder = 5;
  scene.add(glare);

  // ---- gravel floor (smooth undulating plane with pebble-tinted vertices) ----
  const fg = new THREE.PlaneGeometry(W, D, 80, 40);
  fg.rotateX(-Math.PI / 2);
  const fp = fg.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < fp.count; i++) fp.setY(i, floorHeight(fp.getX(i), fp.getZ(i)));
  const floor = paint(fg, (_x, _y, _z, o) => o.setHex(0xffffff), true);
  const floorMesh = new THREE.Mesh(floor, floorMat);
  scene.add(floorMesh);
  // front skirt so the gravel bed reads as a solid layer through the glass
  const skirt = paint(new THREE.PlaneGeometry(W, TANK.sand + 0.25, 80, 2), (_x, _y, _z, o) => o.setHex(0xffffff), true);
  const skirtMesh = new THREE.Mesh(skirt, decorMat);
  skirtMesh.position.set(0, (TANK.sand + 0.25) / 2 - 0.15, D / 2 + 0.01);
  scene.add(skirtMesh);
  const _col = new THREE.Color();
  function recolor(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number, o: THREE.Color) => void) {
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = geo.getAttribute("color") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      fn(pos.getX(i), pos.getY(i), pos.getZ(i), _col);
      col.setXYZ(i, _col.r, _col.g, _col.b);
    }
    col.needsUpdate = true;
  }

  // ---- water surface ----
  const sg = new THREE.PlaneGeometry(W, D, 16, 8);
  sg.rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(
    sg,
    new THREE.MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.45, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false }),
  );
  surface.position.y = H;
  surface.renderOrder = 2;
  scene.add(surface);
  const sPos = sg.getAttribute("position") as THREE.BufferAttribute;
  const sBase = Float32Array.from(sPos.array as Float32Array);

  const murk = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H - TANK.sand + 0.1),
    new THREE.MeshBasicMaterial({ color: 0x5f7f2a, transparent: true, opacity: 0, depthWrite: false, fog: false }),
  );
  murk.position.set(0, (H + TANK.sand) / 2, D / 2 - 0.03);
  murk.renderOrder = 6;
  scene.add(murk);

  const front = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 20 };

  const stage: Stage = {
    renderer,
    scene,
    camera,
    fog,
    surface,
    front,
    maxPixelRatio,
    glassMat,
    murk,
    povOnly: [room.povOnly],
    sidePanels,
    floorHeight,
    setBackground(id) {
      backdropMat.map = backgroundTexture(id);
      backdropMat.needsUpdate = true;
    },
    setSubstrate(id) {
      const def = substrateById(id);
      recolor(floor, (x, _y, z, o) => substrateColor(def, x, z, o));
      recolor(skirt, (x, y, _z, o) => skirtColor(def, x, y > 0, o));
    },
    setPixelRatio(r) {
      renderer.setPixelRatio(r);
      stage.resize();
    },
    resize() {
      const w = container.clientWidth, h = container.clientHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = w + "px";
      renderer.domElement.style.height = h + "px";
      const aspect = w / h;
      camera.aspect = aspect;
      // Fit the tank (plus a little frame) into view, leaving room for HUD bars.
      const fov = front.fov;
      const tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const portrait = aspect < 1;
      const fitW = portrait ? W / 2 + 0.05 : (W + 0.9) / 2; // phones: let the frame kiss the edges
      const fitH = (H + 1.2) / 2 / (portrait ? 0.62 : 0.78); // reserve room for HUD
      const dist = Math.max(fitH / tan, fitW / (tan * aspect));
      const cy = H / 2 + (portrait ? 0.15 : 0.05);
      front.target.set(0, cy, 0);
      front.pos.set(0, cy + dist * 0.05, D / 2 + dist);
      camera.updateProjectionMatrix();
    },
    updateSurface(t) {
      const arr = sPos.array as Float32Array;
      for (let i = 0; i < sPos.count; i++) {
        const x = sBase[i * 3], z = sBase[i * 3 + 2];
        arr[i * 3 + 1] = Math.sin(x * 1.6 + t * 1.4) * 0.035 + Math.cos(z * 2.1 + t * 1.1) * 0.03;
      }
      sPos.needsUpdate = true;
      sg.computeVertexNormals();
    },
  };
  stage.setSubstrate("sand");
  return stage;
}
