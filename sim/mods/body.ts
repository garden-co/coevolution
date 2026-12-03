import type { Mod } from "../types";

// The genes every creature has. Other modules read them with world.gene(c, id).
export const body: Mod = {
  id: "body",
  name: "Bodies",
  author: "Coevolution (first draft)",
  description: "Every creature has a size, a speed, a range it can sense, a colour, a fertility and a diet. Children copy their parent's genes with small mutations.",
  genes: [
    { id: "size", label: "Size", min: 0.5, max: 2.5, default: 1, help: "Big bodies store more energy and win fights, but cost more to keep alive." },
    { id: "speed", label: "Speed", min: 0.2, max: 2.5, default: 1, help: "Fast creatures reach food first, and burn energy doing it." },
    { id: "sense", label: "Senses", min: 10, max: 120, default: 40, help: "How far away a creature notices food, prey and danger." },
    { id: "hue", label: "Colour", min: 0, max: 360, default: 120, help: "Just a colour. It drifts as a lineage evolves, so families stay visible." },
    { id: "fertility", label: "Patience", min: 0.35, max: 0.95, default: 0.6, help: "How full a creature must be before it has a child. Low: many weak children. High: few strong ones." },
    { id: "diet", label: "Hunger for meat", min: 0, max: 1, default: 0.05, help: "0 eats what grows (or shines), 1 hunts smaller creatures of its own base form." },
  ],
};
