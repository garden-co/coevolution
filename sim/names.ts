// Procedural species names: two syllable sets per base form, so names hint at
// what the creature is made of.
const sets: Record<string, [string[], string[]]> = {
  carbon: [
    ["Moss", "Fern", "Spore", "Bloom", "Kelp", "Thorn", "Dew", "Gill", "Pollen", "Root", "Wisp", "Burr", "Silt", "Lichen"],
    ["crawler", "drifter", "grazer", "skipper", "wort", "mite", "fin", "hopper", "nibbler", "tail", "pod", "frond"],
  ],
  silicon: [
    ["Quartz", "Volt", "Ferro", "Cobalt", "Prism", "Lattice", "Ohm", "Flint", "Mica", "Gallium", "Relay", "Sinter"],
    ["bot", "drone", "walker", "spinner", "node", "cell", "crawler", "lens", "coil", "shard", "rig", "loop"],
  ],
};

export function speciesName(base: string, rand: () => number, taken: (n: string) => boolean): string {
  const [a, b] = sets[base] ?? sets.carbon;
  for (let i = 0; i < 50; i++) {
    const n = a[Math.floor(rand() * a.length)] + b[Math.floor(rand() * b.length)];
    if (!taken(n)) return n;
  }
  let n = 2;
  const stem = a[0] + b[0];
  while (taken(`${stem} ${n}`)) n++;
  return `${stem} ${n}`;
}

const isles = ["Brine", "Ember", "Hollow", "Glass", "Fennel", "Cinder", "Mire", "Tidal", "Lumen", "Basalt", "Saffron", "Quiet", "Drift", "Copper", "Marrow", "Velvet"];
const isleEnds = ["reach", "holm", "key", "cay", "rock", "shoal", "isle", "atoll", "skerry", "point"];

export function islandName(rand: () => number): string {
  return isles[Math.floor(rand() * isles.length)] + " " + isleEnds[Math.floor(rand() * isleEnds.length)];
}
