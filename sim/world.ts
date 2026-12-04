import type { BaseForm, Creature, FieldDef, GeneDef, Genome, Mod, Species, World, WorldEvents } from "./types";
import { speciesName } from "./names";

export interface WorldOptions {
  width?: number;
  height?: number;
  cell?: number;
  seed?: number;
  events?: Partial<WorldEvents>;
  /** Most creatures an island holds; births stop beyond it. */
  cap?: number;
}

/** Tiny seeded random number generator (mulberry32). */
export function makeRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Sim extends World {
  cap: number;
  step(): void;
  /** Add n creatures of a species near a point (or scattered when no point). */
  spawn(species: SpeciesSeed, n: number, at?: { x: number; y: number }): Creature[];
  /** Take a creature out of the world, e.g. when it migrates. */
  remove(c: Creature): void;
  /** Distance between two genomes, 0 (same) to about 1 (very different). */
  distance(a: Genome, b: Genome): number;
  completeGenome(base: string, g: Partial<Genome>): Genome;
  /** Modules switched off because they kept failing. */
  disabled: Set<string>;
  /** Everything needed to carry on later, as plain JSON. */
  save(): SavedWorld;
  /** Carry on from a save (made by a world of the same size). */
  load(saved: SavedWorld): void;
}

export interface SavedWorld {
  version: 1;
  width: number;
  height: number;
  tick: number;
  nextId: number;
  creatures: Creature[];
  species: Species[];
  fields: Record<string, number[]>;
}

export interface SpeciesSeed {
  name: string;
  base: string;
  genome: Partial<Genome>;
  origin?: Species["origin"];
  author?: string;
  parent?: string;
  generation?: number;
}

/** Offspring that differ this much from their species' founder start a new species. */
export const SPECIATION_DISTANCE = 0.4;
const HISTORY_EVERY = 60;
const HISTORY_LENGTH = 120;

export function createWorld(mods: Mod[], opts: WorldOptions = {}): Sim {
  const width = opts.width ?? 960;
  const height = opts.height ?? 640;
  const cell = opts.cell ?? 20;
  const cols = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const rand = makeRand(opts.seed ?? Math.floor(Math.random() * 2 ** 31));
  const noop = () => {};
  const events: WorldEvents = {
    news: opts.events?.news ?? noop,
    speciesBorn: opts.events?.speciesBorn ?? noop,
    speciesExtinct: opts.events?.speciesExtinct ?? noop,
  };

  // Every module runs inside a guard: a rule that throws again and again is switched
  // off, and the world carries on without it.
  const failures = new Map<string, number>();
  const disabled = new Set<string>();
  const FAILURES_BEFORE_OFF = 20;
  const run = (m: Mod, f: () => void) => {
    if (disabled.has(m.id)) return;
    try {
      f();
    } catch (e) {
      const n = (failures.get(m.id) ?? 0) + 1;
      failures.set(m.id, n);
      if (n === 1) console.error(`module "${m.id}" failed:`, e);
      if (n >= FAILURES_BEFORE_OFF) {
        disabled.add(m.id);
        events.news(`The rule "${m.name}" kept failing, so it was switched off for now.`);
      }
    }
  };

  const genes = new Map<string, GeneDef>();
  const bases = new Map<string, BaseForm>();
  const fieldDefs = new Map<string, FieldDef>();
  for (const m of mods) {
    for (const g of m.genes ?? []) genes.set(g.id, g);
    for (const b of m.bases ?? []) bases.set(b.id, b);
    for (const f of m.fields ?? []) fieldDefs.set(f.id, f);
  }

  // Waves for world.noise(): whole numbers of cycles across the world, so it wraps.
  const waves: [number, number, number, number][] = Array.from({ length: 6 }, (_, k) => [
    Math.floor(rand() * 3) - 1 + (k % 2),
    Math.floor(rand() * 3) - 1 + ((k + 1) % 2),
    rand() * Math.PI * 2,
    0.5 / (1 + k * 0.4),
  ]);

  let nextId = 1;
  // Spatial hash of living creatures, rebuilt every tick.
  const bucket = 40;
  const bcols = Math.ceil(width / bucket);
  const brows = Math.ceil(height / bucket);
  let buckets: Creature[][] = [];

  const wrap = (v: number, max: number) => ((v % max) + max) % max;

  const world: Sim = {
    width,
    height,
    cell,
    cols,
    rows,
    tick: 0,
    cap: opts.cap ?? 600,
    disabled,
    creatures: [],
    species: new Map(),
    genes,
    bases,
    fields: new Map(),
    fieldDefs,
    mods,
    events,
    rand,

    noise(x, y, scale = 120) {
      // A few layered waves with random phases: cheap, smooth, wraps with the world.
      let v = 0;
      for (const [fx, fy, ph, amp] of waves) {
        v += amp * Math.sin(((x * fx) / width + (y * fy) / height) * Math.PI * 2 * (240 / scale) + ph);
      }
      return Math.max(0, Math.min(1, 0.5 + v * 0.5));
    },

    light(x, y) {
      // A slow day: one day lasts 2400 ticks (about 40 s). The east is sunnier.
      const day = 0.5 + 0.5 * Math.sin((world.tick / 2400) * Math.PI * 2);
      const ground = 0.55 + 0.45 * Math.sin((x / width) * Math.PI * 2 + 0.3 * Math.sin(y / 90));
      return Math.max(0, Math.min(1, (0.25 + 0.75 * day) * ground));
    },

    field(id) {
      const f = world.fields.get(id);
      if (!f) throw new Error(`No field "${id}": is the module that adds it enabled?`);
      return f;
    },

    cellIndex(x, y) {
      const cx = Math.floor(wrap(x, width) / cell);
      const cy = Math.floor(wrap(y, height) / cell);
      return cy * cols + cx;
    },

    delta(ax, ay, bx, by) {
      let dx = bx - ax;
      let dy = by - ay;
      if (dx > width / 2) dx -= width;
      if (dx < -width / 2) dx += width;
      if (dy > height / 2) dy -= height;
      if (dy < -height / 2) dy += height;
      return [dx, dy];
    },

    near(x, y, r) {
      const out: Creature[] = [];
      const span = Math.ceil(r / bucket);
      const bx = Math.floor(wrap(x, width) / bucket);
      const by = Math.floor(wrap(y, height) / bucket);
      for (let j = -span; j <= span; j++)
        for (let i = -span; i <= span; i++) {
          const b = buckets[wrap(by + j, brows) * bcols + wrap(bx + i, bcols)];
          if (!b) continue;
          for (const c of b) {
            if (!c.alive) continue;
            const [dx, dy] = world.delta(x, y, c.x, c.y);
            if (dx * dx + dy * dy <= r * r) out.push(c);
          }
        }
      return out;
    },

    seek(c, fieldId, strength) {
      const f = world.field(fieldId);
      const sense = world.gene(c, "sense");
      let best = f[world.cellIndex(c.x, c.y)];
      let bx = 0;
      let by = 0;
      // Look in 8 directions at the edge of what the creature can sense.
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + (c.id % 7);
        const dx = Math.cos(a) * sense;
        const dy = Math.sin(a) * sense;
        const v = f[world.cellIndex(c.x + dx, c.y + dy)];
        if (v > best) {
          best = v;
          bx = dx;
          by = dy;
        }
      }
      const len = Math.hypot(bx, by);
      if (len > 0) {
        c.ax += (bx / len) * strength;
        c.ay += (by / len) * strength;
      }
    },

    gene(c, id) {
      const v = c.genome[id];
      return v ?? genes.get(id)?.default ?? 0;
    },

    radius(c) {
      return 5 * world.gene(c, "size");
    },

    kill(c, cause) {
      if (!c.alive) return;
      c.alive = false;
      for (const m of mods) if (m.onDeath) run(m, () => m.onDeath!(c, world, cause));
    },

    remove(c) {
      c.alive = false;
    },

    distance(a, b) {
      let sum = 0;
      let n = 0;
      for (const g of genes.values()) {
        const span = g.max - g.min || 1;
        let d = Math.abs((a[g.id] ?? g.default) - (b[g.id] ?? g.default)) / span;
        if (g.id === "hue") d = Math.min(d, 1 - d); // hue wraps around
        sum += d * d;
        n++;
      }
      return Math.sqrt(sum / Math.max(1, n)) * 2;
    },

    completeGenome(base, g) {
      const out: Genome = {};
      const defaults = bases.get(base)?.defaults ?? {};
      for (const def of genes.values()) {
        const v = g[def.id] ?? defaults[def.id] ?? def.default;
        out[def.id] = Math.max(def.min, Math.min(def.max, v));
      }
      return out;
    },

    spawn(seed, n, at) {
      let sp = world.species.get(seed.name);
      const genome = world.completeGenome(seed.base, seed.genome);
      if (!sp) {
        sp = {
          name: seed.name,
          base: seed.base,
          founder: genome,
          origin: seed.origin ?? "native",
          author: seed.author ?? "",
          parent: seed.parent,
          count: 0,
          peak: 0,
          bornAt: world.tick,
          history: [],
        };
        world.species.set(sp.name, sp);
      } else if (sp.extinctAt !== undefined) {
        sp.extinctAt = undefined;
      }
      const made: Creature[] = [];
      for (let i = 0; i < n; i++) {
        const x = at ? at.x + (rand() - 0.5) * 60 : rand() * width;
        const y = at ? at.y + (rand() - 0.5) * 60 : rand() * height;
        const c: Creature = {
          id: nextId++,
          base: seed.base,
          genome: { ...genome },
          species: sp.name,
          generation: seed.generation ?? 0,
          x: wrap(x, width),
          y: wrap(y, height),
          vx: 0,
          vy: 0,
          ax: 0,
          ay: 0,
          energy: (seed.origin === "designed" ? 55 : 40) * world.gene({ genome } as Creature, "size"),
          age: Math.floor(rand() * 200),
          alive: true,
          memo: {},
        };
        world.creatures.push(c);
        made.push(c);
      }
      return made;
    },

    save() {
      const fields: Record<string, number[]> = {};
      for (const [id, f] of world.fields) fields[id] = Array.from(f, (v) => Math.round(v * 1000) / 1000);
      return {
        version: 1,
        width,
        height,
        tick: world.tick,
        nextId,
        creatures: world.creatures.filter((c) => c.alive),
        species: [...world.species.values()],
        fields,
      };
    },

    load(saved) {
      // A save from a world of another size is stretched to fit: creatures keep their
      // place relative to the edges, the ground is resampled, and a crowd too big for
      // a smaller world is thinned at random.
      const sx = width / saved.width;
      const sy = height / saved.height;
      world.tick = saved.tick;
      nextId = saved.nextId;
      world.creatures = saved.creatures
        .filter((c) => bases.has(c.base))
        .map((c) => ({ ...c, x: wrap(c.x * sx, width), y: wrap(c.y * sy, height) }));
      if (world.creatures.length > world.cap) {
        const keep = world.cap / world.creatures.length;
        world.creatures = world.creatures.filter(() => rand() < keep);
      }
      world.species = new Map(saved.species.map((s) => [s.name, s]));
      const scols = Math.ceil(saved.width / cell);
      const srows = Math.ceil(saved.height / cell);
      for (const [id, values] of Object.entries(saved.fields)) {
        const f = world.fields.get(id);
        if (!f) continue;
        if (values.length === f.length) {
          f.set(values);
          continue;
        }
        for (let j = 0; j < rows; j++)
          for (let i = 0; i < cols; i++) {
            const si = Math.min(scols - 1, Math.floor((i / cols) * scols));
            const sj = Math.min(srows - 1, Math.floor((j / rows) * srows));
            f[j * cols + i] = values[sj * scols + si] ?? 0;
          }
      }
    },

    step() {
      world.tick++;
      buckets = new Array(bcols * brows);
      for (const c of world.creatures) {
        const i = Math.floor(c.y / bucket) * bcols + Math.floor(c.x / bucket);
        (buckets[i] ??= []).push(c);
      }

      for (const m of mods) if (m.worldTick) run(m, () => m.worldTick!(world));

      const born: Creature[] = [];
      const living = world.creatures.length;
      for (const c of world.creatures) {
        if (!c.alive) continue;
        c.ax = 0;
        c.ay = 0;
        for (const m of mods) {
          if (m.creatureTick) run(m, () => m.creatureTick!(c, world));
          if (!c.alive) break;
        }
        if (!c.alive) continue;

        const base = bases.get(c.base);
        const size = world.gene(c, "size");
        const speed = world.gene(c, "speed");

        // Wander a little, then move along the steering the modules asked for.
        c.ax += (rand() - 0.5) * 0.3;
        c.ay += (rand() - 0.5) * 0.3;
        c.vx = (c.vx + c.ax * 0.15) * 0.9;
        c.vy = (c.vy + c.ay * 0.15) * 0.9;
        const v = Math.hypot(c.vx, c.vy);
        const top = speed * 1.2;
        if (v > top) {
          c.vx = (c.vx / v) * top;
          c.vy = (c.vy / v) * top;
        }
        c.x = wrap(c.x + c.vx, width);
        c.y = wrap(c.y + c.vy, height);
        // A rule that produced a broken number (NaN, infinity) must not spread it.
        if (!Number.isFinite(c.x + c.y + c.vx + c.vy + c.energy)) {
          c.alive = false;
          continue;
        }

        // Living costs energy: more for big bodies, more again for moving fast.
        const moved = Math.min(v, top);
        c.energy -= (base?.upkeep ?? 0.05) * Math.pow(size, 1.3) + 0.02 * moved * moved * size;
        c.age++;
        if (c.energy <= 0) {
          world.kill(c, "starved");
          continue;
        }
        if (c.age > (base?.lifespan ?? 2000) * (0.8 + 0.4 * ((c.id * 9301) % 1000) / 1000)) {
          world.kill(c, "old age");
          continue;
        }

        // Reproduce by splitting energy with a slightly different child.
        const full = 60 * size;
        if (c.energy > full) c.energy = full;
        const ready = world.gene(c, "fertility") * full;
        // Crowding: births get rarer as the island fills, instead of stopping dead at the cap.
        const room = (world.cap - living - born.length) / (world.cap * 0.3);
        if (c.energy >= ready && c.age > 120 && rand() < room) {
          const child = makeChild(c, base);
          c.energy = c.energy * 0.45;
          born.push(child);
        }
      }

      if (born.length) world.creatures.push(...born);
      world.creatures = world.creatures.filter((c) => c.alive);
      census();
    },
  };

  function makeChild(parent: Creature, base: BaseForm | undefined): Creature {
    const rate = base?.mutationRate ?? 1;
    const genome: Genome = { ...parent.genome };
    for (const g of genes.values()) {
      if (rand() < 0.5) continue;
      const span = g.max - g.min;
      // Roughly normal noise: sum of three uniforms.
      const noise = (rand() + rand() + rand() - 1.5) * 0.09 * span * rate;
      let v = (genome[g.id] ?? g.default) + noise;
      if (g.id === "hue") v = ((v % 360) + 360) % 360;
      genome[g.id] = Math.max(g.min, Math.min(g.max, v));
    }
    const child: Creature = {
      id: nextId++,
      base: parent.base,
      genome,
      species: parent.species,
      generation: parent.generation + 1,
      x: wrap(parent.x + (rand() - 0.5) * 10, width),
      y: wrap(parent.y + (rand() - 0.5) * 10, height),
      vx: -parent.vx,
      vy: -parent.vy,
      ax: 0,
      ay: 0,
      energy: parent.energy * 0.45,
      age: 0,
      alive: true,
      memo: {},
    };
    const sp = world.species.get(parent.species);
    if (sp && world.distance(genome, sp.founder) > SPECIATION_DISTANCE) {
      const name = speciesName(parent.base, rand, (n) => world.species.has(n));
      const born: Species = {
        name,
        base: parent.base,
        founder: { ...genome },
        origin: "evolved",
        author: "",
        parent: sp.name,
        count: 0,
        peak: 0,
        bornAt: world.tick,
        history: [],
      };
      world.species.set(name, born);
      child.species = name;
      events.speciesBorn(born);
    }
    for (const m of mods) if (m.onBirth) run(m, () => m.onBirth!(child, parent, world));
    return child;
  }

  function census() {
    for (const s of world.species.values()) s.count = 0;
    for (const c of world.creatures) {
      const s = world.species.get(c.species);
      if (s) s.count++;
    }
    const sample = world.tick % HISTORY_EVERY === 0;
    for (const s of world.species.values()) {
      if (s.count > s.peak) s.peak = s.count;
      if (sample) {
        s.history.push(s.count);
        if (s.history.length > HISTORY_LENGTH) s.history.shift();
      }
      if (s.count === 0 && s.extinctAt === undefined && s.peak > 0) {
        s.extinctAt = world.tick;
        events.speciesExtinct(s);
      }
    }
    // Forget species that died out long ago and never amounted to much.
    if (sample) {
      for (const [name, s] of world.species) {
        if (s.extinctAt !== undefined && world.tick - s.extinctAt > 3600 && s.peak < 10) world.species.delete(name);
      }
    }
  }

  for (const f of fieldDefs.values()) {
    const arr = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) arr[j * cols + i] = f.initial((i + 0.5) * cell, (j + 0.5) * cell, world);
    world.fields.set(f.id, arr);
  }
  for (const m of mods) if (m.setup) run(m, () => m.setup!(world));
  return world;
}
