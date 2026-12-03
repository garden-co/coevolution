// The shapes every module works with. A module ("mod") is one file in sim/mods/
// that adds genes, base forms of life, fields (things spread over the ground,
// like plants), or behaviour. See CONTRIBUTING.md.

export type Genome = Record<string, number>;

export interface GeneDef {
  id: string;
  label: string;
  min: number;
  max: number;
  default: number;
  /** One line, shown in the species designer and the inspector. */
  help: string;
}

export interface BaseForm {
  id: string;
  name: string;
  description: string;
  /** How strongly offspring differ from their parent (1 = normal). */
  mutationRate: number;
  /** Ticks a creature of this form lives at most. */
  lifespan: number;
  /** Energy burned per tick just by existing, before size and speed. */
  upkeep: number;
  /** Genes this base form starts with when someone designs a new species. */
  defaults?: Partial<Genome>;
  /** Draw one creature, centred at 0,0, radius r. Optional: there is a default. */
  draw?(ctx: CanvasRenderingContext2D, c: Creature, r: number, t: number): void;
}

export interface FieldDef {
  id: string;
  label: string;
  /** Starting amount in a cell (0..1 is a good range). */
  initial(x: number, y: number, world: World): number;
  /** Optional colour to tint the ground with, as [r, g, b]; strength follows the amount. */
  tint?: [number, number, number];
}

export interface Creature {
  id: number;
  base: string;
  genome: Genome;
  species: string;
  generation: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Steering this tick: modules add to it, the core moves the creature. */
  ax: number;
  ay: number;
  energy: number;
  age: number;
  alive: boolean;
  /** Free space for modules to keep per-creature state. */
  memo: Record<string, number>;
}

export interface Species {
  name: string;
  base: string;
  founder: Genome;
  origin: "designed" | "evolved" | "native";
  author: string;
  parent?: string;
  count: number;
  peak: number;
  bornAt: number;
  extinctAt?: number;
  /** Population over time, one sample every few seconds. */
  history: number[];
}

export interface Mod {
  id: string;
  name: string;
  /** Who added it. */
  author: string;
  /** One or two plain sentences: the rule, as a player would say it. */
  description: string;
  genes?: GeneDef[];
  bases?: BaseForm[];
  fields?: FieldDef[];
  /** Once, when a world is made. */
  setup?(world: World): void;
  /** Once per tick, before creatures act (grow plants, spread heat…). */
  worldTick?(world: World): void;
  /** Once per tick for each living creature. */
  creatureTick?(c: Creature, world: World): void;
  /** When a creature dies. */
  onDeath?(c: Creature, world: World, cause: string): void;
  /** When a creature is born (after its genome mutated). */
  onBirth?(child: Creature, parent: Creature, world: World): void;
  /** Draw on top of the world (in world coordinates). */
  draw?(ctx: CanvasRenderingContext2D, world: World): void;
}

export interface WorldEvents {
  news(text: string): void;
  speciesBorn(s: Species): void;
  speciesExtinct(s: Species): void;
}

// Declared here so modules can type against it; implemented in world.ts.
export interface World {
  width: number;
  height: number;
  cell: number;
  cols: number;
  rows: number;
  tick: number;
  creatures: Creature[];
  species: Map<string, Species>;
  genes: Map<string, GeneDef>;
  bases: Map<string, BaseForm>;
  fields: Map<string, Float32Array>;
  fieldDefs: Map<string, FieldDef>;
  mods: Mod[];
  /** Smooth noise from 0 to 1 at a point, fixed for this island: for natural-looking ground. */
  noise(x: number, y: number, scale?: number): number;
  /** Light from 0 to 1 at a point, now (day and night, sunny and shady ground). */
  light(x: number, y: number): number;
  field(id: string): Float32Array;
  cellIndex(x: number, y: number): number;
  /** Living creatures within r of a point. */
  near(x: number, y: number, r: number): Creature[];
  /** Shortest offset from a to b on the wrapping world. */
  delta(ax: number, ay: number, bx: number, by: number): [number, number];
  /** Steer creature c toward the richest cell of a field it can sense. */
  seek(c: Creature, fieldId: string, strength: number): void;
  gene(c: Creature, id: string): number;
  radius(c: Creature): number;
  kill(c: Creature, cause: string): void;
  rand(): number;
  events: WorldEvents;
}
