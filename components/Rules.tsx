"use client";
import { useEffect, useRef, useState } from "react";
import { useAll, useDb } from "jazz-tools/react";
import { app } from "@/jazz.generated";
import { mods } from "@/sim/mods";
import { notYet } from "@/sim/not-yet";
import changelog from "@/CHANGELOG.json";
import progress from "@/suggestions.json";

type Progress = Record<string, { status: "building" | "live" | "declined"; note?: string }>;
const statuses = progress as Progress;
const label = { suggested: "suggested", building: "being built", live: "live ✦", declined: "not this time" };

// Everything about changing the world in one place: ask for anything, see what
// others asked for and how far it got, what the world still lacks, and the rules
// as they stand. Every rule is a module, one file in sim/mods/.
export function ChangeIt({ who, draft, onDraftUsed }: { who: string; draft?: string; onDraftUsed: () => void }) {
  const db = useDb();
  const suggestions = useAll(app.suggestions.orderBy("$createdAt", "desc").limit(60));
  const [text, setText] = useState("");
  const [gap, setGap] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const ask = (prompt: string, gapId?: string) => {
    setText(prompt);
    setGap(gapId);
    setSent(false);
    setTimeout(() => {
      box.current?.focus();
      box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  };
  useEffect(() => {
    if (draft !== undefined) {
      ask(draft);
      onDraftUsed();
    }
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = () => {
    if (!text.trim()) return;
    db.insert(app.suggestions, { text: text.trim(), author: who, gap: gap ?? null });
    setText("");
    setGap(undefined);
    setSent(true);
  };

  return (
    <div className="change">
      <p className="lede">
        This world is a first draft. Anything about it can change: how creatures live, what they look like,
        what the land is made of. Say what you&apos;d change, and it gets built, usually within minutes.
      </p>
      <textarea
        ref={box}
        value={text}
        rows={3}
        maxLength={600}
        placeholder="Silicon creatures should leave glowing trails…"
        onChange={(e) => {
          setText(e.target.value);
          setSent(false);
        }}
      />
      <button className="primary" disabled={!text.trim()} onClick={send}>
        Suggest it as {who}
      </button>
      {sent && <p className="thanks">Sent. Watch for it below, and in the world.</p>}

      <h3>Asked for</h3>
      <ul className="log suggestions">
        {(suggestions.data ?? []).map((s) => {
          const st = statuses[s.id];
          const status = st?.status ?? "suggested";
          return (
            <li key={s.id}>
              <span className={`status ${status}`}>{label[status]}</span> {s.text} <span className="muted">· {s.author}</span>
              {st?.note && <div className="muted note">{st.note}</div>}
            </li>
          );
        })}
        {suggestions.data?.length === 0 && <li className="muted">Nothing yet. Be the first.</li>}
      </ul>

      <h3>Not yet</h3>
      <ul className="gaps">
        {notYet.map((g) => (
          <li key={g.id}>
            <span>{g.text}</span>
            <button onClick={() => ask(g.prompt, g.id)}>Change this</button>
          </li>
        ))}
      </ul>

      <h3>The rules so far</h3>
      <ol className="rules">
        {mods.map((m) => (
          <li key={m.id}>
            <strong>{m.name}</strong> <span className="muted">added by {m.author}</span>
            <div>{m.description}</div>
            <button className="small" onClick={() => ask(`Change "${m.name}": `)}>Change this rule</button>
          </li>
        ))}
      </ol>
      <p className="muted">
        Each rule is one small file in <code>sim/mods/</code> of{" "}
        <a href="https://github.com/garden-co/coevolution">the code</a>. Bring a laptop and write one yourself:
        CONTRIBUTING.md says how.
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
