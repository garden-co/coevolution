import type { Mod } from "../types";

// Silicon life: precise copies, long lives. It runs on sunlight and on minerals,
// and the work it does warms the ground around it.
export const silicon: Mod = {
  id: "silicon",
  name: "Silicon life",
  author: "Coevolution (first draft)",
  description: "Silicon creatures run on sunlight and minerals. They copy themselves precisely and live long. Their work gives off heat, which helps plants grow.",
  bases: [
    {
      id: "silicon",
      name: "Silicon",
      description: "Hard, precise, long-lived. Eats sunlight and minerals.",
      mutationRate: 0.6,
      lifespan: 3600,
      upkeep: 0.07,
      defaults: { hue: 200, speed: 0.8 },
      draw(ctx, c, r, t) {
        // A turning polygon: more sides for more senses.
        const sides = 3 + Math.min(4, Math.floor(c.genome.sense / 30));
        const turn = t * 0.01 * (c.id % 2 ? 1 : -1);
        ctx.beginPath();
        for (let k = 0; k <= sides; k++) {
          const a = turn + (k / sides) * Math.PI * 2;
          const x = Math.cos(a) * r * 1.15;
          const y = Math.sin(a) * r * 1.15;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      },
    },
  ],
  fields: [
    {
      id: "minerals",
      label: "Minerals",
      tint: [150, 90, 210],
      initial: (x, y, w) => Math.max(0.03, (w.noise(y + 300, x + 500, 80) - 0.55) * 2.2),
    },
    { id: "heat", label: "Heat", tint: [240, 150, 90], initial: () => 0 },
  ],
  worldTick(world) {
    if (world.tick % 4) return;
    const heat = world.field("heat");
    const minerals = world.field("minerals");
    for (let i = 0; i < heat.length; i++) {
      heat[i] *= 0.96;
      // Deep vents slowly push minerals up in a few places.
      if (i % 97 === 0) minerals[i] = Math.min(1, minerals[i] + 0.004);
    }
  },
  creatureTick(c, world) {
    if (c.base !== "silicon") return;
    const harvesting = 1 - world.gene(c, "diet");
    if (harvesting < 0.1) return;
    const i = world.cellIndex(c.x, c.y);
    const size = world.gene(c, "size");
    // Sunlight: a flat panel, worth more for big bodies.
    const light = world.light(c.x, c.y);
    c.energy += light * 0.08 * size * harvesting;
    // Minerals: the richer meal, seek them out when hungry.
    const minerals = world.field("minerals");
    if (minerals[i] < 0.1 && c.energy < 30 * size) world.seek(c, "minerals", 1.0 * harvesting);
    const take = Math.min(minerals[i], 0.012 * size);
    minerals[i] -= take;
    c.energy += take * 60 * harvesting;
    world.field("heat")[i] += 0.02 * size;
  },
};
