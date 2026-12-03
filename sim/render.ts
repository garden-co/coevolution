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
    const { scale, ox, oy } = this.fit(ctx);
    const W = w.width * scale;
    const H = w.height * scale;
    const t = w.tick;

    // Ground: dusk plum, with plants as jade, minerals as violet, heat as peach.
    const px = this.image.data;
    const tints = [...w.fieldDefs.values()].filter((f) => f.tint);
    for (let i = 0; i < w.cols * w.rows; i++) {
      let r = 30, g = 15, b = 32;
      for (const f of tints) {
        const v = Math.min(1, w.fields.get(f.id)![i]);
        const [tr, tg, tb] = f.tint!;
        r += tr * v * 0.5;
        g += tg * v * 0.5;
        b += tb * v * 0.5;
      }
      px[i * 4] = r;
      px[i * 4 + 1] = g;
      px[i * 4 + 2] = b;
      px[i * 4 + 3] = 255;
    }
    this.gctx.putImageData(this.image, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    // The island sits in a framed window with rounded corners.
    const radius = 22 * (scale > 0.8 ? 1 : 0.6);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 40;
    roundRect(ctx, ox, oy, W, H, radius);
    ctx.fillStyle = "#1e0f1c";
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, ox, oy, W, H, radius);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    // Blur the ground so cells melt together.
    ctx.filter = `blur(${Math.max(2, w.cell * scale * 0.7)}px)`;
    ctx.drawImage(this.ground, ox, oy, W, H);
    ctx.filter = "none";

    // The sunniest ground gets a soft rainbow beam, strongest at midday.
    const day = w.light(w.width * 0.25, 0);
    const bx = ox + W * 0.25;
    const beam = ctx.createLinearGradient(bx - W * 0.12, 0, bx + W * 0.12, 0);
    const a = 0.1 + 0.16 * day;
    beam.addColorStop(0, "rgba(255,120,120,0)");
    beam.addColorStop(0.3, `rgba(255,150,110,${a * 0.6})`);
    beam.addColorStop(0.45, `rgba(255,225,150,${a})`);
    beam.addColorStop(0.55, `rgba(150,230,200,${a * 0.8})`);
    beam.addColorStop(0.7, `rgba(150,140,255,${a * 0.6})`);
    beam.addColorStop(1, "rgba(150,120,255,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = beam;
    ctx.fillRect(ox, oy, W, H);
    ctx.globalCompositeOperation = "source-over";

    // Night: indigo shadow, and stars come out.
    const night = Math.max(0, Math.min(1, 1 - w.light(w.width * 0.25, 0) * 1.4));
    ctx.fillStyle = `rgba(20, 8, 45, ${night * 0.5})`;
    ctx.fillRect(ox, oy, W, H);
    if (night > 0.2) {
      ctx.fillStyle = `rgba(246,234,216,${(night - 0.2) * 0.7})`;
      for (const [sx, sy, sz] of this.stars) {
        const tw = 0.6 + 0.4 * Math.sin(t * 0.05 + sx * 13);
        ctx.globalAlpha = tw;
        ctx.fillRect(ox + sx * W, oy + sy * H, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    // Glow under every creature, added light so crowds shimmer.
    ctx.globalCompositeOperation = "lighter";
    for (const c of w.creatures) {
      if (opts.highlight && c.species !== opts.highlight) continue;
      const r = w.radius(c);
      const hue = w.gene(c, "hue");
      ctx.fillStyle = c.base === "silicon" ? `hsla(${hue}, 60%, 70%, 0.10)` : `hsla(${hue}, 85%, 60%, 0.12)`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    for (const c of w.creatures) {
      const base = w.bases.get(c.base);
      const r = w.radius(c);
      const dim = opts.highlight && c.species !== opts.highlight;
      const hue = w.gene(c, "hue");
      const silicon = c.base === "silicon";
      ctx.fillStyle = silicon ? `hsla(${hue}, 40%, 82%, ${dim ? 0.12 : 0.95})` : `hsla(${hue}, 78%, 66%, ${dim ? 0.12 : 0.95})`;
      ctx.save();
      ctx.translate(c.x, c.y);
      if (base?.draw) base.draw(ctx, c, r, t);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (silicon && !dim) {
        ctx.strokeStyle = "rgba(235,180,141,0.8)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      // Hunters get a dark mouth.
      if (w.gene(c, "diet") > 0.5 && !dim) {
        ctx.strokeStyle = "rgba(34,17,31,0.75)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, -0.6, 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }
    const sel = opts.selected;
    if (sel && sel.alive) {
      ctx.strokeStyle = "#f6ead8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sel.x, sel.y, w.radius(sel) + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(235,180,141,0.3)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(sel.x, sel.y, w.gene(sel, "sense"), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const m of w.mods) m.draw?.(ctx, w);
    ctx.restore();

    // The frame: a thin gold double line with sparkles at the corners.
    ctx.save();
    ctx.strokeStyle = "rgba(235,180,141,0.55)";
    ctx.lineWidth = 1;
    roundRect(ctx, ox + 0.5, oy + 0.5, W - 1, H - 1, radius);
    ctx.stroke();
    ctx.strokeStyle = "rgba(235,180,141,0.2)";
    roundRect(ctx, ox - 6, oy - 6, W + 12, H + 12, radius + 6);
    ctx.stroke();
    ctx.fillStyle = "#ebb48d";
    const f = Math.max(12, 16 * devicePixelRatio * Math.min(1, scale));
    for (const [x, y] of [[ox - 6, oy - 6], [ox + W + 6, oy - 6], [ox - 6, oy + H + 6], [ox + W + 6, oy + H + 6], [ox + W / 2, oy + H + 6]]) sparkle(ctx, x, y, f / 2);
    ctx.restore();
  }

  private stars: [number, number, number][] = Array.from({ length: 140 }, () => [Math.random(), Math.random(), Math.random() < 0.15 ? 2 : 1]);

  private fit(ctx: CanvasRenderingContext2D) {
    const w = this.world;
    const { width: cw, height: ch } = ctx.canvas;
    const pad = Math.min(cw, ch) * 0.06 + 20;
    const top = Math.min(ch * 0.12, 110 * devicePixelRatio);
    const scale = Math.min((cw - pad * 2) / w.width, (ch - top - pad) / w.height);
    const ox = (cw - w.width * scale) / 2;
    // Sit high on tall screens (phones), centred otherwise.
    const spare = ch - top - pad - w.height * scale;
    const oy = top + (ch > cw ? Math.min(spare / 2, pad) : spare / 2);
    return { scale, ox, oy };
  }

  /** Canvas pixel → world point. */
  toWorld(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const { scale, ox, oy } = this.fit(ctx);
    return { x: (x - ox) / scale, y: (y - oy) / scale };
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A four-pointed star, the ✦ of the conference site. */
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2;
    const d = k % 2 ? r * 0.28 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}
