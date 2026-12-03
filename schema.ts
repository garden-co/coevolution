import { schema as s } from "jazz-tools";

// The shared data of the world. The world itself (where every creature is) lives
// in the world server's memory and streams to browsers; Jazz holds what people
// make and what is worth remembering.
export const schema = s.defineSchema({
  // A species in the gene pool: designed by a person, or evolved in the world and
  // notable enough to remember.
  species: s
    .table({
      name: s.string(),
      base: s.string(), // id of a base-form module: "carbon", "silicon", …
      genome: s.json(), // { geneId: number }
      description: s.string().optional(),
      author: s.string(), // display name
      origin: s.enum("designed", "evolved"),
      parentName: s.string().optional(),
      // Where in the world a designed species is released.
      x: s.float().optional(),
      y: s.float().optional(),
    })
    .indexOnly(["origin"]),

  // Changes people ask for: anything at all, from "add weather" to "make silicon sing".
  // The agent (or anyone with a laptop) builds them; their progress is recorded in
  // suggestions.json in the repo, so it ships with the change itself.
  suggestions: s.table({
    text: s.string(),
    author: s.string(),
    gap: s.string().optional(), // which "Not yet" item it answers, if any
  }),

  // Short lines of news: releases, new species, extinctions.
  news: s.table({
    text: s.string(),
    kind: s.string(),
  }),
});

const { definePermissions, session } = schema;
const mine = { $createdBy: session.user };

// Anyone may read everything and release species; people change only their own.
// News is written by the world server (backend authority) and read by everyone.
export const permissions = definePermissions({
  species: { read: true, insert: true, update: mine, delete: mine },
  news: { read: true },
  suggestions: { read: true, insert: true, update: mine, delete: mine },
});
