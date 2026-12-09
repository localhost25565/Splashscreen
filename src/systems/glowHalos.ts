// Night glow for fluorescent fish (GloFish). The night tint is a multiply layer over the whole 3D view, so a fish can't
// get brighter than the tint allows from inside the scene. Instead each glowing fish gets a soft halo of its own
// colour, drawn above the tint with a "screen" blend: in the dark the fish seems to light itself and the water around it.
import { Vector3, type Camera } from "three";

export interface Glower {
  pos: Vector3;
  /** roughly the fish's half length in world units */
  radius: number;
  /** body colour as 0xRRGGBB */
  color: number;
}

const _c = new Vector3();
const _e = new Vector3();
const _r = new Vector3();

export class GlowHalos {
  private els: HTMLDivElement[] = [];
  private colors: number[] = [];
  constructor(private parent: HTMLElement) {}

  /** `strength` 0..1: how dark it is around the fish (0 hides every halo) */
  update(list: Glower[], camera: Camera, strength: number) {
    const w = this.parent.clientWidth, h = this.parent.clientHeight;
    camera.updateMatrixWorld();
    _r.setFromMatrixColumn(camera.matrixWorld, 0);
    let n = 0;
    if (strength > 0.01 && w > 0) {
      for (const g of list) {
        _c.copy(g.pos).project(camera);
        if (_c.z > 1 || _c.z < -1) continue;
        _e.copy(g.pos).addScaledVector(_r, g.radius).project(camera);
        const px = Math.hypot((_e.x - _c.x) * w * 0.5, (_e.y - _c.y) * h * 0.5);
        if (px < 1) continue;
        const el = this.el(n);
        const size = px * 3.2;
        el.style.width = el.style.height = `${size.toFixed(1)}px`;
        el.style.transform = `translate(${((_c.x * 0.5 + 0.5) * w - size / 2).toFixed(1)}px, ${((-_c.y * 0.5 + 0.5) * h - size / 2).toFixed(1)}px)`;
        el.style.opacity = Math.min(1, strength).toFixed(2);
        if (this.colors[n] !== g.color) {
          this.colors[n] = g.color;
          const r = (g.color >> 16) & 255, gr = (g.color >> 8) & 255, b = g.color & 255;
          el.style.background = `radial-gradient(circle, rgba(${r},${gr},${b},0.85) 0%, rgba(${r},${gr},${b},0.4) 30%, rgba(${r},${gr},${b},0) 68%)`;
        }
        el.style.display = "block";
        n++;
      }
    }
    for (let i = n; i < this.els.length; i++) this.els[i].style.display = "none";
  }

  hide() {
    for (const el of this.els) el.style.display = "none";
  }

  private el(i: number) {
    let el = this.els[i];
    if (!el) {
      el = document.createElement("div");
      el.className = "glow-halo";
      this.parent.appendChild(el);
      this.els[i] = el;
    }
    return el;
  }
}
