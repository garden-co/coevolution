import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-improv" });

export const metadata: Metadata = {
  title: "Welcome to Coev Con!",
  description: "Help build a collaborative live game about coevolution on Improv.",
};

/** The Coevolution project on Improv. */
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
        <Link className="back" href="/">Back to the game →</Link>
      </nav>

      <header>
        <h1>Welcome to Coev Con!</h1>
        <p className="tagline">Help build a collaborative live game about coevolution on Improv!</p>
        <div className="cta">
          <a className="btn blue" href={IMPROV_URL}>Join the Coevolution project</a>
          <Link className="btn grey" href="/">Watch the game live</Link>
        </div>
      </header>

      <section>
        <p>
          <a href="https://improv.ai">Improv</a> is multiplayer project chat for humans and agents. Everything is a
          shared conversation, with agents listening to everybody&apos;s input and splitting the work among
          themselves.
        </p>
        <p>
          The game&apos;s source code is on <a href="https://github.com/garden-co/coevolution">GitHub</a>.
        </p>
        <p>
          Improv is sponsoring the <a href="https://coevcon.com">Coevolution Conference</a>, which explores
          intentional coevolution between humans and machines.
        </p>
        <h2 className="live-title">See the game live:</h2>
        <Link className="live" href="/" aria-label="Watch the game live">
          <iframe src="/?embed" title="The Coevolution game, live" loading="lazy" tabIndex={-1} />
          <span className="badge">Live</span>
        </Link>
      </section>
    </main>
  );
}
