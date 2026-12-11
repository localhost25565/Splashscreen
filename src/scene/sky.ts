// The view out of the bedroom window: sky, sun, moon, stars and clouds, painted per pixel from the direction the camera
// looks through the glass, so all of it sits infinitely far away. Moving round the room, the window frame slides over a
// sky that stays put (a picture just behind the glass would slide with the frame and squash at an angle). The clouds
// float on a layer high above: big overhead, smaller and fainter toward the horizon. One plane behind the window carries
// it; its vertex colours are the sky's gradient (see Room.setTime).
import { Color, ShaderMaterial, Vector2, Vector3 } from "three";

const VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vCol;
void main() {
  vCol = color.rgb;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform vec3 uTint, uHaze, uGlow, uSun, uMoon, uCloud, uSunDir, uMoonDir;
uniform float uSunK, uMoonK, uStars, uTwilight;
uniform vec2 uDrift;
varying vec3 vWorld;
varying vec3 vCol;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.5 * noise(p);
  p = p * 2.03 + 17.1; v += 0.25 * noise(p);
  p = p * 2.01 + 31.7; v += 0.125 * noise(p);
  return v / 0.875;
}
// a soft round disc of angular radius r (radians) round direction c
float disc(vec3 d, vec3 c, float r) { return smoothstep(r * 1.08, r * 0.92, acos(clamp(dot(d, c), -1.0, 1.0))); }

void main() {
  vec3 dir = normalize(vWorld - cameraPosition);
  float el = dir.y;
  // the gradient, paler along the horizon: the sky goes on far past the window
  vec3 col = mix(vCol, uHaze, (1.0 - smoothstep(-0.02, 0.25, el)) * 0.35);
  float above = smoothstep(-0.015, 0.01, el); // the sun and moon set behind the haze

  // stars: a few faint pinpricks at night
  if (uStars > 0.001) {
    vec3 c = dir * 80.0, cell = floor(c);
    vec3 at = vec3(hash3(cell + 7.1), hash3(cell + 3.7), hash3(cell + 1.3)) * 0.6 + 0.2;
    float s = step(0.97, hash3(cell)) * smoothstep(0.17, 0.04, length(fract(c) - at)) * (0.45 + 0.55 * hash3(cell + 9.9));
    col += vec3(0.85, 0.9, 1.0) * s * 2.2 * uStars * smoothstep(0.04, 0.25, el);
  }

  // the sun: a warm glow over that side of the sky at sunset and sunrise, a soft halo and the disc
  float ds = max(dot(dir, uSunDir), 0.0);
  col += uGlow * pow(ds, 5.0) * uTwilight * 0.5 * smoothstep(-0.2, 0.05, el);
  col += uSun * pow(ds, 220.0) * 0.45 * uSunK * above;
  col = mix(col, uSun, disc(dir, uSunDir, 0.05) * uSunK * above);

  // the moon: a pale full moon with three faint craters, and a dim halo
  float dm = max(dot(dir, uMoonDir), 0.0);
  col += uMoon * pow(dm, 400.0) * 0.18 * uMoonK * above;
  vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir)), my = cross(uMoonDir, mx);
  vec2 m = vec2(dot(dir, mx), dot(dir, my)) / 0.045;
  float crater = smoothstep(0.23, 0.19, length(m - vec2(-0.3, 0.24))) + smoothstep(0.17, 0.13, length(m - vec2(0.33, -0.14)))
    + smoothstep(0.13, 0.1, length(m - vec2(0.06, -0.47)));
  col = mix(col, uMoon * (1.0 - 0.12 * min(crater, 1.0)), disc(dir, uMoonDir, 0.045) * uMoonK * above);

  // clouds on a layer high overhead: puffy, a little shaded underneath, thinning into the haze toward the horizon
  if (el > 0.0) {
    vec2 q = dir.xz / max(el, 0.05) * 1.3 + uDrift;
    float d = fbm(q);
    float a = smoothstep(0.58, 0.62, d) * smoothstep(0.03, 0.3, el);
    float under = smoothstep(0.56, 0.7, fbm(q + vec2(0.0, 0.22))); // more cloud just above it on screen: this is its underside
    vec3 cc = uCloud * (1.0 - 0.18 * under) * (0.94 + 0.06 * smoothstep(0.6, 0.75, d));
    cc = mix(cc, uHaze, (1.0 - smoothstep(0.05, 0.45, el)) * 0.5);
    col = mix(col, cc, a * 0.95);
  }

  gl_FragColor = vec4(col * uTint, 1.0);
  #include <colorspace_fragment>
}`;

export interface Sky {
  material: ShaderMaterial;
  /** the haze along the horizon, the warm sunset glow round the sun, and the colours of the sun, moon and clouds */
  haze: Color;
  glow: Color;
  sun: Color;
  moon: Color;
  cloud: Color;
  /** unit directions to the sun and moon (world space) */
  sunDir: Vector3;
  moonDir: Vector3;
  /** set how much of the sun, the moon and the stars shows (0..1), the sunset glow (0..1) and how far the clouds drifted */
  set(sunK: number, moonK: number, stars: number, twilight: number, drift: number): void;
}

/** `tint` is shared: the room's tint (seen from inside the tank, the night) applies to the view outside too */
export function createSky(tint: Color): Sky {
  const u = {
    uTint: { value: tint },
    uHaze: { value: new Color() },
    uGlow: { value: new Color() },
    uSun: { value: new Color() },
    uMoon: { value: new Color() },
    uCloud: { value: new Color() },
    uSunDir: { value: new Vector3(0, 1, 0) },
    uMoonDir: { value: new Vector3(0, -1, 0) },
    uSunK: { value: 0 },
    uMoonK: { value: 0 },
    uStars: { value: 0 },
    uTwilight: { value: 0 },
    uDrift: { value: new Vector2() },
  };
  const material = new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, fog: false });
  return {
    material,
    haze: u.uHaze.value,
    glow: u.uGlow.value,
    sun: u.uSun.value,
    moon: u.uMoon.value,
    cloud: u.uCloud.value,
    sunDir: u.uSunDir.value,
    moonDir: u.uMoonDir.value,
    set(sunK, moonK, stars, twilight, drift) {
      u.uSunK.value = sunK;
      u.uMoonK.value = moonK;
      u.uStars.value = stars;
      u.uTwilight.value = twilight;
      u.uDrift.value.set(drift, drift * 0.3);
    },
  };
}
