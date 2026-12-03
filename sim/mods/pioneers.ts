import type { Mod } from "../types";

/** How long a newly released species gets its head start: about 40 seconds. */
const HEAD_START = 4800;

// A species someone designs arrives well fed and lives cheaply for a while, so it
// has a fair chance to find its niche before the natives crowd it out.
export const pioneers: Mod = {
  id: "pioneers",
  name: "Pioneers",
  author: "Coevolution (first draft)",
  description: "A species someone has just released arrives well fed, and for its first forty seconds it burns half as much energy, so it gets a fair chance to settle in.",
  creatureTick(c, world) {
    const sp = world.species.get(c.species);
    if (!sp || sp.origin !== "designed" || world.tick - sp.bornAt > HEAD_START) return;
    const base = world.bases.get(c.base);
    c.energy += 0.5 * (base?.upkeep ?? 0.05) * Math.pow(world.gene(c, "size"), 1.3);
  },
};
