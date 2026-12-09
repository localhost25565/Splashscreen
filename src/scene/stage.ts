// Renderer, camera, lights, room, tank frame, gravel floor, water surface and fog.
import { AdditiveBlending, PCFSoftShadowMap, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Fog, HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, Vector3, WebGLRenderer } from "three";
import { TANK } from "../config";
import { paint, merge } from "../models/geo";
import { floorMat, decorMat, plantMat } from "./materials";
import { backgroundTexture, skirtColor, substrateById, substrateColor } from "./look";
import { createRoom, roomLitMat, type Room } from "./room";
import { graphics } from "../graphics";

/** let a pet or an item throw and catch real shadows from the Tank Light (High graphics) */
export function castShadows(o: Object3D) {
  o.traverse((c) => {
    if ((c as Mesh).isMesh && !c.userData.noShadow) c.castShadow = c.receiveShadow = true;
  });
}

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  fog: Fog;
  surface: Mesh;
  /** the warm strip on the lid's front edge: lit only while the bought Tank Light is on */
  lidStrip: Mesh;
  /** the Tank Light's glow over the water only (not the room): its colour and strength (0 = off, 1 = Medium, 1.4 = High) */
  setLightWash(color: number, strength: number): void;
  /** the Tank Light as real light: dims the flat room-ambient, adds a coloured key light from above (so tops glow and undersides fall into shade) and tints the water behind */
  setLightRig(color: number, strength: number, night?: number): void;
  /** real shadows from the key light: on High graphics only, and only while the light shines */
  setShadows(on: boolean): void;
  /** show or hide the lid (the hood and its strip) */
  setLid(on: boolean): void;
  /** 2D front-view camera pose, recomputed on resize */
  front: { pos: Vector3; target: Vector3; fov: number };
  setPixelRatio(r: number): void;
  maxPixelRatio: number;
  resize(): void;
  updateSurface(t: number): void;
  floorHeight(x: number, z: number): number;
  glassMat: MeshBasicMaterial;
  setBackground(id: string): void;
  setSubstrate(id: string): void;
  /** green murk overlay just inside the front glass (2D view only) */
  murk: Mesh<PlaneGeometry, MeshBasicMaterial>;
  /** things that should only exist while the fish POV camera is (blending) active */
  povOnly: Object3D[];
  /** z of the 3D room's far wall (the phone's 2D camera sits beyond it, outside the room) */
  roomFrontZ: number;
  roomBounds: { x: number; yMin: number; yMax: number; zMin: number; zMax: number };
  /** the room's hanging ceiling light, hidden while the camera is right next to it */
  pendant: Room["pendant"];
  /** opaque side panels of the tank, hidden in POV so the room shows through the glass */
  sidePanels: Object3D[];
}

export const WATER_CLEAN = new Color(0x9fd8e8);
export const WATER_DIRTY = new Color(0x6f8a3a);

/** Gentle procedural gravel height. Floor top is ~TANK.sand. */
export function floorHeight(x: number, z: number) {
  return TANK.sand + 0.12 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 0.8) + (-z / TANK.d) * 0.18;
}

export function createStage(container: HTMLElement): Stage {
  const maxPixelRatio = graphics.maxPixelRatio();
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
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
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x1d3b42);
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  const fog = new Fog(WATER_CLEAN.getHex(), 60, 120);
  scene.fog = fog;

  const camera = new PerspectiveCamera(20, 1, 0.05, 200);

  // ---- lights: soft & even, like a studio box ----
  const hemi = new HemisphereLight(0xffffff, 0xa9c9d2, 2.4);
  scene.add(hemi);
  const sun = new DirectionalLight(0xfff6e8, 0.55);
  sun.position.set(2, 10, 6);
  scene.add(sun);
  // the Tank Light's key light: from above and a little in front, so every top surface catches it and the undersides shade
  const key = new DirectionalLight(0xffffff, 0);
  key.position.set(-5.5, 11, 1.5);
  scene.add(key);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  key.castShadow = graphics.high;
  key.shadow.autoUpdate = false;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.04;
  key.shadow.radius = 6;
  key.shadow.intensity = 0.5;
  {
    const c = key.shadow.camera;
    const r = Math.max(TANK.w, TANK.d) * 0.62 + 1;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 2; c.far = 30;
    c.updateProjectionMatrix();
  }
  graphics.onChange((q) => { key.castShadow = q === "high"; });
  const hemiSky = new Color(0xffffff), hemiGround = new Color(0xa9c9d2);

  // ---- room: wallpaper, window, sideboard the tank stands on, floor (see room.ts) ----
  const W = TANK.w, H = TANK.h, D = TANK.d;
  // the frame, glass and lid reach HEAD above the water line: an air gap for the Tank Light, like a real tank
  const HEAD = TANK.head, T = H + HEAD;
  const room = createRoom();
  scene.add(room.group, room.povOnly);

  // ---- tank frame (rounded black-ish trim) ----
  const trim = 0.14;
  const frameParts: BufferGeometry[] = [];
  const col = (hex: number) => (_x: number, _y: number, _z: number, o: Color) => o.setHex(hex);
  const fc = col(0x23313a);
  for (const y of [-0.2, T + 0.25]) {
    for (const z of [-D / 2 - trim / 2, D / 2 + trim / 2]) frameParts.push(paint(new BoxGeometry(W + trim * 2, y < 0 ? 0.4 : 0.2, trim), fc).translate(0, y, z));
    for (const x of [-W / 2 - trim / 2, W / 2 + trim / 2]) frameParts.push(paint(new BoxGeometry(trim, y < 0 ? 0.4 : 0.2, D + trim * 2), fc).translate(x, y, 0));
  }
  for (const x of [-W / 2 - trim / 2, W / 2 + trim / 2])
    for (const z of [-D / 2 - trim / 2, D / 2 + trim / 2]) frameParts.push(paint(new BoxGeometry(trim, T + 0.5, trim), fc).translate(x, T / 2, z));
  // lid: a dark hood; its slim front strip only lights up with the Tank Light (gear) on
  const hood = new Mesh(
    paint(new BoxGeometry(W + 0.4, 0.5, D + 0.4), (_x, y, _z, o) => o.setHex(0x34454f).offsetHSL(0, 0, y * 0.08)).translate(0, T + 0.6, 0),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
  );
  scene.add(hood);
  const lidStrip = new Mesh(new BoxGeometry(W + 0.2, 0.06, 0.05), new MeshBasicMaterial({ color: 0x2a3840 }));
  lidStrip.position.set(0, T + 0.4, D / 2 + 0.21);
  scene.add(lidStrip);
  // the Tank Light: real light, not a tint. An additive glow that is hottest right under the LED bar and falls off
  // quickly with depth and toward the sides (so colour adds light instead of shifting the water's hue), plus a dark
  // falloff over the lower water and corners so the lit part reads as lit. Both cover the tank only, not the room.
  const mkTex = (draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 128;
    draw(cv.getContext("2d")!, 256, 128);
    const t = new CanvasTexture(cv);
    t.colorSpace = SRGBColorSpace;
    return t;
  };
  const glowTex = mkTex((c, w, h) => {
    const v = c.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, "rgba(255,255,255,1)");
    v.addColorStop(0.12, "rgba(255,255,255,0.8)");
    v.addColorStop(0.4, "rgba(255,255,255,0.25)");
    v.addColorStop(0.75, "rgba(255,255,255,0.05)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    // brighter pool straight under the bar, fading to the sides
    c.globalCompositeOperation = "destination-in";
    const hz = c.createLinearGradient(0, 0, w, 0);
    hz.addColorStop(0, "rgba(0,0,0,0.35)");
    hz.addColorStop(0.5, "rgba(0,0,0,1)");
    hz.addColorStop(1, "rgba(0,0,0,0.35)");
    c.fillStyle = hz;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = "source-over";
    // soft slanted rays fanning down from the bar
    for (const [x0, x1, wd, a] of [[0.18, 0.1, 22, 0.16], [0.4, 0.36, 30, 0.2], [0.62, 0.7, 26, 0.18], [0.84, 0.95, 20, 0.14]] as const) {
      const g = c.createLinearGradient(w * x0, 0, w * x1, h);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(w * x0 - wd * 0.4, 0);
      c.lineTo(w * x0 + wd * 0.4, 0);
      c.lineTo(w * x1 + wd * 1.6, h);
      c.lineTo(w * x1 - wd * 1.6, h);
      c.fill();
    }
    const hot = c.createRadialGradient(w / 2, 0, 0, w / 2, 0, w * 0.5);
    hot.addColorStop(0, "rgba(255,255,255,0.45)");
    hot.addColorStop(1, "rgba(255,255,255,0)");
    c.save();
    c.scale(1, 0.55);
    c.fillStyle = hot;
    c.fillRect(0, 0, w, h * 2);
    c.restore();
  });
  const darkTex = mkTex((c, w, h) => {
    const v = c.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, "rgba(0,8,20,0)");
    v.addColorStop(0.3, "rgba(0,8,20,0.3)");
    v.addColorStop(1, "rgba(0,8,20,0.92)");
    c.fillStyle = v;
    c.fillRect(0, 0, w, h);
    const sides = c.createLinearGradient(0, 0, w, 0);
    sides.addColorStop(0, "rgba(0,8,20,0.7)");
    sides.addColorStop(0.3, "rgba(0,8,20,0)");
    sides.addColorStop(0.7, "rgba(0,8,20,0)");
    sides.addColorStop(1, "rgba(0,8,20,0.7)");
    c.fillStyle = sides;
    c.fillRect(0, 0, w, h);
  });
  const washMat = new MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: AdditiveBlending });
  const darkMat = new MeshBasicMaterial({ map: darkTex, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lightWash = new Mesh(new PlaneGeometry(W, H), washMat);
  lightWash.position.set(0, H / 2, D / 2 + 0.03);
  lightWash.renderOrder = 7;
  lightWash.visible = false;
  scene.add(lightWash);
  const lightDark = new Mesh(new PlaneGeometry(W, H), darkMat);
  lightDark.position.set(0, H / 2, D / 2 + 0.025);
  lightDark.renderOrder = 6;
  lightDark.visible = false;
  scene.add(lightDark);
  const frame = new Mesh(merge(frameParts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  scene.add(frame);

  // ---- glass: back + side panes faintly visible; front kept clear ----
  const glassMat = new MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.06, depthWrite: false, side: DoubleSide });
  const back = new Mesh(new PlaneGeometry(W, T + 0.3), glassMat);
  back.position.set(0, T / 2, -D / 2);
  scene.add(back);
  // back panel backdrop (swappable painted background, see look.ts)
  const backdropMat = new MeshBasicMaterial({ map: backgroundTexture("classic") });
  const backTint = new Color();
  const backdropWhite = new Color(0xffffff);
  const backdropMesh = new Mesh(new PlaneGeometry(W, T + 0.4), backdropMat);
  backdropMesh.position.set(0, T / 2, -D / 2 - 0.02);
  scene.add(backdropMesh);
  // side panes: clear glass like the front, so you see the room through them (shares the glass material, so
  // they also fog up with a dirty tank)
  const sideGeo = new PlaneGeometry(D, T + 0.4);
  const sidePanels: Object3D[] = [];
  for (const sx of [-1, 1]) {
    const side = new Mesh(sideGeo, glassMat);
    side.rotation.y = sx * -Math.PI / 2;
    side.position.set(sx * (W / 2 + 0.02), T / 2, 0);
    scene.add(side);
    sidePanels.push(side);
  }
  // front glass glare streaks
  const glare = new Mesh(
    merge([
      paint(new PlaneGeometry(0.25, H * 1.1), (_x, _y, _z, o) => o.setHex(0xffffff)).rotateZ(-0.5).translate(-W * 0.32, H / 2, 0),
      paint(new PlaneGeometry(0.1, H * 1.1), (_x, _y, _z, o) => o.setHex(0xffffff)).rotateZ(-0.5).translate(-W * 0.24, H / 2, 0),
    ]),
    new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.07, depthWrite: false, fog: false }),
  );
  glare.position.z = D / 2 + 0.01;
  glare.renderOrder = 5;
  scene.add(glare);

  // ---- gravel floor (smooth undulating plane with pebble-tinted vertices) ----
  const fg = new PlaneGeometry(W, D, 80, 40);
  fg.rotateX(-Math.PI / 2);
  const fp = fg.getAttribute("position") as BufferAttribute;
  for (let i = 0; i < fp.count; i++) fp.setY(i, floorHeight(fp.getX(i), fp.getZ(i)));
  const floor = paint(fg, (_x, _y, _z, o) => o.setHex(0xffffff), true);
  const floorMesh = new Mesh(floor, floorMat);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
  // front skirt so the gravel bed reads as a solid layer through the glass
  const skirt = paint(new PlaneGeometry(W, TANK.sand + 0.25, 80, 2), (_x, _y, _z, o) => o.setHex(0xffffff), true);
  const skirtMesh = new Mesh(skirt, decorMat);
  skirtMesh.position.set(0, (TANK.sand + 0.25) / 2 - 0.15, D / 2 + 0.01);
  scene.add(skirtMesh);
  // side skirts too, so the gravel bed is a solid layer when you look in from the side (lid off)
  const sideSkirts = [-1, 1].map((sx) => {
    const g = paint(new PlaneGeometry(D, TANK.sand + 0.25, 40, 2), (_x, _y, _z, o) => o.setHex(0xffffff), true);
    const m = new Mesh(g, decorMat);
    m.rotation.y = sx * Math.PI / 2;
    m.position.set(sx * (W / 2 + 0.01), (TANK.sand + 0.25) / 2 - 0.15, 0);
    scene.add(m);
    return g;
  });
  const _col = new Color();
  function recolor(geo: BufferGeometry, fn: (x: number, y: number, z: number, o: Color) => void) {
    const pos = geo.getAttribute("position") as BufferAttribute;
    const col = geo.getAttribute("color") as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      fn(pos.getX(i), pos.getY(i), pos.getZ(i), _col);
      col.setXYZ(i, _col.r, _col.g, _col.b);
    }
    col.needsUpdate = true;
  }

  // ---- water surface ----
  const sg = new PlaneGeometry(W, D, 16, 8);
  sg.rotateX(-Math.PI / 2);
  const surface = new Mesh(
    sg,
    new MeshStandardMaterial({ color: 0xbfefff, transparent: true, opacity: 0.45, roughness: 0.15, side: DoubleSide, depthWrite: false }),
  );
  surface.position.y = H;
  surface.renderOrder = 2;
  scene.add(surface);
  const sPos = sg.getAttribute("position") as BufferAttribute;
  const sBase = Float32Array.from(sPos.array as Float32Array);

  const murk = new Mesh(
    new PlaneGeometry(W, H - TANK.sand + 0.1),
    new MeshBasicMaterial({ color: 0x5f7f2a, transparent: true, opacity: 0, depthWrite: false, fog: false }),
  );
  murk.position.set(0, (H + TANK.sand) / 2, D / 2 - 0.03);
  murk.renderOrder = 6;
  scene.add(murk);

  const front = { pos: new Vector3(), target: new Vector3(), fov: 20 };

  const stage: Stage = {
    renderer,
    scene,
    camera,
    fog,
    surface,
    lidStrip,
    setLightWash(color, strength) {
      lightWash.visible = lightDark.visible = strength > 0.002;
      washMat.color.setHex(color);
      washMat.opacity = Math.min(0.75, strength * 0.5);
      darkMat.opacity = Math.min(0.55, strength * 0.4);
    },
    setLightRig(color, strength, night = 0) {
      const k = Math.min(1, strength);
      // at night the whole screen is multiplied toward blue: the lit tank pushes back, so it glows in a dark room
      const boost = 1 + 1.0 * night * k;
      const over = Math.min(0.4, Math.max(0, strength - 1));
      // less flat ambient, so the key light has something to stand out from
      hemi.intensity = (2.4 - 1.3 * k) * boost;
      hemiSky.setHex(0xffffff).lerp(backTint.setHex(color), 0.2 * k);
      hemi.color.copy(hemiSky);
      hemiGround.setHex(0xa9c9d2).lerp(backTint.setHex(color).multiplyScalar(0.35), 0.7 * k);
      hemi.groundColor.copy(hemiGround);
      key.color.setHex(color).lerp(backTint.setHex(0xfff8ee), color === 0xeaf6ff ? 0.85 : 0.1);
      key.intensity = 5 * strength * boost;
      // the water behind goes deep and dark in the lamp's colour, so the lit subjects in front pop
      backTint.setHex(color).lerp(backdropWhite, 0.15).multiplyScalar((0.27 + 0.06 * over) * boost);
      backdropMat.color.copy(backdropWhite).lerp(backTint, k);
      // plants and decor read brighter and richer under the light
      plantMat.color.setScalar(1 + 0.3 * k);
      // the light is for the tank: cancel its tint and brightness on the room's furniture, books and pictures
      const kc = key.color, hs = hemi.color, hi = hemi.intensity, ki = key.intensity * 0.45;
      const ch = (a: number, b: number) => MathUtils.clamp(2.4 / Math.max(0.3, hi * a + ki * b), 0.55, 1.5);
      roomLitMat.color.setRGB(ch(hs.r, kc.r), ch(hs.g, kc.g), ch(hs.b, kc.b));
    },
    setShadows(on) {
      key.shadow.autoUpdate = on;
    },
    setLid(on) {
      hood.visible = on;
      lidStrip.visible = on;
    },
    front,
    maxPixelRatio,
    glassMat,
    murk,
    povOnly: [room.povOnly],
    roomFrontZ: room.frontZ,
    roomBounds: room.bounds,
    pendant: room.pendant,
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
      for (const g of sideSkirts) recolor(g, (x, y, _z, o) => skirtColor(def, x, y > 0, o));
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
      const tan = Math.tan(MathUtils.degToRad(fov / 2));
      const portrait = aspect < 1;
      const fitW = portrait ? W / 2 / 0.66 : (W + 0.9) / 2; // phones: the tank fills ~2/3 of the width, so the room shows round it like on desktop
      const fitH = (T + 1.2) / 2 / (portrait ? 0.62 : 0.78); // reserve room for HUD
      const dist = Math.max(fitH / tan, fitW / (tan * aspect));
      const cy = T / 2 + (portrait ? 0.15 : 0.05);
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
