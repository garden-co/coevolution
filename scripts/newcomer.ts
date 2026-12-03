// How long does a freshly released species last? Releases one into a settled island
// and follows it. npx tsx scripts/newcomer.ts [seeds]
import { createWorld } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";

const seeds = Number(process.argv[2] ?? 6);
const designs: Record<string, { base: string; genome: Record<string, number> }> = {
  "default carbon": { base: "carbon", genome: {} },
  "default silicon": { base: "silicon", genome: {} },
  "big slow carbon": { base: "carbon", genome: { size: 2, speed: 0.5 } },
  "fast tiny silicon": { base: "silicon", genome: { size: 0.6, speed: 2 } },
  "carbon hunter": { base: "carbon", genome: { size: 1.6, diet: 0.9 } },
};
for (const [label, d] of Object.entries(designs)) {
  const out: string[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const w = createWorld(mods, { seed });
    for (const s of starters) w.spawn({ ...s, origin: "native" }, 18);
    for (let t = 0; t < 4000; t++) w.step();
    w.spawn({ name: "New", base: d.base, genome: d.genome, origin: "designed", author: "test" }, 10, { x: w.width / 2, y: w.height / 2 });
    let lasted = 0, peak = 0;
    for (let t = 1; t <= 7200; t++) {
      w.step();
      const n = w.species.get("New")?.count ?? 0;
      // descendants that branched into new species count too
      let fam = 0;
      for (const c of w.creatures) if (c.species === "New" || w.species.get(c.species)?.parent === "New") fam++;
      peak = Math.max(peak, fam);
      if (fam > 0) lasted = t;
      else break;
      void n;
    }
    out.push(`${(lasted / 120).toFixed(0)}s/peak${peak}`);
  }
  console.log(label.padEnd(18), out.join("  "), `pop=${0}`);
}
