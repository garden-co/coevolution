// The big world's speed and health: npx tsx scripts/bigworld.ts [ticks] [seed]
import { createWorld } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";
const ticks = Number(process.argv[2] ?? 4000);
const w = createWorld(mods, { width: 2880, height: 1920, cap: 3600, seed: Number(process.argv[3] ?? 1) });
for (const s of starters) w.spawn({ ...s, origin: "native" }, 110);
let t0 = performance.now();
for (let t = 1; t <= ticks; t++) {
  w.step();
  if (t % 1000 === 0) {
    const byBase: Record<string, number> = {};
    for (const c of w.creatures) byBase[c.base] = (byBase[c.base] ?? 0) + 1;
    const alive = [...w.species.values()].filter((s) => s.count > 0).sort((a, b) => b.count - a.count);
    console.log(`t=${t} ${((performance.now() - t0) / 1000).toFixed(2)}ms/tick pop=${w.creatures.length} ${JSON.stringify(byBase)} species=${alive.length} top=${alive.slice(0, 4).map((s) => `${s.name}:${s.count}`).join(",")}`);
    t0 = performance.now();
  }
}
