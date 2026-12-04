// The check every change passes before it deploys: the world, with every rule in
// sim/mods/, runs for a while without a screen, and must stay alive and fast.
// npx tsx scripts/verify.ts
import { createWorld } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";
import { WORLD_HEIGHT, WORLD_WIDTH, CAP, TICKS_PER_SECOND } from "../server/world-size";

const TICKS = 6000;
const problems: string[] = [];
for (const seed of [1, 2]) {
  const w = createWorld(mods, { width: WORLD_WIDTH, height: WORLD_HEIGHT, cap: CAP, seed });
  for (const s of starters) w.spawn({ ...s, origin: "native" }, Math.round(CAP / 30));
  // A released species, as people make them.
  w.spawn({ name: "Visitor", base: "carbon", genome: {}, origin: "designed", author: "verify" }, 16, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 });
  const t0 = performance.now();
  for (let t = 0; t < TICKS; t++) w.step();
  const ms = (performance.now() - t0) / TICKS;
  const count = (base: string) => w.creatures.filter((c) => c.base === base).length;
  const carbon = count("carbon");
  const silicon = count("silicon");
  console.log(`seed ${seed}: ${w.creatures.length} creatures (${carbon} carbon, ${silicon} silicon), ${[...w.species.values()].filter((s) => s.count > 0).length} species, ${ms.toFixed(2)} ms a tick`);
  if (w.disabled.size) problems.push(`rules switched off after failing: ${[...w.disabled].join(", ")}`);
  if (carbon < CAP * 0.03) problems.push(`seed ${seed}: carbon life nearly died out (${carbon})`);
  if (silicon < CAP * 0.03) problems.push(`seed ${seed}: silicon life nearly died out (${silicon})`);
  if (w.creatures.length > CAP) problems.push(`seed ${seed}: more creatures than the world holds`);
  // The server steps the world TICKS_PER_SECOND times a second and needs room left over for viewers.
  if (ms > 400 / TICKS_PER_SECOND) problems.push(`seed ${seed}: a tick takes ${ms.toFixed(1)} ms, too slow to run ${TICKS_PER_SECOND} times a second`);
}
if (problems.length) {
  console.error("\nNot safe to deploy:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("\nSafe to deploy.");
