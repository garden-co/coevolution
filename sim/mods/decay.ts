import type { Mod } from "../types";

// What dies becomes food for something else.
export const decay: Mod = {
  id: "decay",
  name: "Decay",
  author: "Coevolution (first draft)",
  description: "When a carbon creature dies, its body breaks down into minerals, which silicon creatures eat. When a silicon creature dies, it leaves scrap minerals and a little warmth.",
  onDeath(c, world) {
    const i = world.cellIndex(c.x, c.y);
    const minerals = world.fields.get("minerals");
    const size = world.gene(c, "size");
    if (!minerals) return;
    if (c.base === "carbon") minerals[i] = Math.min(1, minerals[i] + 0.25 * size + Math.max(0, c.energy) * 0.004);
    else minerals[i] = Math.min(1, minerals[i] + 0.1 * size);
  },
};
