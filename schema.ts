import { schema as s } from "jazz-tools";

// The shared data of every island. Islands (one per browser tab) run their own
// simulation; Jazz connects them: species people design go to a shared gene pool,
// creatures migrate between islands, and news of what happens is shared.
export const schema = s.defineSchema({
  // A species released into the shared gene pool, by a person or by an island
  // where a new species emerged on its own.
  species: s
    .table({
      name: s.string(),
      base: s.string(), // id of a base-form module: "carbon", "silicon", …
      genome: s.json(), // { geneId: number }
      description: s.string().optional(),
      author: s.string(), // display name
      origin: s.enum("designed", "evolved"),
      parentName: s.string().optional(),
    })
    .indexOnly(["origin"]),

  // A creature travelling between islands.
  migrants: s.table({
    fromIsland: s.string(),
    speciesName: s.string(),
    base: s.string(),
    genome: s.json(),
    generation: s.int(),
  }),

  // Islands report what lives on them, so everyone can see the archipelago.
  islands: s
    .table({
      name: s.string(),
      keeper: s.string(),
      population: s.int(),
      census: s.json(), // [{ name, base, count, hue }]
    }),

  // Short lines of news: arrivals, extinctions, new species.
  news: s.table({
    text: s.string(),
    island: s.string(),
  }),
});

const { definePermissions, session } = schema;
const mine = { $createdBy: session.user };

// Anyone may read everything and add to it; people change only their own rows.
// Migrants may be taken (deleted) by any island: that's how they arrive somewhere.
export const permissions = definePermissions({
  species: { read: true, insert: true, update: mine, delete: mine },
  migrants: { read: true, insert: true, delete: true },
  islands: { read: true, insert: true, update: mine, delete: mine },
  news: { read: true, insert: true, delete: mine },
});
