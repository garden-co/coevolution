"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAll, useDb } from "jazz-tools/react";
import { app } from "@/jazz.generated";
import { createWorld, makeRand, type Sim, type SpeciesSeed } from "@/sim/world";
import { mods } from "@/sim/mods";
import { starters } from "@/sim/starters";
import { islandName } from "@/sim/names";
import { Renderer } from "@/sim/render";
import type { Creature, Genome, Species } from "@/sim/types";
import { Designer } from "./Designer";
import { Inspector } from "./Inspector";
import { Rules } from "./Rules";
import { Sparkline } from "./Sparkline";

type Tab = "life" | "design" | "world" | "rules";

const TICKS_PER_FRAME = 2;
const EMIGRATE_EVERY_MS = 15_000;
const IMMIGRATE_EVERY_MS = 8_000;
const CENSUS_EVERY_MS = 10_000;
/** An evolved species this big is announced to everyone and joins the shared tree of life. */
const NOTABLE = 12;

function useName(): [string, (n: string) => void] {
  const [name, setName] = useState(() => localStorage.getItem("coev-name") ?? "");
  return [name, (n) => {
    localStorage.setItem("coev-name", n);
    setName(n);
  }];
}

export function Game() {
  const db = useDb();
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const screen = params.has("screen");
  const [name, setName] = useName();
  const who = name.trim() || "a visitor";
  const whoRef = useRef(who);
  whoRef.current = who;

  const [tab, setTab] = useState<Tab>("life");
  const [, setFrame] = useState(0);
  const [selected, setSelected] = useState<Creature | undefined>();
  const [highlight, setHighlight] = useState<string | undefined>();
  const [local, setLocal] = useState<string[]>([]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const isle = useMemo(() => ({ name: islandName(makeRand(Date.now() % 1e9)), id: "" }), []);

  const say = (text: string, shareIt = false) => {
    setLocal((l) => [text, ...l].slice(0, 40));
    if (shareIt) db.insert(app.news, { text, island: isle.name });
  };
  const sayRef = useRef(say);
  sayRef.current = say;

  const world = useMemo<Sim>(
    () =>
      createWorld(mods, {
        events: {
          speciesBorn: (s) => sayRef.current(`${s.name} branched off from ${s.parent}.`),
          speciesExtinct: (s) => {
            if (s.peak >= NOTABLE) sayRef.current(`${s.name} died out here.`, s.origin === "designed");
          },
        },
      }),
    [],
  );

  // Shared data.
  const pool = useAll(app.species.orderBy("$createdAt", "desc").limit(300));
  const migrants = useAll(app.migrants.orderBy("$createdAt", "desc").limit(40));
  const islands = useAll(app.islands.select("name", "keeper", "population", "census", "$updatedAt").orderBy("$updatedAt", "desc").limit(60));
  const news = useAll(app.news.orderBy("$createdAt", "desc").limit(40));

  // Seed the island once the gene pool has loaded: the starters, plus a few designed species.
  const seeded = useRef(false);
  const known = useRef(new Set<string>());
  useEffect(() => {
    if (!pool.data) return;
    if (!seeded.current) {
      seeded.current = true;
      for (const s of starters) world.spawn({ ...s, origin: "native" }, 18);
      const designed = pool.data.filter((s) => s.origin === "designed");
      for (let k = 0; k < 3 && designed.length; k++) {
        const s = designed.splice(Math.floor(Math.random() * designed.length), 1)[0];
        world.spawn(seedFrom(s), 8);
      }
      for (const s of pool.data) known.current.add(s.id);
      const row = db.insert(app.islands, { name: isle.name, keeper: whoRef.current, population: 0, census: [] });
      isle.id = row.value.id;
      return;
    }
    // A species someone just released arrives on every island.
    for (const s of pool.data) {
      if (known.current.has(s.id)) continue;
      known.current.add(s.id);
      if (s.origin !== "designed") continue;
      world.spawn(seedFrom(s), 10, { x: world.width / 2, y: world.height / 2 });
      say(`${s.author} released ${s.name} (${s.base}).`);
    }
  }, [pool.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Run the island.
  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const renderer = new Renderer(world);
    let raf = 0;
    let frames = 0;
    const resize = () => {
      const r = cv.getBoundingClientRect();
      cv.width = r.width * devicePixelRatio;
      cv.height = r.height * devicePixelRatio;
    };
    resize();
    addEventListener("resize", resize);
    const loop = () => {
      for (let i = 0; i < TICKS_PER_FRAME; i++) world.step();
      renderer.draw(ctx, { highlight: highlightRef.current, selected: selectedRef.current });
      if (++frames % 15 === 0) setFrame(frames);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const click = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      const p = renderer.toWorld(ctx, (e.clientX - r.left) * devicePixelRatio, (e.clientY - r.top) * devicePixelRatio);
      const near = world.near(p.x, p.y, 25);
      let best: Creature | undefined;
      let bd = Infinity;
      for (const c of near) {
        const [dx, dy] = world.delta(p.x, p.y, c.x, c.y);
        const d = dx * dx + dy * dy;
        if (d < bd) [bd, best] = [d, c];
      }
      setSelected(best);
    };
    cv.addEventListener("click", click);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      cv.removeEventListener("click", click);
    };
  }, [world]);
  const highlightRef = useRef(highlight);
  highlightRef.current = highlight;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // Census for the archipelago view; announce evolved species that make it big.
  const announced = useRef(new Set<string>());
  useEffect(() => {
    const t = setInterval(() => {
      if (!isle.id) return;
      const census = [...world.species.values()]
        .filter((s) => s.count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, 12)
        .map((s) => ({ name: s.name, base: s.base, count: s.count, hue: Math.round(s.founder.hue ?? 0) }));
      db.update(app.islands, isle.id, { population: world.creatures.length, census, keeper: whoRef.current });
      for (const s of world.species.values()) {
        if (s.origin === "evolved" && s.count >= NOTABLE && !announced.current.has(s.name)) {
          announced.current.add(s.name);
          db.insert(app.species, {
            name: s.name,
            base: s.base,
            genome: s.founder,
            author: `evolved on ${isle.name}`,
            origin: "evolved",
            parentName: s.parent ?? null,
            description: null,
          });
          say(`${s.name} evolved from ${s.parent} on ${isle.name} and is thriving.`, true);
        }
      }
    }, CENSUS_EVERY_MS);
    return () => clearInterval(t);
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps

  // Migration: now and then a creature sails off; creatures from other islands wash ashore.
  const migrantsRef = useRef(migrants.data);
  migrantsRef.current = migrants.data;
  useEffect(() => {
    const out = setInterval(() => {
      if (world.creatures.length < 80) return;
      const c = world.creatures[Math.floor(Math.random() * world.creatures.length)];
      world.remove(c);
      db.insert(app.migrants, { fromIsland: isle.name, speciesName: c.species, base: c.base, genome: c.genome, generation: c.generation });
    }, EMIGRATE_EVERY_MS);
    const inn = setInterval(() => {
      const waiting = (migrantsRef.current ?? []).filter((m) => m.fromIsland !== isle.name);
      if (!waiting.length) return;
      const m = waiting[Math.floor(Math.random() * waiting.length)];
      db.delete(app.migrants, m.id);
      const edge = Math.random() < 0.5 ? { x: 0, y: Math.random() * world.height } : { x: Math.random() * world.width, y: 0 };
      if (!world.species.has(m.speciesName)) say(`${m.speciesName} washed ashore from ${m.fromIsland}.`);
      world.spawn({ name: m.speciesName, base: m.base, genome: m.genome as Genome, origin: "evolved", generation: m.generation }, 1, edge);
      // Rescue: if a whole base form died out here, a small group drifts in.
      for (const base of world.bases.keys()) {
        if (world.creatures.some((c) => c.base === base)) continue;
        const options = starters.filter((s) => s.base === base);
        const s = options[Math.floor(Math.random() * options.length)];
        if (s) {
          world.spawn({ ...s, origin: "native" }, 10, edge);
          say(`All ${base} life had died out. A raft of ${s.name} drifted in.`);
        }
      }
    }, IMMIGRATE_EVERY_MS);
    return () => {
      clearInterval(out);
      clearInterval(inn);
    };
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps

  const release = (seed: SpeciesSeed & { description: string }) => {
    db.insert(app.species, {
      name: seed.name,
      base: seed.base,
      genome: world.completeGenome(seed.base, seed.genome),
      author: who,
      origin: "designed",
      description: seed.description || null,
      parentName: null,
    });
    db.insert(app.news, { text: `${who} released ${seed.name}, a new ${seed.base} species.`, island: isle.name });
    setTab("life");
  };

  const living = [...world.species.values()]
    .filter((s) => s.count > 0 || (s.extinctAt !== undefined && world.tick - s.extinctAt < 1200 && s.peak >= 5))
    .sort((a, b) => b.count - a.count);
  const byBase = new Map<string, number>();
  for (const c of world.creatures) byBase.set(c.base, (byBase.get(c.base) ?? 0) + 1);

  return (
    <div className={screen ? "layout screen" : "layout"}>
      <main className="stage">
        <canvas ref={canvas} />
        <div className="hud">
          <strong>{isle.name}</strong>
          <span>
            {[...byBase].map(([b, n]) => `${n} ${b}`).join(" · ")} · {living.filter((s) => s.count > 0).length} species
          </span>
        </div>
        {selected && selected.alive && <Inspector world={world} c={selected} onClose={() => setSelected(undefined)} onHighlight={setHighlight} />}
        {screen && <Ticker items={(news.data ?? []).map((n) => `${n.text} (${n.island})`)} />}
      </main>
      <aside className="panel">
        <header>
          <div className="ornament">✦</div>
          <h1>Coevolution</h1>
          <div className="ornament">✦</div>
          <p className="sub">Carbon and silicon life, evolving on everyone&apos;s islands. Design a species, release it, and watch it spread.</p>
          {!screen && (
            <label className="name">
              You are{" "}
              <input value={name} placeholder="your name" maxLength={40} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
        </header>
        <nav>
          {(["life", "design", "world", "rules"] as Tab[]).map((t) => (
            <button key={t} className={t === tab ? "on" : ""} onClick={() => setTab(t)}>
              {{ life: "Life here", design: "Design a species", world: "Archipelago", rules: "Rules" }[t]}
            </button>
          ))}
        </nav>
        <section>
          {tab === "life" && (
            <>
              <ul className="species">
                {living.map((s) => (
                  <SpeciesRow key={s.name} s={s} on={highlight === s.name} onClick={() => setHighlight(highlight === s.name ? undefined : s.name)} />
                ))}
              </ul>
              <h3>Here</h3>
              <ul className="log">{local.slice(0, 12).map((t, i) => <li key={i}>{t}</li>)}</ul>
            </>
          )}
          {tab === "design" && <Designer world={world} who={who} onRelease={release} taken={(n) => !!pool.data?.some((s) => s.name === n) || world.species.has(n)} />}
          {tab === "world" && (
            <>
              <h3>Islands</h3>
              <ul className="islands">
                {(islands.data ?? [])
                  .filter((i) => i.population > 0 && Date.now() - +new Date(i.$updatedAt) < 120_000)
                  .map((i) => (
                    <li key={i.id}>
                      <strong>{i.name}</strong> <span className="muted">kept by {i.keeper} · {i.population} creatures</span>
                      <div className="chips">
                        {(i.census as { name: string; base: string; count: number; hue: number }[]).slice(0, 6).map((c) => (
                          <span key={c.name} className={`chip ${c.base}`} style={{ borderColor: `hsl(${c.hue},60%,68%)` }}>{c.name} {c.count}</span>
                        ))}
                      </div>
                    </li>
                  ))}
              </ul>
              <h3>News from everywhere</h3>
              <ul className="log">{(news.data ?? []).map((n) => <li key={n.id}>{n.text} <span className="muted">· {n.island}</span></li>)}</ul>
              <h3>Gene pool</h3>
              <ul className="log">
                {(pool.data ?? []).slice(0, 40).map((s) => (
                  <li key={s.id}>
                    <strong>{s.name}</strong> <span className="muted">{s.base}, {s.origin === "designed" ? `by ${s.author}` : `${s.author}, from ${s.parentName}`}</span>
                    {s.description && <div className="muted">{s.description}</div>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === "rules" && <Rules />}
        </section>
      </aside>
    </div>
  );
}

function seedFrom(s: { name: string; base: string; genome: unknown; author: string; origin: string; parentName?: string | null }): SpeciesSeed {
  return { name: s.name, base: s.base, genome: s.genome as Genome, author: s.author, origin: s.origin === "designed" ? "designed" : "evolved", parent: s.parentName ?? undefined };
}

function SpeciesRow({ s, on, onClick }: { s: Species; on: boolean; onClick: () => void }) {
  const hue = s.founder.hue ?? 0;
  return (
    <li className={on ? "on" : ""} onClick={onClick}>
      <span className={`dot ${s.base}`} style={{ background: `hsl(${hue},70%,68%)`, color: `hsla(${hue},70%,60%,0.6)` }} />
      <span className="sname">
        {s.name}
        <span className="muted">
          {" "}
          {s.base}
          {s.origin === "designed" && s.author ? `, by ${s.author}` : s.parent ? `, from ${s.parent}` : ""}
        </span>
      </span>
      <Sparkline values={[...s.history, s.count]} hue={hue} />
      <span className="count">{s.count || "†"}</span>
    </li>
  );
}

function Ticker({ items }: { items: string[] }) {
  return (
    <div className="ticker">
      <div>{items.slice(0, 12).join("   ·   ")}</div>
    </div>
  );
}
