import type { Mod } from "../types";

// Hunters eat smaller creatures of their own base form; prey run away.
export const hunting: Mod = {
  id: "hunting",
  name: "Hunting",
  author: "Coevolution",
  description: "Creatures with a hunger for meat chase and eat smaller creatures of their own base form. Everything flees from bigger hunters it can sense.",
  creatureTick(c, world) {
    const diet = world.gene(c, "diet");
    const size = world.gene(c, "size");
    const sense = world.gene(c, "sense");
    const around = world.near(c.x, c.y, sense);
    let target: (typeof around)[number] | undefined;
    let best = Infinity;
    for (const o of around) {
      if (o === c || o.base !== c.base) continue;
      const osize = world.gene(o, "size");
      const [dx, dy] = world.delta(c.x, c.y, o.x, o.y);
      const d = Math.hypot(dx, dy) || 1;
      // Flee from a bigger hunter.
      if (world.gene(o, "diet") > 0.5 && osize > size * 1.1) {
        c.ax -= (dx / d) * 1.5;
        c.ay -= (dy / d) * 1.5;
      }
      if (diet > 0.4 && size > osize * 1.1 && o.species !== c.species && d < best) {
        best = d;
        target = o;
      }
    }
    if (!target) return;
    const [dx, dy] = world.delta(c.x, c.y, target.x, target.y);
    const d = Math.hypot(dx, dy) || 1;
    c.ax += (dx / d) * 2 * diet;
    c.ay += (dy / d) * 2 * diet;
    if (d < world.radius(c) + world.radius(target)) {
      c.energy += Math.max(0, target.energy) * 0.8 * diet + 10 * world.gene(target, "size");
      world.kill(target, `eaten by ${c.species}`);
    }
  },
};
