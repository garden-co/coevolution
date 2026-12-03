import type { Mod } from "../types";

// Carbon life: soft, quick to mutate, quick to die. It grazes on plants.
// Plants grow back, faster where silicon life has warmed the ground.
export const carbon: Mod = {
  id: "carbon",
  name: "Carbon life",
  author: "Coevolution (first draft)",
  description: "Carbon creatures eat plants. They mutate easily and live short lives. Plants regrow, faster on ground that silicon creatures have warmed.",
  bases: [
    {
      id: "carbon",
      name: "Carbon",
      description: "Soft, fast-changing, short-lived. Eats plants.",
      mutationRate: 1.4,
      lifespan: 1800,
      upkeep: 0.06,
      defaults: { hue: 110 },
      draw(ctx, c, r, t) {
        // A soft blob whose outline breathes.
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const wob = 1 + 0.12 * Math.sin(a * 3 + t * 0.08 + c.id);
          const x = Math.cos(a) * r * wob;
          const y = Math.sin(a) * r * wob;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      },
    },
  ],
  fields: [
    {
      id: "plants",
      label: "Plants",
      tint: [60, 170, 130],
      initial: (x, y, w) => 0.15 + 0.75 * w.noise(x, y),
    },
  ],
  worldTick(world) {
    if (world.tick % 4) return;
    const plants = world.field("plants");
    const heat = world.fields.get("heat");
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i];
      const warm = heat ? Math.min(1, heat[i]) : 0;
      // Logistic regrowth, plus a trickle so bare ground recovers.
      plants[i] = Math.min(1, p + (0.0025 + 0.015 * warm) * p * (1 - p) * 4 + 0.0002);
    }
  },
  creatureTick(c, world) {
    if (c.base !== "carbon") return;
    const grazing = 1 - world.gene(c, "diet");
    if (grazing < 0.1) return;
    const plants = world.field("plants");
    const i = world.cellIndex(c.x, c.y);
    if (plants[i] < 0.25) world.seek(c, "plants", 1.2 * grazing);
    const bite = Math.min(plants[i], 0.02 * world.gene(c, "size"));
    plants[i] -= bite;
    c.energy += bite * 45 * grazing;
  },
};
