// The browser's window onto the world: a connection that keeps the latest
// frames, the ground and the species list, and a renderer that draws them
// through a camera you can pan and zoom.
import { decodeFrame, decodeGround, FRAME, GROUND, type ClientMessage, type Seen, type ServerMessage, type SpeciesInfo } from "@/sim/protocol";
import { mods } from "@/sim/mods";
import type { BaseForm, Creature, FieldDef } from "@/sim/types";

export interface Hello {
  width: number;
  height: number;
  cols: number;
  rows: number;
  bases: string[];
  fields: string[];
  tickRate: number;
}

export interface Detail {
  id: number;
  species: string;
  base: string;
  generation: number;
  age: number;
  energy: number;
  genome: Record<string, number>;
  parent?: string;
}

export class Connection {
  hello?: Hello;
  prev = new Map<number, Seen>();
  curr: Seen[] = [];
  currAt = 0;
  frameGap = 125;
  light = 1;
  tick = 0;
  ground?: { cols: number; rows: number; fields: Uint8Array[]; version: number };
  species: SpeciesInfo[] = [];
  population = 0;
  byBase: Record<string, number> = {};
  detail?: Detail;
  connected = false;
  onChange?: () => void;
  private ws?: WebSocket;
  private closed = false;
  private lastView = "";

  constructor() {
    this.open();
  }

  private open() {
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/world`);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    ws.onopen = () => {
      this.connected = true;
      if (this.lastView) ws.send(this.lastView);
      this.onChange?.();
    };
    ws.onclose = () => {
      this.connected = false;
      this.onChange?.();
      if (!this.closed) setTimeout(() => this.open(), 1500);
    };
    ws.onmessage = (e) => {
      if (typeof e.data !== "string") {
        const buf = e.data as ArrayBuffer;
        const kind = new DataView(buf).getUint8(0);
        if (kind === FRAME && this.hello) {
          const f = decodeFrame(buf, this.hello.bases);
          const now = performance.now();
          if (this.currAt) this.frameGap = Math.min(400, Math.max(60, now - this.currAt));
          this.prev = new Map(this.curr.map((c) => [c.id, c]));
          this.curr = f.creatures;
          this.currAt = now;
          this.light = f.light;
          this.tick = f.tick;
        } else if (kind === GROUND) {
          const g = decodeGround(buf);
          this.ground = { ...g, version: (this.ground?.version ?? 0) + 1 };
        }
        return;
      }
      const m = JSON.parse(e.data) as ServerMessage;
      if (m.type === "hello") this.hello = m;
      else if (m.type === "species") {
        this.species = m.species;
        this.population = m.population;
        this.byBase = m.byBase;
      } else if (m.type === "creature") this.detail = m;
      else if (m.type === "gone" && this.detail?.id === m.id) this.detail = undefined;
      this.onChange?.();
    };
  }

  send(m: ClientMessage) {
    const s = JSON.stringify(m);
    if (m.type === "view") this.lastView = s;
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(s);
  }

  close() {
    this.closed = true;
    this.ws?.close();
  }

  /** Where each creature is now, smoothed between the last two frames. */
  positions(now: number): Seen[] {
    const t = Math.min(1, (now - this.currAt) / this.frameGap);
    const out: Seen[] = new Array(this.curr.length);
    for (let i = 0; i < this.curr.length; i++) {
      const c = this.curr[i];
      const p = this.prev.get(c.id);
      if (!p || Math.abs(p.x - c.x) > 80 || Math.abs(p.y - c.y) > 80) out[i] = c;
      else out[i] = { ...c, x: p.x + (c.x - p.x) * t, y: p.y + (c.y - p.y) * t };
    }
    return out;
  }
}

export interface Camera {
  /** World point at the centre of the screen. */
  x: number;
  y: number;
  /** Screen pixels per world unit. */
  zoom: number;
}

const bases = new Map<string, BaseForm>();
const fieldDefs = new Map<string, FieldDef>();
for (const m of mods) {
  for (const b of m.bases ?? []) bases.set(b.id, b);
  for (const f of m.fields ?? []) fieldDefs.set(f.id, f);
}

export class Renderer {
  private ground = document.createElement("canvas");
  private image?: ImageData;
  private groundVersion = -1;
  private stars: [number, number, number][] = Array.from({ length: 400 }, () => [Math.random(), Math.random(), Math.random() < 0.15 ? 2 : 1]);

  constructor(private conn: Connection) {}

  /** The camera's view in world units. */
  static view(cam: Camera, cw: number, ch: number) {
    const w = cw / cam.zoom;
    const h = ch / cam.zoom;
    return { x: cam.x - w / 2, y: cam.y - h / 2, w, h };
  }

  toWorld(cam: Camera, cw: number, ch: number, sx: number, sy: number) {
    return { x: cam.x + (sx - cw / 2) / cam.zoom, y: cam.y + (sy - ch / 2) / cam.zoom };
  }

  private buildGround() {
    const g = this.conn.ground;
    const hello = this.conn.hello;
    if (!g || !hello || g.version === this.groundVersion) return;
    this.groundVersion = g.version;
    if (this.ground.width !== g.cols || this.ground.height !== g.rows || !this.image) {
      this.ground.width = g.cols;
      this.ground.height = g.rows;
      this.image = this.ground.getContext("2d")!.createImageData(g.cols, g.rows);
    }
    const px = this.image.data;
    const tints = hello.fields.map((id) => fieldDefs.get(id)?.tint);
    for (let i = 0; i < g.cols * g.rows; i++) {
      let r = 30, gg = 15, b = 32;
      for (let k = 0; k < g.fields.length; k++) {
        const t = tints[k];
        if (!t) continue;
        const v = g.fields[k][i] / 255;
        r += t[0] * v * 0.5;
        gg += t[1] * v * 0.5;
        b += t[2] * v * 0.5;
      }
      px[i * 4] = r;
      px[i * 4 + 1] = gg;
      px[i * 4 + 2] = b;
      px[i * 4 + 3] = 255;
    }
    this.ground.getContext("2d")!.putImageData(this.image, 0, 0);
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera, opts: { highlight?: number; selected?: number; now: number }) {
    const hello = this.conn.hello;
    const { width: cw, height: ch } = ctx.canvas;
    ctx.clearRect(0, 0, cw, ch);
    if (!hello) return;
    this.buildGround();
    const z = cam.zoom;
    const ox = cw / 2 - cam.x * z;
    const oy = ch / 2 - cam.y * z;
    const W = hello.width * z;
    const H = hello.height * z;
    const t = opts.now / 16;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 40;
    roundRect(ctx, ox, oy, W, H, 22);
    ctx.fillStyle = "#1e0f1c";
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, ox, oy, W, H, 22);
    ctx.clip();
    if (this.conn.ground) {
      ctx.imageSmoothingEnabled = true;
      ctx.filter = `blur(${Math.max(2, (hello.width / hello.cols) * z * 0.7)}px)`;
      ctx.drawImage(this.ground, ox, oy, W, H);
      ctx.filter = "none";
    }

    // The sunniest ground gets a soft rainbow beam, strongest at midday.
    const day = this.conn.light;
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
    ctx.fillRect(Math.max(0, ox), Math.max(0, oy), Math.min(cw, W), Math.min(ch, H));
    ctx.globalCompositeOperation = "source-over";

    // Night: indigo shadow, and stars come out.
    const night = Math.max(0, Math.min(1, 1 - day * 1.4));
    ctx.fillStyle = `rgba(20, 8, 45, ${night * 0.5})`;
    ctx.fillRect(0, 0, cw, ch);
    if (night > 0.2) {
      ctx.fillStyle = `rgba(246,234,216,${(night - 0.2) * 0.7})`;
      for (const [sx, sy, sz] of this.stars) {
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 0.05 + sx * 13);
        ctx.fillRect(ox + sx * W, oy + sy * H, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    const seen = this.conn.positions(opts.now);
    ctx.translate(ox, oy);
    ctx.scale(z, z);
    const view = Renderer.view(cam, cw, ch);
    const visible = seen.filter((c) => c.x > view.x - 30 && c.x < view.x + view.w + 30 && c.y > view.y - 30 && c.y < view.y + view.h + 30);

    // Glow under every creature, added light so crowds shimmer.
    ctx.globalCompositeOperation = "lighter";
    const glow = 1 / Math.max(1, z);
    for (const c of visible) {
      if (opts.highlight !== undefined && c.species !== opts.highlight) continue;
      const r = 5 * c.size;
      ctx.fillStyle = c.base === "silicon" ? `hsla(${c.hue}, 60%, 70%, ${0.1 * glow})` : `hsla(${c.hue}, 85%, 60%, ${0.12 * glow})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    let selected: Seen | undefined;
    for (const c of visible) {
      if (c.id === opts.selected) selected = c;
      const base = bases.get(c.base);
      const r = 5 * c.size;
      const dim = opts.highlight !== undefined && c.species !== opts.highlight;
      const silicon = c.base === "silicon";
      ctx.fillStyle = silicon ? `hsla(${c.hue}, 40%, 82%, ${dim ? 0.12 : 0.95})` : `hsla(${c.hue}, 78%, 66%, ${dim ? 0.12 : 0.95})`;
      ctx.save();
      ctx.translate(c.x, c.y);
      if (base?.draw) base.draw(ctx, { id: c.id, genome: { sense: c.sense } } as unknown as Creature, r, t);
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
      if (c.hunter && !dim) {
        ctx.strokeStyle = "rgba(34,17,31,0.75)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, -0.6, 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (selected) {
      ctx.strokeStyle = "#f6ead8";
      ctx.lineWidth = 1.5 / Math.max(0.5, z);
      ctx.beginPath();
      ctx.arc(selected.x, selected.y, 5 * selected.size + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(235,180,141,0.35)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.arc(selected.x, selected.y, selected.sense, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // The world's edge: a thin gold double line with sparkles at the corners.
    ctx.save();
    ctx.strokeStyle = "rgba(235,180,141,0.55)";
    ctx.lineWidth = 1;
    roundRect(ctx, ox + 0.5, oy + 0.5, W - 1, H - 1, 22);
    ctx.stroke();
    ctx.strokeStyle = "rgba(235,180,141,0.2)";
    roundRect(ctx, ox - 6, oy - 6, W + 12, H + 12, 28);
    ctx.stroke();
    ctx.fillStyle = "#ebb48d";
    for (const [x, y] of [[ox - 6, oy - 6], [ox + W + 6, oy - 6], [ox - 6, oy + H + 6], [ox + W + 6, oy + H + 6], [ox + W / 2, oy + H + 6], [ox + W / 2, oy - 6]]) sparkle(ctx, x, y, 9 * devicePixelRatio);
    ctx.restore();
  }

  /** A small overview of the whole world, with the camera's view marked. */
  drawMap(ctx: CanvasRenderingContext2D, cam: Camera, cw: number, ch: number) {
    const hello = this.conn.hello;
    const { width: mw, height: mh } = ctx.canvas;
    ctx.clearRect(0, 0, mw, mh);
    if (!hello) return;
    this.buildGround();
    ctx.filter = "blur(1px)";
    ctx.drawImage(this.ground, 0, 0, mw, mh);
    ctx.filter = "none";
    const s = mw / hello.width;
    ctx.fillStyle = "rgba(246,234,216,0.7)";
    for (const sp of this.conn.species) if (sp.count > 0) ctx.fillRect(sp.x * s - 1, sp.y * s - 1, 2, 2);
    const v = Renderer.view(cam, cw, ch);
    ctx.strokeStyle = "#ebb48d";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(v.x * s, v.y * s, v.w * s, v.h * s);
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
