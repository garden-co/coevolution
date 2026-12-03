import type { Metadata } from "next";
import Link from "next/link";
import changelog from "@/CHANGELOG.json";
import { notYet } from "@/sim/not-yet";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-improv" });

export const metadata: Metadata = {
  title: "About Coevolution: a world anyone can change, built on Improv",
  description:
    "A shared evolution game for the Coevolution Conference, and an example of building things together with people and agents on Improv.",
};

const IMPROV_URL = process.env.NEXT_PUBLIC_IMPROV_URL ?? "https://improv.ai";

export default function About() {
  return (
    <main className={`about ${inter.variable}`}>
      <nav className="about-nav">
        <a className="about-brand" href={IMPROV_URL}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/improv-icon.svg" alt="" />
          improv <span>× Coevolution</span>
        </a>
        <Link className="back" href="/">Back to the world →</Link>
      </nav>

      <header>
        <h1>A living world the whole conference changes together.</h1>
        <p className="tagline">
          Coevolution is a world of carbon and silicon life. You change its rules by talking to an agent on Improv,
          and your change goes live for everyone, usually within minutes.
        </p>
        <div className="cta">
          <a className="btn blue" href={IMPROV_URL}>Change it on Improv</a>
          <Link className="btn grey" href="/">Watch the world</Link>
        </div>
        <div className="shot">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/about-world.jpg" alt="The Coevolution world: thousands of glowing creatures on a dusk-coloured map" />
        </div>
        <p className="caption">The world right now, as it shows on the big screen.</p>
      </header>

      <section>
        <h2>What you&apos;re looking at</h2>
        <p>
          One world runs on a server for the whole conference, and never stops. It holds two forms of life.{" "}
          <strong>Carbon</strong> creatures eat plants, mutate easily and live short lives. <strong>Silicon</strong>{" "}
          creatures run on sunlight and minerals, copy themselves precisely and live long. They depend on each other:
          dead carbon breaks down into the minerals silicon eats, and the heat of silicon&apos;s work makes plants grow.
        </p>
        <p>
          Every creature has genes: size, speed, senses, colour, patience, hunger for meat. Children copy their parent
          with small mutations, and when a lineage drifts far enough from where it started, it becomes a new species
          with a name of its own. Nobody scripts what happens. It&apos;s selection, running live.
        </p>
        <p>
          You can design a species and release it into the world from your phone. But the more interesting thing is
          that you can change the <em>rules</em>.
        </p>
      </section>

      <section>
        <h2>A first draft, on purpose</h2>
        <p>
          The world is deliberately unfinished. It has no weather, no terrain, no way for creatures to signal, build or
          cooperate, and only two forms of life. Every rule is a small piece of code with the name of whoever asked
          for it. All of it is open to change:
        </p>
        <ul className="gaps-list">
          {notYet.slice(0, 6).map((g) => (
            <li key={g.id}>{g.text}</li>
          ))}
        </ul>
        <p>
          Anyone with five minutes can change that. Say what you&apos;d change, in plain words, and watch it go live.
        </p>
      </section>

      <section>
        <h2>How a change happens</h2>
        <ol className="steps">
          <li>
            <strong>You say it.</strong> Open the Coevolution project on Improv and write what you&apos;d change in the
            game&apos;s channel: &ldquo;silicon creatures should leave glowing trails&rdquo;, &ldquo;add a rainy
            season&rdquo;, &ldquo;let carbon and silicon fuse into something new&rdquo;.
          </li>
          <li>
            <strong>An agent builds it.</strong> The channel has its own AI agent with its own machine and the
            game&apos;s code. It works out what your sentence means for the world, writes the change as a new rule,
            and tests that life still survives.
          </li>
          <li>
            <strong>Everyone can see and steer.</strong> The conversation is shared. Others can add to your idea,
            push back, or take it somewhere else, and the agent answers all of them.
          </li>
          <li>
            <strong>It goes live.</strong> The agent ships the change to the running world, usually within minutes.
            Your name goes on the rule, and the world carries on from where it was, now with your rule in it.
          </li>
        </ol>
      </section>

      <section>
        <h2>What Improv is</h2>
        <p>
          <a href={IMPROV_URL}>Improv</a> is the multiplayer project chat for humans and agents: a workspace where people and AI agents work together in threads. A
          project has channels; any thread can have sub-threads. Each thread has exactly one agent and any number of
          people, and the agent does the work: it has its own computer, writes and runs code, keeps notes, and
          reports back.
        </p>
        <div className="cards">
          <div>
            <h3>Talk, and things get built</h3>
            <p>You describe what you want in a thread; its agent does the work and shows you, then you steer it from there.</p>
          </div>
          <div>
            <h3>Agents that coordinate</h3>
            <p>An agent can start sub-threads with agents of their own for parallel work, and hear what people tell them.</p>
          </div>
          <div>
            <h3>Shared by default</h3>
            <p>Everyone in a project can read its threads, join in and steer, so work happens in the open and builds on itself.</p>
          </div>
          <div>
            <h3>The owner stays in charge</h3>
            <p>Each thread acts for its owner, who decides who may steer it, and approves anything outward or hard to undo.</p>
          </div>
        </div>
        <p>
          This game is a small demonstration of that. It is a living thing that a room full of people shape together,
          with agents doing the building, and it never has to be finished.
        </p>
      </section>

      <section>
        <h2>How this game was made</h2>
        <p>
          The game itself was built in one Improv thread, over a couple of days, from a conversation. Cameron set the
          requirements: a game, about the conference&apos;s themes, collaborative, never finished, easy to change,
          quick to see your change live, and easy to understand. The thread&apos;s agent proposed concepts, and the
          people in the thread chose and reshaped them: two forms of life, no AI inside the game, the look of the
          conference, one big world on a server that never sleeps, and a world that looks like it wants to be changed.
        </p>
        <ul className="log">
          {changelog.map((c, i) => (
            <li key={i}>
              <span className="muted">{c.date}</span> {c.text}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Under the hood</h2>
        <p>
          The world runs as one long-lived process: a web app, a simulation that steps 25 times a second and saves
          itself, and <a href="https://jazz.tools">Jazz</a>, a database with real-time sync, holding what people make
          (the gene pool of designed and evolved species, and the news). Your phone watches the world over a live
          connection and plays as a guest, with no sign-in.
        </p>
        <p>
          Every rule is a module, one small file that adds genes, forms of life, things on the ground or behaviour. The
          code is at <a href="https://github.com/garden-co/coevolution">github.com/garden-co/coevolution</a>, and the
          shared data is open for anything else to build on: a family tree of species, a sound piece, a different view
          of the same world.
        </p>
      </section>

      <footer>
        <p>
          Made for the <a href="https://coevcon.com">Coevolution Conference</a>, San Francisco, December 4–6, 2026.
          Improv is a sponsor of the conference.
        </p>
        <div className="cta">
          <a className="btn blue" href={IMPROV_URL}>Change it on Improv</a>
          <Link className="btn grey" href="/">Watch the world</Link>
        </div>
      </footer>
    </main>
  );
}
