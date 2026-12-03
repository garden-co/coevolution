"use client";
import { useEffect, useState } from "react";
import { mods } from "@/sim/mods";
import { notYet } from "@/sim/not-yet";
import changelog from "@/CHANGELOG.json";

/** Where people go to change the world: the game's channel on Improv. */
export const IMPROV_URL = process.env.NEXT_PUBLIC_IMPROV_URL ?? "https://improv.ai";

// Everything about changing the world in one place. Changes are made on Improv:
// people say what they'd change, an agent builds it, and it goes live here.
// Each button copies a first sentence and opens Improv.
export function ChangeIt({ draft, onDraftUsed }: { draft?: string; onDraftUsed: () => void }) {
  const [copied, setCopied] = useState<string | undefined>();

  const go = async (prompt: string) => {
    if (prompt) {
      try {
        await navigator.clipboard.writeText(prompt);
        setCopied(prompt);
      } catch {
        setCopied(undefined);
      }
    }
    window.open(IMPROV_URL, "_blank", "noopener");
  };
  useEffect(() => {
    if (draft !== undefined) {
      setCopied(undefined);
      onDraftUsed();
      void go(draft);
    }
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="change">
      <p className="lede">
        This world is a first draft. Anything about it can change: how creatures live, what they look like,
        what the land is made of. Say what you&apos;d change on Improv, and an agent builds it while you watch.
        It goes live here within minutes, with your name on it. <a href="/about">How does that work?</a>
      </p>
      <a className="primary button" href={IMPROV_URL} target="_blank" rel="noopener">
        Change it on Improv ✦
      </a>
      {copied && (
        <p className="thanks">
          Copied “{copied}” for you. Paste it on Improv and finish the sentence.
        </p>
      )}

      <h3>Not yet</h3>
      <ul className="gaps">
        {notYet.map((g) => (
          <li key={g.id}>
            <span>{g.text}</span>
            <button onClick={() => go(g.prompt || g.text)}>Change this</button>
          </li>
        ))}
      </ul>

      <h3>The rules so far</h3>
      <ol className="rules">
        {mods.map((m) => (
          <li key={m.id}>
            <strong>{m.name}</strong> <span className="muted">added by {m.author}</span>
            <div>{m.description}</div>
            <button className="small" onClick={() => go(`Change the "${m.name}" rule: `)}>Change this rule</button>
          </li>
        ))}
      </ol>
      <p className="muted">
        Each rule is one small file in <code>sim/mods/</code> of{" "}
        <a href="https://github.com/garden-co/coevolution">the code</a>.
      </p>

      <h3>Changes so far</h3>
      <ul className="log">
        {changelog.map((c, i) => (
          <li key={i}>
            <span className="muted">{c.date}</span> {c.text} <span className="muted">({c.by})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
