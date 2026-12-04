import { test } from "node:test";
import assert from "node:assert/strict";
import { createWorld } from "../sim/world";
import { mods } from "../sim/mods";
import { starters } from "../sim/starters";
import type { Mod } from "../sim/types";

test("a rule that keeps failing is switched off, and the world carries on", () => {
  const broken: Mod = {
    id: "broken",
    name: "Broken",
    author: "test",
    description: "Always throws.",
    creatureTick() {
      throw new Error("oops");
    },
  };
  const news: string[] = [];
  const w = createWorld([...mods, broken], { seed: 3, events: { news: (t) => news.push(t) } });
  for (const s of starters) w.spawn({ ...s, origin: "native" }, 10);
  for (let t = 0; t < 200; t++) w.step();
  assert.ok(w.disabled.has("broken"));
  assert.ok(news.some((n) => n.includes("Broken")));
  assert.ok(w.creatures.length > 0);
});

test("a creature with a broken number is removed instead of spreading it", () => {
  const nan: Mod = { id: "nan", name: "NaN", author: "test", description: "Breaks one creature.", creatureTick(c) { if (c.id === 1) c.energy = NaN; } };
  const w = createWorld([...mods, nan], { seed: 4 });
  for (const s of starters) w.spawn({ ...s, origin: "native" }, 5);
  for (let t = 0; t < 10; t++) w.step();
  assert.ok(!w.creatures.some((c) => c.id === 1));
  assert.ok(w.creatures.every((c) => Number.isFinite(c.x + c.y + c.energy)));
});
