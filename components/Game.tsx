"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAll, useDb } from "jazz-tools/react";
import { app } from "@/jazz.generated";
import { createWorld, type SpeciesSeed } from "@/sim/world";
import { mods } from "@/sim/mods";
import type { SpeciesInfo } from "@/sim/protocol";
import { Connection, Renderer, type Camera } from "./view";
import { Designer } from "./Designer";
import { Inspector } from "./Inspector";
import { ChangeIt } from "./Rules";
import { Sparkline } from "./Sparkline";

type Tab = "life" | "design" | "change" | "news";

/** Pixel density to draw at: sharp enough, without the cost of 3x screens. */
const dpr = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);

function useName(): [string, (n: string) => void] {
  const [name, setName] = useState(() => localStorage.getItem("coev-name") ?? "");
  return [name, (n) => {
    localStorage.setItem("coev-name", n);
    setName(n);
  }];
}

export function Game() {
  // One connection to the world per mounted game (React may mount twice in development).
  const [conn, setConn] = useState<Connection>();
  useEffect(() => {
    const c = new Connection();
    setConn(c);
    return () => c.close();
  }, []);
  if (!conn) return <p className="center">Opening the world…</p>;
  return <Playing conn={conn} />;
}

function Playing({ conn }: { conn: Connection }) {
  const db = useDb();
  const params = useMemo(() => new URLSearchParams(location.search), []);
  // ?embed: just the whole world, for showing inside another page (the about page).
  const embed = params.has("embed");
  const screen = params.has("screen") || embed;
  const [name, setName] = useName();
  const who = name.trim() || "a visitor";
  const catalog = useMemo(() => createWorld(mods, { width: 40, height: 40, seed: 1 }), []);

  const [tab, setTab] = useState<Tab>("life");
  const [, setVersion] = useState(0);
  const [selected, setSelected] = useState<number | undefined>();
  const [highlight, setHighlight] = useState<number | undefined>();
  const [draft, setDraft] = useState<string | undefined>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const cam = useRef<Camera>({ x: 0, y: 0, zoom: 0 });
  const highlightRef = useRef(highlight);
  highlightRef.current = highlight;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const news = useAll(app.news.orderBy("$createdAt", "desc").limit(50));
  const pool = useAll(app.species.orderBy("$createdAt", "desc").limit(200));

  useEffect(() => {
    let pending = false;
    conn.onChange = () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        setVersion((v) => v + 1);
      });
    };
  }, [conn]);

  // Draw, and let people pan and zoom.
  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const renderer = new Renderer(conn);
    let raf = 0;
    let lastView = "";
    const size = () => {
      const r = cv.getBoundingClientRect();
      cv.width = r.width * dpr;
      cv.height = r.height * dpr;
    };
    size();
    addEventListener("resize", size);
    // Embedded pages change size without a window resize, so watch the canvas itself.
    const watch = new ResizeObserver(size);
    watch.observe(cv);

    const clamp = () => {
      const h = conn.hello;
      if (!h) return;
      const c = cam.current;
      const fit = Math.min(cv.width / h.width, cv.height / h.height) * 0.92;
      if (!c.zoom) {
        // First look: the whole world on the big screen, a closer look for players.
        c.zoom = screen ? fit : Math.max(fit, Math.min(cv.width, cv.height) / 700);
        c.x = screen ? h.width / 2 : h.width * (0.25 + Math.random() * 0.5);
        c.y = screen ? h.height / 2 : h.height * (0.25 + Math.random() * 0.5);
      }
      // The big screen and embeds always show the whole world.
      if (screen) {
        c.zoom = fit;
        c.x = h.width / 2;
        c.y = h.height / 2;
      }
      c.zoom = Math.max(fit, Math.min(3.5 * dpr, c.zoom));
      const halfW = cv.width / c.zoom / 2;
      const halfH = cv.height / c.zoom / 2;
      c.x = halfW * 2 >= h.width ? h.width / 2 : Math.max(halfW, Math.min(h.width - halfW, c.x));
      c.y = halfH * 2 >= h.height ? h.height / 2 : Math.max(halfH, Math.min(h.height - halfH, c.y));
    };

    let mapAt = 0;
    const loop = (now: number) => {
      clamp();
      renderer.draw(ctx, cam.current, { highlight: highlightRef.current, selected: selectedRef.current, now });
      const m = map.current;
      if (m && now - mapAt > 400) {
        mapAt = now;
        renderer.drawMap(m.getContext("2d")!, cam.current, cv.width, cv.height);
      }
      const v = Renderer.view(cam.current, cv.width, cv.height);
      const key = [v.x, v.y, v.w, v.h].map((n) => Math.round(n / 20)).join();
      if (key !== lastView && conn.hello) {
        lastView = key;
        conn.send({ type: "view", x: v.x, y: v.y, w: v.w, h: v.h });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // Pointer: drag to pan, pinch or wheel to zoom, tap to inspect.
    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const local = (e: PointerEvent | WheelEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr };
    };
    const zoomAt = (sx: number, sy: number, factor: number) => {
      const c = cam.current;
      const before = renderer.toWorld(c, cv.width, cv.height, sx, sy);
      c.zoom *= factor;
      clamp();
      const after = renderer.toWorld(c, cv.width, cv.height, sx, sy);
      c.x += before.x - after.x;
      c.y += before.y - after.y;
    };
    const down = (e: PointerEvent) => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, local(e));
      moved = 0;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const q = local(e);
      if (pointers.size === 1) {
        cam.current.x -= (q.x - p.x) / cam.current.zoom;
        cam.current.y -= (q.y - p.y) / cam.current.zoom;
        moved += Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
      }
      pointers.set(e.pointerId, q);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch);
        pinch = d;
        moved += 100;
      }
    };
    const up = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = 0;
      if (!p || moved > 8 * dpr) return;
      // A tap: inspect the nearest creature.
      const w = renderer.toWorld(cam.current, cv.width, cv.height, p.x, p.y);
      let best: number | undefined;
      let bd = (30 / cam.current.zoom) ** 2 * dpr * dpr;
      for (const c of conn.curr) {
        const d = (c.x - w.x) ** 2 + (c.y - w.y) ** 2;
        if (d < bd) [bd, best] = [d, c.id];
      }
      setSelected(best);
      if (best !== undefined) conn.send({ type: "inspect", id: best });
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.004));
    };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", wheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      watch.disconnect();
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
      cv.removeEventListener("wheel", wheel);
    };
  }, [conn, screen]);

  // Keep the inspector fresh while something is selected.
  useEffect(() => {
    if (selected === undefined) return;
    const t = setInterval(() => conn.send({ type: "inspect", id: selected }), 1000);
    return () => clearInterval(t);
  }, [conn, selected]);

  const flyTo = (s: SpeciesInfo) => {
    if (s.count > 0) {
      cam.current.x = s.x;
      cam.current.y = s.y;
      const cv = canvas.current!;
      cam.current.zoom = Math.max(cam.current.zoom, Math.min(cv.width, cv.height) / 600);
    }
  };

  const release = (seed: SpeciesSeed & { description: string }) => {
    db.insert(app.species, {
      name: seed.name,
      base: seed.base,
      genome: catalog.completeGenome(seed.base, seed.genome),
      author: who,
      origin: "designed",
      description: seed.description || null,
      parentName: null,
      x: cam.current.x,
      y: cam.current.y,
    });
    setTab("life");
  };

  const detail = conn.detail && conn.detail.id === selected ? conn.detail : undefined;
  const taken = (n: string) => !!pool.data?.some((s) => s.name === n) || conn.species.some((s) => s.name === n);

  return (
    <div className={embed ? "layout embed" : screen ? "layout screen" : "layout"}>
      <main className="stage">
        <canvas ref={canvas} />
        <div className="hud">
          <strong>The Coevolving World</strong>
          <span>
            {conn.connected
              ? `${Object.entries(conn.byBase).map(([b, n]) => `${n} ${b}`).join(" · ")} · ${conn.species.filter((s) => s.count > 0).length} species`
              : "connecting to the world…"}
          </span>
        </div>
        <canvas ref={map} className="minimap" width={180} height={120} />
        {detail && <Inspector catalog={catalog} d={detail} onClose={() => setSelected(undefined)} onHighlight={() => setHighlight(conn.species.find((s) => s.name === detail.species)?.idx)} />}
        {screen && <Ticker items={(news.data ?? []).map((n) => n.text)} />}
      </main>
      <aside className="panel">
        <header>
          <div className="ornament">✦</div>
          <h1>Coevolution</h1>
          <div className="ornament">✦</div>
          <p className="sub">One world of carbon and silicon life, evolving for the whole conference. Design a species, release it, and watch what becomes of it. <a href="/about">What is this?</a></p>
          {!screen && (
            <label className="name">
              You are <input value={name} placeholder="your name" maxLength={40} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
        </header>
        <nav>
          {(["life", "design", "change", "news"] as Tab[]).map((t) => (
            <button key={t} className={t === tab ? "on" : ""} onClick={() => setTab(t)}>
              {{ life: "Life", design: "Design a species", change: "Change the world", news: "News" }[t]}
            </button>
          ))}
          <a className="navlink" href="/about">About</a>
        </nav>
        <section>
          {tab === "life" && (
            <>
              <p className="muted hint">Drag to move, scroll or pinch to zoom, tap a creature to look closer. Tap a species to find it.</p>
              <ul className="species">
                {conn.species.map((s) => (
                  <SpeciesRow
                    key={s.name}
                    s={s}
                    on={highlight === s.idx}
                    onClick={() => {
                      setHighlight(highlight === s.idx ? undefined : s.idx);
                      if (highlight !== s.idx) flyTo(s);
                    }}
                  />
                ))}
              </ul>
            </>
          )}
          {tab === "design" && (
            <Designer
              world={catalog}
              who={who}
              onRelease={release}
              taken={taken}
            />
          )}
          {tab === "news" && (
            <>
              <h3>What happened</h3>
              <ul className="log">{(news.data ?? []).map((n) => <li key={n.id}>{n.text}</li>)}</ul>
              <h3>Gene pool</h3>
              <ul className="log">
                {(pool.data ?? []).slice(0, 60).map((s) => (
                  <li key={s.id}>
                    <strong>{s.name}</strong> <span className="muted">{s.base}, {s.origin === "designed" ? `by ${s.author}` : `evolved from ${s.parentName}`}</span>
                    {s.description && <div className="muted">{s.description}</div>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === "change" && <ChangeIt draft={draft} onDraftUsed={() => setDraft(undefined)} />}
        </section>
      </aside>
    </div>
  );
}

function SpeciesRow({ s, on, onClick }: { s: SpeciesInfo; on: boolean; onClick: () => void }) {
  return (
    <li className={on ? "on" : ""} onClick={onClick}>
      <span className={`dot ${s.base}`} style={{ background: `hsl(${s.hue},70%,68%)`, color: `hsla(${s.hue},70%,60%,0.6)` }} />
      <span className="sname">
        {s.name}
        <span className="muted">
          {" "}
          {s.base}
          {s.origin === "designed" && s.author ? `, by ${s.author}` : s.parent ? `, from ${s.parent}` : ""}
        </span>
      </span>
      <Sparkline values={[...s.history, s.count]} hue={s.hue} />
      <span className="count">{s.count || "†"}</span>
    </li>
  );
}

function Ticker({ items }: { items: string[] }) {
  return (
    <div className="ticker">
      <div>{items.slice(0, 12).join("   ✦   ")}</div>
    </div>
  );
}
