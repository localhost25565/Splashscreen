// A full-screen ripple, like the wave that rolls across an iPhone on NameDrop: a ring of bent light spreads out from
// a touch point, with a soft glow on its crest and a hint of colour fringing. Used when wallpaper mode starts or ends.
//
// It is a post pass that only runs while a ripple is playing: the frame is drawn to the screen exactly as usual, its
// finished pixels are copied into a texture, and a full-screen triangle draws them back with the distortion. Copying
// the finished frame (rather than drawing the scene into a separate buffer) keeps every colour identical: some of the
// game's own shaders (glass sheen, particles, water rings) write display colours directly, and would come out brighter
// through a linear buffer. The rest of the time nothing extra runs.
import {
  BufferGeometry,
  Float32BufferAttribute,
  FramebufferTexture,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  type Camera,
  type WebGLRenderer,
} from "three";

/** seconds for the ring to roll off the screen */
const DURATION = 1.15;

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uCenter;   // touch point, 0..1 (y up)
uniform float uAspect;  // width / height
uniform float uP;       // progress 0..1
uniform float uDir;     // 1 = entering (bright, outward), -1 = leaving (softer)
varying vec2 vUv;

// one travelling wave: a crest that pushes pixels outward and a trough that pulls them in behind it
float wave(float dist, float r, float w) {
  float x = (dist - r) / w;
  return -x * exp(-x * x) * 1.6;
}
float crest(float dist, float r, float w) {
  float x = (dist - r) / w;
  return exp(-x * x);
}

void main() {
  vec2 d = vUv - uCenter;
  d.x *= uAspect;
  float dist = length(d);
  vec2 dir = dist > 1e-4 ? d / dist : vec2(0.0);

  // far enough to clear the furthest corner
  float maxR = length(vec2(max(uCenter.x, 1.0 - uCenter.x) * uAspect, max(uCenter.y, 1.0 - uCenter.y))) + 0.3;
  float e = 1.0 - pow(1.0 - uP, 2.2);           // fast start, gentle finish
  float fade = pow(1.0 - uP, 1.4);
  float r1 = e * maxR;
  float r2 = max(0.0, e - 0.16) * maxR;          // a smaller echo following the first ring
  float w1 = 0.035 + 0.06 * e;
  float w2 = 0.03 + 0.045 * e;

  float push = wave(dist, r1, w1) + 0.45 * wave(dist, r2, w2);
  float glow = crest(dist, r1, w1) + 0.35 * crest(dist, r2, w2);

  // the whole screen gives a tiny squeeze toward the touch at the start, then springs back
  float squeeze = 0.012 * sin(min(uP * 3.0, 1.0) * 3.14159) ;

  vec2 off = dir * (push * 0.04 * fade - squeeze * (1.0 - smoothstep(0.0, 0.6, dist)));
  off.x /= uAspect;
  vec2 ca = dir * glow * 0.007 * fade;
  ca.x /= uAspect;

  vec2 uv = vUv - off;
  vec3 col;
  col.r = texture2D(tScene, uv - ca).r;
  col.g = texture2D(tScene, uv).g;
  col.b = texture2D(tScene, uv + ca).b;

  // a cool, glassy shine on the crest; brighter going in than coming out
  float shine = glow * fade * (uDir > 0.0 ? 0.2 : 0.12);
  col += vec3(0.78, 0.92, 1.0) * shine;
  // a faint flash at the touch point as it starts
  col += vec3(0.85, 0.95, 1.0) * 0.14 * (1.0 - smoothstep(0.0, 0.2, uP)) * (1.0 - smoothstep(0.0, 0.25, dist));

  // the copied pixels are already display colours, so they go back out as they are (no colour-space conversion)
  gl_FragColor = vec4(col, 1.0);
}`;

export class ScreenRipple {
  private copy: FramebufferTexture;
  private quad: Mesh;
  private quadScene = new Scene();
  private quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: ShaderMaterial;
  private size = new Vector2();
  private t = -1;

  constructor(private renderer: WebGLRenderer) {
    this.copy = new FramebufferTexture(1, 1);
    this.mat = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        tScene: { value: this.copy },
        uCenter: { value: new Vector2(0.5, 0.5) },
        uAspect: { value: 1 },
        uP: { value: 0 },
        uDir: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });
    // one triangle that covers the screen
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new Mesh(geo, this.mat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  get active() {
    return this.t >= 0;
  }

  /**
   * Start a ripple from a point on screen (CSS px inside a w × h view).
   * `entering` makes the brighter "going in" version; the way out is a little softer.
   */
  play(x: number, y: number, w: number, h: number, entering: boolean) {
    const u = this.mat.uniforms;
    (u.uCenter.value as Vector2).set(x / Math.max(1, w), 1 - y / Math.max(1, h));
    u.uDir.value = entering ? 1 : -1;
    this.t = 0;
  }

  stop() {
    this.t = -1;
  }

  /** Draw the frame: straight to the screen when idle, through the ripple pass while one is playing. */
  render(scene: Scene, camera: Camera, dt: number) {
    if (this.t < 0) {
      this.renderer.render(scene, camera);
      return;
    }
    this.t += dt;
    const p = Math.min(1, this.t / DURATION);
    this.renderer.getDrawingBufferSize(this.size);
    if (this.copy.image.width !== this.size.x || this.copy.image.height !== this.size.y) {
      this.copy.dispose();
      this.copy = new FramebufferTexture(this.size.x, this.size.y);
      this.mat.uniforms.tScene.value = this.copy;
    }
    const u = this.mat.uniforms;
    u.uP.value = p;
    u.uAspect.value = this.size.x / Math.max(1, this.size.y);

    // the normal frame, its pixels copied, then drawn back over it bent by the ripple
    this.renderer.render(scene, camera);
    this.renderer.copyFramebufferToTexture(this.copy);
    this.renderer.render(this.quadScene, this.quadCam);

    if (p >= 1) {
      this.t = -1;
      // give the GPU memory back between ripples (it is a full-screen copy)
      this.copy.dispose();
      this.copy = new FramebufferTexture(1, 1);
      this.mat.uniforms.tScene.value = this.copy;
    }
  }
}
