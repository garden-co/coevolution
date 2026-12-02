import { mods } from "@/sim/mods";
import changelog from "@/CHANGELOG.json";

// The rulebook is generated from the modules themselves: each module says
// what it does and who added it.
export function Rules() {
  return (
    <>
      <p className="muted">
        Each rule is a module: one file in <code>sim/mods/</code>. Want a new rule? Suggest it in the
        Coevolution channel, or add a module yourself (see CONTRIBUTING.md in the repo).
      </p>
      <ol className="rules">
        {mods.map((m) => (
          <li key={m.id}>
            <strong>{m.name}</strong> <span className="muted">added by {m.author}</span>
            <div>{m.description}</div>
          </li>
        ))}
      </ol>
      <h3>Changes</h3>
      <ul className="log">
        {changelog.map((c, i) => (
          <li key={i}>
            <span className="muted">{c.date}</span> {c.text} <span className="muted">({c.by})</span>
          </li>
        ))}
      </ul>
    </>
  );
}
