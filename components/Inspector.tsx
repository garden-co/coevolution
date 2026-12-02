import type { Sim } from "@/sim/world";
import type { Creature } from "@/sim/types";

export function Inspector({ world, c, onClose, onHighlight }: { world: Sim; c: Creature; onClose: () => void; onHighlight: (s: string) => void }) {
  const sp = world.species.get(c.species);
  return (
    <div className="inspector">
      <button className="x" onClick={onClose}>×</button>
      <h3>{c.species}</h3>
      <p className="muted">
        {c.base}, generation {c.generation}, age {c.age}, energy {Math.round(c.energy)}
        {sp?.parent ? `. Branched from ${sp.parent}.` : ""}
      </p>
      <table>
        <tbody>
          {[...world.genes.values()].map((g) => (
            <tr key={g.id} title={g.help}>
              <td>{g.label}</td>
              <td>
                <meter min={g.min} max={g.max} value={world.gene(c, g.id)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={() => onHighlight(c.species)}>Show all {c.species}</button>
    </div>
  );
}
