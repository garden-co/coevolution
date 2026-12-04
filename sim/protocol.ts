// What the world server sends to browsers, and what browsers send back.
// Creature positions change many times a second, so they go as compact binary
// frames; everything else is JSON.

export const FRAME = 1;
export const GROUND = 2;
export const BYTES_PER_CREATURE = 15;

/** One creature as a browser sees it. */
export interface Seen {
  id: number;
  x: number;
  y: number;
  hue: number;
  size: number;
  base: string;
  hunter: boolean;
  sense: number;
  species: number;
}

export interface SpeciesInfo {
  idx: number;
  name: string;
  base: string;
  count: number;
  peak: number;
  hue: number;
  origin: "designed" | "evolved" | "native";
  author: string;
  parent?: string;
  history: number[];
  extinct: boolean;
  /** Where most of them are, for "show me". */
  x: number;
  y: number;
}

export type ServerMessage =
  | { type: "hello"; width: number; height: number; cols: number; rows: number; bases: string[]; fields: string[]; tickRate: number }
  | { type: "species"; species: SpeciesInfo[]; population: number; byBase: Record<string, number>; tick: number }
  | { type: "creature"; id: number; species: string; base: string; generation: number; age: number; energy: number; genome: Record<string, number>; parent?: string }
  | { type: "gone"; id: number };

export type ClientMessage =
  | { type: "view"; x: number; y: number; w: number; h: number }
  | { type: "inspect"; id: number };

export function encodeFrame(tick: number, light: number, creatures: Seen[], bases: string[]): ArrayBuffer {
  const buf = new ArrayBuffer(11 + creatures.length * BYTES_PER_CREATURE);
  const v = new DataView(buf);
  v.setUint8(0, FRAME);
  v.setUint32(1, tick);
  v.setFloat32(5, light);
  v.setUint16(9, creatures.length);
  let o = 11;
  for (const c of creatures) {
    v.setUint32(o, c.id);
    v.setUint16(o + 4, Math.round(c.x * 16));
    v.setUint16(o + 6, Math.round(c.y * 16));
    v.setUint8(o + 8, Math.round((c.hue / 360) * 255));
    v.setUint8(o + 9, Math.round(c.size * 100));
    v.setUint8(o + 10, (Math.max(0, bases.indexOf(c.base)) & 0x3f) | (c.hunter ? 0x40 : 0));
    v.setUint8(o + 11, Math.min(255, Math.round(c.sense)));
    v.setUint16(o + 12, c.species);
    o += BYTES_PER_CREATURE;
  }
  return buf;
}

/** Creature records alone (no header), so the server can encode a map tile once and share it. */
export function encodeRecords(creatures: Seen[], bases: string[]): Uint8Array {
  const full = new Uint8Array(encodeFrame(0, 0, creatures, bases));
  return full.subarray(11);
}

/** A frame made of already-encoded records, e.g. the map tiles in a viewer's view. */
export function frameFromRecords(tick: number, light: number, parts: Uint8Array[]): Uint8Array {
  let n = 0;
  for (const p of parts) n += p.length;
  const out = new Uint8Array(11 + n);
  const v = new DataView(out.buffer);
  v.setUint8(0, FRAME);
  v.setUint32(1, tick);
  v.setFloat32(5, light);
  v.setUint16(9, Math.min(65535, n / BYTES_PER_CREATURE));
  let o = 11;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function decodeFrame(buf: ArrayBuffer, bases: string[]): { tick: number; light: number; creatures: Seen[] } {
  const v = new DataView(buf);
  const n = v.getUint16(9);
  const creatures: Seen[] = new Array(n);
  let o = 11;
  for (let i = 0; i < n; i++) {
    const flags = v.getUint8(o + 10);
    creatures[i] = {
      id: v.getUint32(o),
      x: v.getUint16(o + 4) / 16,
      y: v.getUint16(o + 6) / 16,
      hue: (v.getUint8(o + 8) / 255) * 360,
      size: v.getUint8(o + 9) / 100,
      base: bases[flags & 0x3f] ?? "carbon",
      hunter: (flags & 0x40) !== 0,
      sense: v.getUint8(o + 11),
      species: v.getUint16(o + 12),
    };
    o += BYTES_PER_CREATURE;
  }
  return { tick: v.getUint32(1), light: v.getFloat32(5), creatures };
}

export function encodeGround(cols: number, rows: number, fields: [string, Float32Array][]): ArrayBuffer {
  const cells = cols * rows;
  const buf = new ArrayBuffer(6 + fields.length * cells);
  const v = new DataView(buf);
  v.setUint8(0, GROUND);
  v.setUint16(1, cols);
  v.setUint16(3, rows);
  v.setUint8(5, fields.length);
  const bytes = new Uint8Array(buf);
  fields.forEach(([, f], k) => {
    const at = 6 + k * cells;
    for (let i = 0; i < cells; i++) bytes[at + i] = Math.round(Math.max(0, Math.min(1, f[i])) * 255);
  });
  return buf;
}

/** Fields come back in the order the hello message listed them. */
export function decodeGround(buf: ArrayBuffer): { cols: number; rows: number; fields: Uint8Array[] } {
  const v = new DataView(buf);
  const cols = v.getUint16(1);
  const rows = v.getUint16(3);
  const n = v.getUint8(5);
  const cells = cols * rows;
  const fields: Uint8Array[] = [];
  for (let k = 0; k < n; k++) fields.push(new Uint8Array(buf, 6 + k * cells, cells));
  return { cols, rows, fields };
}
