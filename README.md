# Coevolution

A shared evolution game made for the [Coevolution Conference](https://coevcon.com/), 2026-12-04 to 12-06.

One world of carbon and silicon life runs on a server for the whole conference, and never stops. Creatures eat, breed, mutate, hunt and die; when a lineage drifts far enough from its ancestors, it becomes a new species. Everyone watches the same world: drag around it, zoom in, tap a creature to see its genes.

- **Carbon life** eats plants, mutates easily and lives short lives.
- **Silicon life** runs on sunlight and minerals, copies itself precisely and lives long.
- They need each other: dead carbon breaks down into the minerals silicon eats, and silicon's heat makes plants grow.

It is a first draft on purpose, and never finished. Anyone can change it:

1. **Design a species** in the game and release it where you are looking.
2. **Change the world on [Improv](https://improv.ai):** say what you'd change, and an agent builds it, usually within minutes. The "Change the world" tab lists what the world plainly lacks ("Not yet") and the rules as they stand, each with a button that starts the request.
3. **Write a module:** every rule is one small file. See [CONTRIBUTING.md](CONTRIBUTING.md).

Add `?screen` to the URL for the big-screen view: the whole world and a news ticker.

## How it runs

One long-lived Node process (`server.ts`) holds everything:

- the web app (Next.js),
- Jazz, with its data on disk (`DATA_DIR`, default `./data`),
- the world (`server/world-host.ts`): it steps 25 times a second, saves itself to `DATA_DIR/world.json` every minute and on shutdown, and streams to browsers over a WebSocket at `/world`, sending each viewer only what is in view.

The `Dockerfile` builds it; give the container a persistent volume at `/data`. Set `PUBLIC_URL` to the address people use. Set `NEXT_PUBLIC_IMPROV_URL` (at build time) to the Improv link people should open.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000, data in ./data
npm test           # simulation checks
npx tsx scripts/bigworld.ts 4000     # run the big world without a screen
npx tsx scripts/newcomer.ts 3        # how long a freshly released species lasts
```

Built with [Next.js](https://nextjs.org) and [Jazz](https://jazz.tools). Players are guests on Jazz device accounts: no sign-in.

## The shared data

`schema.ts` holds what people make and what is worth remembering. Anything else can use the same data: a tree-of-life browser, a sound piece, a phone app.

| Table | What it holds |
| --- | --- |
| `species` | The gene pool: species people designed (with where they were released), and evolved species that did well |
| `news` | Short lines of news from the world, written by the server |
