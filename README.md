# Coevolution

A shared evolution game made for the [Coevolution Conference](https://coevcon.com/), 2026-12-04 to 12-06.

Every browser that opens it runs its own **island** of carbon and silicon life. Creatures eat, breed, mutate, hunt and die; when a lineage drifts far enough from its ancestors, it becomes a new species. The islands are connected: species people design go to a shared gene pool and appear on every island, creatures migrate between islands, and the news of what happens is shared.

- **Carbon life** eats plants, mutates easily and lives short lives.
- **Silicon life** runs on sunlight and minerals, copies itself precisely and lives long.
- They need each other: dead carbon breaks down into the minerals silicon eats, and silicon's heat makes plants grow.

It is never finished. Anyone can change it:

1. **In the game:** design a species and release it. It is live on every island at once.
2. **By asking:** suggest a new rule in the conference's Coevolution channel. An agent writes it, and it goes live within minutes.
3. **By writing a module:** every rule is one small file. See [CONTRIBUTING.md](CONTRIBUTING.md).

Add `?screen` to the URL for the big-screen view with a news ticker.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000, data in .jazz/local
npm test           # simulation checks
npx tsx scripts/headless.ts 20000 1   # run an island without a screen
```

Built with [Next.js](https://nextjs.org) and [Jazz](https://jazz.tools); deployed on Vercel. Players are guests on Jazz device accounts: no sign-in.

## The shared data

`schema.ts` holds the tables every island reads and writes. Anything else can use the same data: a tree-of-life browser, a sound piece, a phone app for breeding creatures.

| Table | What it holds |
| --- | --- |
| `species` | The gene pool: species people designed, and evolved species that did well somewhere |
| `migrants` | Creatures at sea between islands; an island takes one by deleting it |
| `islands` | Each open island's name, keeper and census, updated every 10 s |
| `news` | Short lines of news from every island |
