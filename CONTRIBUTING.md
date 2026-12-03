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

## Building a suggestion

Suggestions from the game's "Change the world" tab are listed at `/api/suggestions`. When you build one, record it in `suggestions.json` under the suggestion's id, so the game shows its progress next to it:

```json
{ "01a23de3-…": { "status": "live", "note": "Rain now falls in the west and washes minerals downhill." } }
```

`status` is `building`, `live` or `declined`. If it filled a gap from `sim/not-yet.ts`, take that gap off the list.
