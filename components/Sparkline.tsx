export function Sparkline({ values, hue }: { values: number[]; hue: number }) {
  const w = 60, h = 16;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - (v / max) * h}`).join(" ");
  return (
    <svg className="spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <polyline points={pts} fill="none" stroke={`hsl(${hue},60%,60%)`} strokeWidth="1.5" />
    </svg>
  );
}
