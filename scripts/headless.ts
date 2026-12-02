// Run an island without a screen and print how its life is doing.
// npx tsx scripts/headless.ts [ticks] [seed]
import { createWorld } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";

const ticks = Number(process.argv[2] ?? 20000);
const seed = Number(process.argv[3] ?? 1);
let born = 0, extinct = 0;
const w = createWorld(mods, { seed, events: { speciesBorn: () => born++, speciesExtinct: () => extinct++ } });
for (const s of starters) w.spawn({ ...s, origin: "native" }, 20);
const t0 = Date.now();
for (let t = 1; t <= ticks; t++) {
  w.step();
  if (t % 2000 === 0) {
    const byBase: Record<string, number> = {};
    for (const c of w.creatures) byBase[c.base] = (byBase[c.base] ?? 0) + 1;
    const alive = [...w.species.values()].filter((s) => s.count > 0).sort((a, b) => b.count - a.count);
    console.log(`t=${t} pop=${w.creatures.length} ${JSON.stringify(byBase)} species=${alive.length} top=${alive.slice(0, 5).map((s) => `${s.name}:${s.count}`).join(",")}`);
  }
}
console.log(`new species ${born}, extinctions ${extinct}, ${((Date.now() - t0) / ticks).toFixed(2)} ms/tick`);
