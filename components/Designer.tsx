"use client";
import { useEffect, useRef, useState } from "react";
import type { Sim, SpeciesSeed } from "@/sim/world";
import type { Creature, Genome } from "@/sim/types";
import { speciesName } from "@/sim/names";

export function Designer({ world, who, onRelease, taken, onNewForm }: { world: Sim; who: string; onRelease: (s: SpeciesSeed & { description: string }) => void; taken: (n: string) => boolean; onNewForm: () => void }) {
  const bases = [...world.bases.values()];
  const [base, setBase] = useState(bases[0].id);
  const [genome, setGenome] = useState<Genome>(() => world.completeGenome(bases[0].id, {}));
  const [name, setName] = useState(() => speciesName(bases[0].id, Math.random, taken));
  const [description, setDescription] = useState("");
  const [sent, setSent] = useState(false);

  const pickBase = (b: string) => {
    setBase(b);
    setGenome(world.completeGenome(b, {}));
    setName(speciesName(b, Math.random, taken));
  };
  const clash = taken(name.trim());

  return (
    <div className="designer">
      <p className="muted">Pick a form of life, shape its genes, name it, and release it. It lands where you are looking, in the world everyone shares, and evolves from there.</p>
      <div className="row">
        {bases.map((b) => (
          <button key={b.id} className={b.id === base ? "on" : ""} onClick={() => pickBase(b.id)} title={b.description}>
            {b.name}
          </button>
        ))}
        <button className="unknown" onClick={onNewForm} title="There are only two forms of life so far. Invent the third.">
          ?
        </button>
      </div>
      <p className="muted">{world.bases.get(base)?.description}</p>
      <Preview world={world} base={base} genome={genome} />
      {[...world.genes.values()].map((g) => (
        <label key={g.id} className="gene" title={g.help}>
          <span>{g.label}</span>
          <input
            type="range"
            min={g.min}
            max={g.max}
            step={(g.max - g.min) / 100}
            value={genome[g.id]}
            onChange={(e) => setGenome({ ...genome, [g.id]: Number(e.target.value) })}
          />
          <small>{g.help}</small>
        </label>
      ))}
      <label className="field">
        Name
        <span className="row">
          <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
          <button onClick={() => setName(speciesName(base, Math.random, taken))}>↻</button>
        </span>
        {clash && <small className="warn">That name is taken.</small>}
      </label>
      <label className="field">
        What is it like? <span className="muted">(optional)</span>
        <input value={description} maxLength={140} placeholder="A slow giant that grazes at night" onChange={(e) => setDescription(e.target.value)} />
      </label>
      <button
        className="primary"
        disabled={!name.trim() || clash || sent}
        onClick={() => {
          setSent(true);
          onRelease({ name: name.trim(), base, genome, description: description.trim() });
          setTimeout(() => setSent(false), 3000);
        }}
      >
        Release {name.trim() || "it"} as {who}
      </button>
    </div>
  );
}

function Preview({ world, base, genome }: { world: Sim; base: string; genome: Genome }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    let t = 0;
    const draw = () => {
      const cv = ref.current;
      if (!cv) return;
      const ctx = cv.getContext("2d")!;
      ctx.clearRect(0, 0, cv.width, cv.height);
      const c = { id: 1, base, genome, memo: {} } as unknown as Creature;
      const r = 28 * genome.size;
      ctx.save();
      ctx.translate(cv.width / 2, cv.height / 2);
      ctx.fillStyle = base === "silicon" ? `hsl(${genome.hue}, 40%, 82%)` : `hsl(${genome.hue}, 78%, 66%)`;
      ctx.shadowColor = `hsla(${genome.hue}, 80%, 65%, 0.8)`;
      ctx.shadowBlur = 24;
      const b = world.bases.get(base);
      if (b?.draw) b.draw(ctx, c, r, t);
      else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(235,180,141,0.3)";
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, genome.sense, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      t += 2 * genome.speed;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, base, genome]);
  return <canvas ref={ref} width={340} height={400} className="preview" />;
}
