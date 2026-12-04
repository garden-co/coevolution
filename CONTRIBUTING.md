# Adding to Coevolution

Every rule of the world is a **module**: one file in `sim/mods/` that says what it does, who added it, and adds genes, base forms of life, fields on the ground, or behaviour. The Rules tab in the game is made from these files, so your module shows up there with your name.

## Add a module in three steps

1. Write `sim/mods/your-idea.ts`:

```ts
import type { Mod } from "../types";

// Storms: now and then a storm hits part of the island and small creatures get blown away.
export const storms: Mod = {
  id: "storms",
  name: "Storms",
  author: "Your name",
  description: "Now and then a storm sweeps across the world, and small creatures caught in it are blown away.",
  worldTick(world) {
    // Runs once per tick (about 120 times a second).
  },
  creatureTick(c, world) {
    // Runs for every living creature, every tick.
    // Steer with c.ax / c.ay, change c.energy, or world.kill(c, "blown away").
  },
};
```

2. Add it to the list in `sim/mods/index.ts`.
3. Run `npm test` and `npm run dev`, and watch what happens.

## What a module can add

All of these are optional (see `sim/types.ts` for the full shapes):

| Field | What it is |
| --- | --- |
| `genes` | New genes every creature carries, with a range and a default. They mutate, show in the designer and the inspector. |
| `bases` | New base forms of life, like carbon and silicon: lifespan, upkeep, mutation rate, and how to draw one. |
| `fields` | Things spread over the ground in a grid, like plants, minerals or heat. Give it a `tint` to see it. |
| `setup(world)` | Once, when the world starts. |
| `worldTick(world)` | Every tick, before creatures act: grow, spread, decay. |
| `creatureTick(c, world)` | Every tick, for each living creature: eat, sense, steer, fight. |
| `onBirth(child, parent, world)` / `onDeath(c, world, cause)` | When a creature is born or dies. |
| `draw(ctx, world)` | Draw on top of the world (in the browser), in world coordinates. |

Useful helpers on `world`: `gene(c, id)`, `near(x, y, r)`, `seek(c, fieldId, strength)`, `field(id)`, `cellIndex(x, y)`, `light(x, y)`, `delta(...)`, `kill(c, cause)`, `rand()`.

## Rules of thumb

- **One idea per module.** Small modules are easy to understand, change and remove.
- **Read other modules through their data**, not their code: use `world.fields.get("heat")` and check it exists, so your module still works if another is removed.
- **Keep it playable.** Run `npx tsx scripts/bigworld.ts 4000` before and after: life should not die out, and should not fill the world in a few seconds.
- **Credit people.** Put the person whose idea it was in `author`, and add a line to `CHANGELOG.json`.
- **Changing the shared data** (`schema.ts`) affects every island and every other app built on it: run `npx jazz-tools generate`, and add a migration if it asks.

## Shipping a change

Deploy with `npm run deploy`. It runs `npm run verify` first, and deploys only if that passes:

- the type check and the tests,
- `scripts/verify.ts`: the world, with every rule, runs for 6,000 ticks without a screen. Both forms of life must survive, the crowd must stay within the world's limit, no rule may fail, and a tick must stay fast enough for the server.

The running world also protects itself:

- A rule that throws errors again and again is switched off, with a line in the news, and the world carries on without it.
- A creature whose numbers break (NaN, infinity) is removed, so the breakage doesn't spread.
- In the browser, a base form whose drawing fails is drawn as a plain dot.
- The world keeps its last five saves (one a minute) and one per hour of the day in `DATA_DIR`. If the newest save is damaged, the next one loads. Fly also snapshots the disk daily.

To roll back a bad deploy: `fly releases -a coevolution`, then `fly deploy -a coevolution --image <an earlier image>`. Saves don't depend on the code version, so the world carries on.

## Building a suggestion

People ask for changes on Improv (improv.ai), in the Coevolution project. An agent there builds them and pushes to `main`, which deploys. When you build one, credit the person who asked in the module's `author` and in `CHANGELOG.json`, and if it filled a gap from `sim/not-yet.ts`, take that gap off the list.
