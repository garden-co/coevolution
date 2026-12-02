import type { Creature, World } from "./types";

// Draws an island onto a canvas. The ground shows its fields (plants green,
// minerals violet, heat orange); night falls over it as the day turns.
export class Renderer {
  private ground: HTMLCanvasElement;
  private gctx: CanvasRenderingContext2D;
  private image: ImageData;

  constructor(private world: World) {
    this.ground = document.createElement("canvas");
    this.ground.width = world.cols;
    this.ground.height = world.rows;
    this.gctx = this.ground.getContext("2d")!;
    this.image = this.gctx.createImageData(world.cols, world.rows);
  }

  draw(ctx: CanvasRenderingContext2D, opts: { highlight?: string; selected?: Creature }) {
    const w = this.world;
    const { width: cw, height: ch } = ctx.canvas;
    const scale = Math.min(cw / w.width, ch / w.height);
    const ox = (cw - w.width * scale) / 2;
    const oy = (ch - w.height * scale) / 2;

    // Ground.
    const px = this.image.data;
    const tints = [...w.fieldDefs.values()].filter((f) => f.tint);
    for (let i = 0; i < w.cols * w.rows; i++) {
      let r = 18, g = 22, b = 26;
      for (const f of tints) {
        const v = Math.min(1, w.fields.get(f.id)![i]);
        const [tr, tg, tb] = f.tint!;
        r += tr * v * 0.55;
        g += tg * v * 0.55;
        b += tb * v * 0.55;
      }
      px[i * 4] = r;
      px[i * 4 + 1] = g;
      px[i * 4 + 2] = b;
      px[i * 4 + 3] = 255;
    }
    this.gctx.putImageData(this.image, 0, 0);
    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.ground, ox, oy, w.width * scale, w.height * scale);

    // Night, as a shadow that follows the light.
    const night = 1 - w.light(w.width * 0.75, 0) / 1;
    ctx.fillStyle = `rgba(5, 8, 25, ${Math.max(0, Math.min(0.45, night * 0.5))})`;
    ctx.fillRect(ox, oy, w.width * scale, w.height * scale);

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    for (const c of w.creatures) {
      const base = w.bases.get(c.base);
      const r = w.radius(c);
      const dim = opts.highlight && c.species !== opts.highlight;
      const hue = w.gene(c, "hue");
      const light = c.base === "silicon" ? 70 : 55;
      ctx.fillStyle = `hsla(${hue}, ${c.base === "silicon" ? 45 : 70}%, ${light}%, ${dim ? 0.15 : 0.95})`;
      ctx.save();
      ctx.translate(c.x, c.y);
      if (base?.draw) base.draw(ctx, c, r, w.tick);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Hunters get a dark mouth.
      if (w.gene(c, "diet") > 0.5 && !dim) {
        ctx.strokeStyle = "rgba(0,0,0,0.6)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, -0.6, 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }
    const sel = opts.selected;
    if (sel && sel.alive) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sel.x, sel.y, w.radius(sel) + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.arc(sel.x, sel.y, w.gene(sel, "sense"), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const m of w.mods) m.draw?.(ctx, w);
    ctx.restore();
  }

  /** Canvas pixel → world point. */
  toWorld(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const w = this.world;
    const { width: cw, height: ch } = ctx.canvas;
    const scale = Math.min(cw / w.width, ch / w.height);
    const ox = (cw - w.width * scale) / 2;
    const oy = (ch - w.height * scale) / 2;
    return { x: (x - ox) / scale, y: (y - oy) / scale };
  }
}
