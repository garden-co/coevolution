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
        <h1>Coevolution</h1>
        <p className="tagline">Welcome to Coev!</p>
      </header>

      <section>
        <p>
          Improv is sponsoring the <a href="https://coevcon.com">Coevolution Conference</a>, which explores themes of
          intentional coevolution between human and machine.
        </p>
        <p>
          <a href="https://improv.ai">Improv</a> is the multiplayer project chat for humans and agents.
        </p>
        <p>
          Build with agents, then bring in friends and colleagues as your projects get more serious. Improv helps
          orchestrate work in a simple interface where everything is a shared conversation, with agents listening to
          everybody&apos;s input and being smart about sharing knowledge and splitting work amongst themselves.
        </p>
        <p>
          <strong>Come build a game exploring conference topics on Improv!</strong>
        </p>
        <div className="cta">
          <a className="btn blue" href={IMPROV_URL}>Join the project</a>
          <Link className="btn grey" href="/">Watch the game live</Link>
        </div>
      </section>
    </main>
  );
}
