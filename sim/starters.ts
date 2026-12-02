import type { SpeciesSeed } from "./world";

// The species every new island starts with.
export const starters: SpeciesSeed[] = [
  { name: "Mossgrazer", base: "carbon", genome: { size: 0.9, speed: 0.9, sense: 35, hue: 105, fertility: 0.55, diet: 0 }, author: "Coevolution" },
  { name: "Dewskipper", base: "carbon", genome: { size: 0.6, speed: 1.6, sense: 50, hue: 160, fertility: 0.45, diet: 0.05 }, author: "Coevolution" },
  { name: "Thornmaw", base: "carbon", genome: { size: 1.7, speed: 1.2, sense: 70, hue: 15, fertility: 0.75, diet: 0.85 }, author: "Coevolution" },
  { name: "Quartzcrawler", base: "silicon", genome: { size: 1.2, speed: 0.6, sense: 40, hue: 200, fertility: 0.6, diet: 0 }, author: "Coevolution" },
  { name: "Voltdrone", base: "silicon", genome: { size: 0.8, speed: 1.3, sense: 80, hue: 270, fertility: 0.5, diet: 0.05 }, author: "Coevolution" },
];
