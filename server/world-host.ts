// The world host: runs the one shared world forever, saves it to disk, streams it
// to browsers over a WebSocket, and connects it to the shared data in Jazz.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import type { WebSocket } from "ws";
import { createWorld, type SavedWorld, type Sim, type SpeciesSeed } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";
import type { Genome, Species } from "../sim/types";
import { encodeGround, encodeRecords, frameFromRecords, type ClientMessage, type Seen, type ServerMessage, type SpeciesInfo } from "../sim/protocol";
import { jazz } from "../jazz.server";
import { app } from "../jazz.generated";

// The size of the world. Change these two numbers to make it bigger or smaller: the
// running world is stretched to the new size on the next start, nothing is lost.
export const WORLD_WIDTH = 1440;
export const WORLD_HEIGHT = 960;
/** Most creatures the world holds: one per 1,500 square units or so. */
const CAP = Math.round((WORLD_WIDTH * WORLD_HEIGHT) / 1536);
const TICKS_PER_SECOND = 25;
const FRAMES_PER_SECOND = 8;
const SPECIES_EVERY_MS = 2000;
const GROUND_EVERY_MS = 3000;
const SAVE_EVERY_MS = 60_000;
/** An evolved species this big joins the shared gene pool and the news. */
const NOTABLE = 25;
/** A released species arrives as a small group. */
const FOUNDERS = 16;

interface Viewer {
  ws: WebSocket;
  view: { x: number; y: number; w: number; h: number };
}

export function startWorld() {
  const dataDir = process.env.DATA_DIR ?? "./data";
  mkdirSync(dataDir, { recursive: true });
  const savePath = `${dataDir}/world.json`;

  const news = (text: string, kind: string) => {
    try {
      jazz.db.insert(app.news, { text, kind });
    } catch (e) {
      console.error("world: could not write news", e);
    }
    console.log(`world: ${text}`);
  };

  const world: Sim = createWorld(mods, {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    cap: CAP,
    events: {
      speciesExtinct: (s) => {
        if (s.peak >= NOTABLE || s.origin === "designed") news(`${s.name} died out${s.origin === "designed" && s.author ? `. It was released by ${s.author}` : ""}.`, "extinct");
      },
    },
  });

  // Carry on where we left off, or start fresh.
  let loaded = false;
  if (existsSync(savePath)) {
    try {
      world.load(JSON.parse(readFileSync(savePath, "utf8")) as SavedWorld);
      loaded = true;
      console.log(`world: carried on from tick ${world.tick} with ${world.creatures.length} creatures`);
    } catch (e) {
      console.error("world: could not load the save, starting fresh", e);
    }
  }
  if (!loaded) {
    for (const s of starters) world.spawn({ ...s, origin: "native" }, Math.round(CAP / 30));
    console.log("world: a new world began");
  }

  const save = () => {
    const tmp = `${savePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(world.save()));
    renameSync(tmp, savePath);
  };

  // Species get small stable numbers for the binary frames.
  const index = new Map<string, number>();
  const idx = (name: string) => {
    let i = index.get(name);
    if (i === undefined) index.set(name, (i = index.size));
    return i;
  };

  // Released species arrive where their designer was looking.
  const known = new Set<string>();
  let firstPool = true;
  jazz.db.subscribe(app.species, (rows) => {
    for (const row of rows) {
      if (known.has(row.id)) continue;
      known.add(row.id);
      if (firstPool || row.origin !== "designed") continue;
      const seed: SpeciesSeed = {
        name: world.species.has(row.name) ? `${row.name} ${row.id.slice(0, 3)}` : row.name,
        base: row.base,
        genome: row.genome as Genome,
        origin: "designed",
        author: row.author,
      };
      if (!world.bases.has(seed.base)) continue;
      const at = { x: row.x ?? world.rand() * world.width, y: row.y ?? world.rand() * world.height };
      world.spawn(seed, FOUNDERS, at);
      news(`${row.author} released ${seed.name}, a new ${row.base} species.`, "released");
    }
    firstPool = false;
  });

  // Run.
  const announced = new Set<string>();
  setInterval(() => {
    world.step();
    if (world.tick % (TICKS_PER_SECOND * 5) === 0) {
      for (const s of world.species.values()) {
        if (s.origin === "evolved" && s.count >= NOTABLE && !announced.has(s.name)) {
          announced.add(s.name);
          try {
            jazz.db.insert(app.species, {
              name: s.name,
              base: s.base,
              genome: s.founder,
              author: "evolution",
              origin: "evolved",
              parentName: s.parent ?? null,
              description: null,
              x: null,
              y: null,
            });
          } catch (e) {
            console.error("world: could not record a species", e);
          }
          news(`${s.name} evolved from ${s.parent} and is thriving.`, "evolved");
        }
      }
    }
  }, 1000 / TICKS_PER_SECOND);

  // Safety net: a whole base form never stays gone. A raft drifts in.
  setInterval(() => {
    for (const base of world.bases.keys()) {
      if (world.creatures.some((c) => c.base === base)) continue;
      const options = starters.filter((s) => s.base === base);
      const s = options[Math.floor(Math.random() * options.length)];
      if (!s) continue;
      world.spawn({ ...s, origin: "native" }, 40);
      news(`All ${base} life had died out. A raft of ${s.name} drifted in.`, "raft");
    }
  }, 30_000);

  setInterval(save, SAVE_EVERY_MS);
  for (const sig of ["SIGINT", "SIGTERM"] as const)
    process.once(sig, () => {
      save();
      console.log("world: saved");
      process.exit(0);
    });

  // Viewers.
  const viewers = new Set<Viewer>();
  const bases = [...world.bases.keys()];
  const fieldIds = [...world.fields.keys()];
  const send = (ws: WebSocket, m: ServerMessage) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));

  const speciesMessage = (): ServerMessage => {
    const where = new Map<string, { x: number; y: number; n: number }>();
    const byBase: Record<string, number> = {};
    for (const c of world.creatures) {
      byBase[c.base] = (byBase[c.base] ?? 0) + 1;
      const w = where.get(c.species);
      // Remember one member of each species: good enough to find them.
      if (!w) where.set(c.species, { x: c.x, y: c.y, n: 1 });
    }
    const species: SpeciesInfo[] = [];
    for (const s of world.species.values()) {
      const recent = s.extinctAt !== undefined && world.tick - s.extinctAt < TICKS_PER_SECOND * 60;
      if (s.count === 0 && !(recent && s.peak >= 5)) continue;
      if (s.count < 3 && s.origin === "evolved" && s.peak < 5) continue; // too small to list yet
      const w = where.get(s.name);
      species.push(info(s, w?.x ?? 0, w?.y ?? 0));
    }
    species.sort((a, b) => b.count - a.count);
    return { type: "species", species, population: world.creatures.length, byBase, tick: world.tick };
  };
  const info = (s: Species, x: number, y: number): SpeciesInfo => ({
    idx: idx(s.name),
    name: s.name,
    base: s.base,
    count: s.count,
    peak: s.peak,
    hue: Math.round(s.founder.hue ?? 0),
    origin: s.origin,
    author: s.author,
    parent: s.parent,
    history: s.history.slice(-60),
    extinct: s.count === 0,
    x,
    y,
  });

  // Each frame, creatures are encoded once per map tile; every viewer then gets the
  // tiles its view touches. The cost of a frame barely grows with the number of viewers.
  const TILE = 240;
  const tcols = Math.ceil(world.width / TILE);
  const trows = Math.ceil(world.height / TILE);
  setInterval(() => {
    if (!viewers.size) return;
    const light = world.light(world.width * 0.25, 0);
    const buckets: Seen[][] = Array.from({ length: tcols * trows }, () => []);
    for (const c of world.creatures) {
      const t = Math.min(trows - 1, Math.floor(c.y / TILE)) * tcols + Math.min(tcols - 1, Math.floor(c.x / TILE));
      buckets[t].push({
        id: c.id,
        x: c.x,
        y: c.y,
        hue: world.gene(c, "hue"),
        size: world.gene(c, "size"),
        base: c.base,
        hunter: world.gene(c, "diet") > 0.5,
        sense: world.gene(c, "sense"),
        species: idx(c.species),
      });
    }
    const tiles = buckets.map((b) => encodeRecords(b, bases));
    const everything = frameFromRecords(world.tick, light, tiles);
    for (const v of viewers) {
      if (v.ws.readyState !== v.ws.OPEN || v.ws.bufferedAmount > 1_000_000) continue;
      const { x, y, w, h } = v.view;
      const margin = 60;
      const c0 = Math.max(0, Math.floor((x - margin) / TILE));
      const c1 = Math.min(tcols - 1, Math.floor((x + w + margin) / TILE));
      const r0 = Math.max(0, Math.floor((y - margin) / TILE));
      const r1 = Math.min(trows - 1, Math.floor((y + h + margin) / TILE));
      if (c0 === 0 && r0 === 0 && c1 === tcols - 1 && r1 === trows - 1) {
        v.ws.send(everything);
        continue;
      }
      const parts: Uint8Array[] = [];
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) parts.push(tiles[r * tcols + c]);
      v.ws.send(frameFromRecords(world.tick, light, parts));
    }
  }, 1000 / FRAMES_PER_SECOND);

  setInterval(() => {
    if (!viewers.size) return;
    const m = JSON.stringify(speciesMessage());
    for (const v of viewers) if (v.ws.readyState === v.ws.OPEN) v.ws.send(m);
  }, SPECIES_EVERY_MS);

  setInterval(() => {
    if (!viewers.size) return;
    const g = encodeGround(world.cols, world.rows, fieldIds.map((id) => [id, world.field(id)]));
    for (const v of viewers) if (v.ws.readyState === v.ws.OPEN) v.ws.send(g);
  }, GROUND_EVERY_MS);

  return {
    world,
    accept(ws: WebSocket) {
      const v: Viewer = { ws, view: { x: 0, y: 0, w: world.width, h: world.height } };
      viewers.add(v);
      send(ws, { type: "hello", width: world.width, height: world.height, cols: world.cols, rows: world.rows, bases, fields: fieldIds, tickRate: TICKS_PER_SECOND });
      send(ws, speciesMessage());
      ws.send(encodeGround(world.cols, world.rows, fieldIds.map((id) => [id, world.field(id)])));
      ws.on("message", (data) => {
        let m: ClientMessage;
        try {
          m = JSON.parse(String(data));
        } catch {
          return;
        }
        if (m.type === "view" && [m.x, m.y, m.w, m.h].every(Number.isFinite)) {
          v.view = { x: m.x, y: m.y, w: Math.min(m.w, world.width), h: Math.min(m.h, world.height) };
        } else if (m.type === "inspect") {
          const c = world.creatures.find((c) => c.id === m.id && c.alive);
          if (!c) return send(ws, { type: "gone", id: m.id });
          send(ws, {
            type: "creature",
            id: c.id,
            species: c.species,
            base: c.base,
            generation: c.generation,
            age: c.age,
            energy: Math.round(c.energy),
            genome: c.genome,
            parent: world.species.get(c.species)?.parent,
          });
        }
      });
      ws.on("close", () => viewers.delete(v));
      ws.on("error", () => viewers.delete(v));
    },
  };
}
