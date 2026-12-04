// What the world plainly lacks. Each one is an open invitation: the game shows
// them next to the rules, with a button to ask for it. When one gets built, move
// it out of this list and credit whoever asked.
export interface Gap {
  id: string;
  text: string;
  /** A first sentence for the suggestion, for people who want a head start. */
  prompt: string;
}

export const notYet: Gap[] = [
  { id: "size", text: "The world is small.", prompt: "Make the world bigger: " },
  { id: "third-form", text: "There are only two forms of life.", prompt: "A third form of life: " },
  { id: "weather", text: "There is no weather. Every day is the same.", prompt: "Weather: " },
  { id: "terrain", text: "The land is flat: no water, no mountains, no caves.", prompt: "Terrain: " },
  { id: "merge", text: "Carbon and silicon can't merge into anything.", prompt: "When carbon and silicon meet, " },
  { id: "signals", text: "Nothing can signal or talk to anything else.", prompt: "Creatures could signal by " },
  { id: "build", text: "Nothing builds anything: no nests, no towers, no roads.", prompt: "Creatures could build " },
  { id: "cooperate", text: "Nobody cooperates. Every creature is on its own.", prompt: "Creatures could cooperate by " },
  { id: "sound", text: "The world is silent.", prompt: "The world could sound like " },
  { id: "disease", text: "There is no sickness, no parasites, no symbiosis.", prompt: "" },
  { id: "humans", text: "People can release species, but can't touch the world: no feeding, no fences, no disasters.", prompt: "People could " },
  { id: "art", text: "Every creature is a blob or a polygon.", prompt: "Creatures could look like " },
  { id: "memory", text: "Creatures remember nothing and learn nothing in their lifetimes.", prompt: "Creatures could learn " },
];
