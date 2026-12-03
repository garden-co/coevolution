import type { Metadata } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-improv" });

export const metadata: Metadata = {
  title: "About Coevolution",
  description: "A sandbox for experimenting with coevolution, built and changed together on Improv.",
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
        <h1>Improv is a place to build things together.</h1>
        <p className="tagline">
          Improv is sponsoring the <a href="https://coevcon.com">Coevolution Conference</a>.
        </p>
      </header>

      <section>
        <p>
          The Coevolution game is a sandbox for experimenting with ideas about coevolution. To change the game, ask
          in the <a href={IMPROV_URL}>Coevolution project on Improv</a>, where you can also talk with other visitors.
        </p>
        <div className="cta">
          <a className="btn blue" href={IMPROV_URL}>Open the Coevolution project</a>
          <Link className="btn grey" href="/">Back to the game</Link>
        </div>
      </section>
    </main>
  );
}
