import type { Sim } from "@/sim/world";
import type { Detail } from "./view";

export function Inspector({ catalog, d, onClose, onHighlight }: { catalog: Sim; d: Detail; onClose: () => void; onHighlight: () => void }) {
  return (
    <div className="inspector">
      <button className="x" onClick={onClose}>×</button>
      <h3>{d.species}</h3>
      <p className="muted">
        {d.base}, generation {d.generation}, age {d.age}, energy {d.energy}
        {d.parent ? `. Its species branched from ${d.parent}.` : ""}
      </p>
      <table>
        <tbody>
          {[...catalog.genes.values()].map((g) => (
            <tr key={g.id} title={g.help}>
              <td>{g.label}</td>
              <td>
                <meter min={g.min} max={g.max} value={d.genome[g.id] ?? g.default} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={onHighlight}>Show all {d.species}</button>
    </div>
  );
}
