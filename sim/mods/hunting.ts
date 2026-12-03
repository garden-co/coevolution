import type { Creature, Mod } from "../types";

// Who each hunter is chasing. Creatures look around every few ticks (not every
// tick) so a big world stays fast; in between they keep doing what they decided.
const chasing = new Map<number, Creature>();
const LOOK_EVERY = 4;

// Hunters eat smaller creatures of their own base form; prey run away.
export const hunting: Mod = {
  id: "hunting",
  name: "Hunting",
  author: "Coevolution (first draft)",
  description: "Creatures with a hunger for meat chase and eat smaller creatures of their own base form. Everything flees from bigger hunters it can sense.",
  creatureTick(c, world) {
    const diet = world.gene(c, "diet");
    const size = world.gene(c, "size");
    if ((world.tick + c.id) % LOOK_EVERY === 0) {
      const sense = world.gene(c, "sense");
      let fx = 0;
      let fy = 0;
      let target: Creature | undefined;
      let best = Infinity;
      for (const o of world.near(c.x, c.y, sense)) {
        if (o === c || o.base !== c.base) continue;
        const osize = world.gene(o, "size");
        const [dx, dy] = world.delta(c.x, c.y, o.x, o.y);
        const d = Math.hypot(dx, dy) || 1;
        // Flee from a bigger hunter.
        if (world.gene(o, "diet") > 0.5 && osize > size * 1.1) {
          fx -= (dx / d) * 1.5;
          fy -= (dy / d) * 1.5;
        }
        if (diet > 0.4 && size > osize * 1.1 && o.species !== c.species && d < best) {
          best = d;
          target = o;
        }
      }
      c.memo.fleeX = fx;
      c.memo.fleeY = fy;
      if (target) chasing.set(c.id, target);
      else chasing.delete(c.id);
    }
    c.ax += c.memo.fleeX ?? 0;
    c.ay += c.memo.fleeY ?? 0;

    const target = chasing.get(c.id);
    if (!target) return;
    if (!target.alive) {
      chasing.delete(c.id);
      return;
    }
    const [dx, dy] = world.delta(c.x, c.y, target.x, target.y);
    const d = Math.hypot(dx, dy) || 1;
    c.ax += (dx / d) * 2 * diet;
    c.ay += (dy / d) * 2 * diet;
    if (d < world.radius(c) + world.radius(target)) {
      c.energy += Math.max(0, target.energy) * 0.8 * diet + 10 * world.gene(target, "size");
      world.kill(target, `eaten by ${c.species}`);
      chasing.delete(c.id);
    }
  },
  onDeath(c) {
    chasing.delete(c.id);
  },
};
