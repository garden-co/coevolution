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
        <Link className="back" href="/">Back to the world →</Link>
      </nav>

      <header>
        <h1>Change this world on Improv.</h1>
        <p className="tagline">
          This game is a sandbox for experimenting with ideas about coevolution. If you see something you want to
          change, go to Improv and ask.
        </p>
        <div className="cta">
          <a className="btn blue" href={IMPROV_URL}>Open the Coevolution project</a>
          <Link className="btn grey" href="/">Watch the world</Link>
        </div>
      </header>

      <section>
        <p>
          <a href={IMPROV_URL}>Improv</a> is a place to build things together. It&apos;s sponsoring the{" "}
          <a href="https://coevcon.com">Coevolution Conference</a>.
        </p>
        <p>
          In the <a href={IMPROV_URL}>Coevolution project</a>, you can talk to other visitors and improve the game.
        </p>
      </section>
    </main>
  );
}
