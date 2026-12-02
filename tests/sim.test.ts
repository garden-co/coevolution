import { test } from "node:test";
import assert from "node:assert/strict";
import { createWorld } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";

test("every module has an id, a name, an author and a description", () => {
  const ids = new Set<string>();
  for (const m of mods) {
    assert.ok(m.id && m.name && m.author && m.description, `module ${m.id} is missing something`);
    assert.ok(!ids.has(m.id), `two modules share the id ${m.id}`);
    ids.add(m.id);
  }
});

test("every starter species uses a known base form and known genes", () => {
  const w = createWorld(mods, { seed: 1 });
  for (const s of starters) {
    assert.ok(w.bases.has(s.base), `${s.name}: unknown base ${s.base}`);
    for (const g of Object.keys(s.genome)) assert.ok(w.genes.has(g), `${s.name}: unknown gene ${g}`);
  }
});

test("an island keeps both carbon and silicon life alive, and evolves new species", () => {
  let born = 0;
  for (const seed of [2, 3]) {
    const w = createWorld(mods, { seed, events: { speciesBorn: () => born++ } });
    for (const s of starters) w.spawn({ ...s, origin: "native" }, 18);
    for (let t = 0; t < 8000; t++) w.step();
    const carbon = w.creatures.filter((c) => c.base === "carbon").length;
    const silicon = w.creatures.filter((c) => c.base === "silicon").length;
    assert.ok(carbon > 20, `seed ${seed}: carbon nearly gone (${carbon})`);
    assert.ok(silicon > 20, `seed ${seed}: silicon nearly gone (${silicon})`);
    for (const c of w.creatures) {
      assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.energy), "creature has a broken number");
    }
  }
  assert.ok(born > 0, "no new species evolved");
});
