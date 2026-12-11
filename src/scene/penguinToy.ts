// The penguin soft toy: a sculpted shape (penguinToyData.ts, one smooth shell: head, body, wings and feet) painted with
// vertex colours in code: dark grey back and wings, a white face under a heart-shaped hairline, a white belly, orange beak
// and feet, glossy black eyes with a sparkle and rosy cheeks. The eyes and cheeks are small separate shapes set on the
// surface (found by casting rays at it), since the sculpt is too coarse to colour them per vertex.
import { BufferAttribute, BufferGeometry, Color, MathUtils, Mesh, Raycaster, SphereGeometry, Vector3 } from "three";
import { PENGUIN_DATA as D } from "./penguinToyData";

const DARK = 0x4b4d52, WHITE = 0xf3f2ee, ORANGE = 0xeea23a, PINK = 0xf6b3b6;
const ss = MathUtils.smoothstep;

function unpack(b64: string) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Uint16Array(u.buffer);
}

/** the toy standing on y = 0, 3.4 tall, facing +z: the painted shell plus its eyes and cheeks */
export function penguinToy(): BufferGeometry[] {
  const q = unpack(D.verts), idx = unpack(D.tris), pos = new Float32Array(q.length);
  for (let i = 0; i < q.length; i++) pos[i] = D.lo[i % 3] + (q[i] / 65535) * (D.hi[i % 3] - D.lo[i % 3]);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  g.computeVertexNormals();

  const n = pos.length / 3, nor = g.getAttribute("normal"), col = new Float32Array(n * 3);
  const c = new Color(), dark = new Color(DARK), white = new Color(WHITE), orange = new Color(ORANGE), pink = new Color(PINK);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], nz = nor.getZ(i), ax = Math.abs(x);
    c.copy(dark);
    // the face: the front of the head under a hairline that rises over each eye and dips at the middle
    const hair = 3.04 - 0.42 * (1 - ss(ax, 0, 0.5)) - 0.6 * ss(ax, 0.7, 1.1);
    const face = ss(nz, 0.1, 0.35) * ss(y, 1.62, 1.8) * (1 - ss(y, hair - 0.06, hair + 0.06)) * (1 - ss(ax, 1.0, 1.2)) * (1 - ss(ax, 0.55, 0.75) * (1 - ss(y, 1.8, 1.95)));
    // the belly: an oval on the front of the body
    const belly = ss(nz, 0.1, 0.3) * (1 - ss(Math.hypot(x / 0.98, (y - 1.05) / 0.86) * (y > 1.6 ? 0.8 : 1), 0.92, 1.0)) * (1 - ss(y, 2.05, 2.15)) * (1 - ss(ax, 0.55, 0.72) * ss(y, 1.45, 1.65)); // (the white neck stays between the shoulders)
    c.lerp(white, Math.max(face, belly));
    // rosy cheeks on the face, orange beak, orange feet
    c.lerp(pink, (1 - ss(Math.hypot(ax - 0.8, y - 2.12), 0.12, 0.3)) * face * 0.75);
    c.lerp(orange, 1 - ss(Math.hypot(x, (y - 2.17) * 1.4), 0.14, 0.26));
    c.lerp(orange, 1 - ss(y, 0.2, 0.32));
    // a touch lighter toward the top, deeper underneath
    c.offsetHSL(0, 0, (y - 1.7) * 0.012);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new BufferAttribute(col, 3));

  // eyes and cheeks sit on the surface at the point a ray from the front hits
  const ray = new Raycaster(), hit = new Mesh(g), from = new Vector3(), dir = new Vector3(0, 0, -1);
  const surfaceZ = (x: number, y: number) => {
    ray.set(from.set(x, y, 5), dir);
    return ray.intersectObject(hit)[0]?.point.z ?? 1;
  };
  const out: BufferGeometry[] = [g.toNonIndexed()]; // (non-indexed like the eyes and cheeks, so they merge)
  const ball = (x: number, y: number, rx: number, ry: number, rz: number, hex: number, lift: number) => {
    const s = new SphereGeometry(1, 16, 12).scale(rx, ry, rz).translate(x, y, surfaceZ(x, y) + lift).toNonIndexed();
    const cc = new Color(hex), a = new Float32Array(s.getAttribute("position").count * 3);
    for (let i = 0; i < a.length; i += 3) { a[i] = cc.r; a[i + 1] = cc.g; a[i + 2] = cc.b; }
    s.setAttribute("color", new BufferAttribute(a, 3));
    s.deleteAttribute("uv");
    out.push(s);
  };
  for (const sx of [-1, 1]) {
    ball(sx * 0.55, 2.33, 0.125, 0.145, 0.045, 0x0d0d11, -0.005); // glossy black eyes
    ball(sx * 0.55 - 0.04, 2.39, 0.042, 0.05, 0.03, 0xffffff, 0.03); // their sparkle
    ball(sx * 0.55 + 0.045, 2.28, 0.02, 0.024, 0.02, 0xffffff, 0.035);
  }
  return out;
}
