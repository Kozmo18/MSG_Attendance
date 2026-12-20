// Dependency-free SVG charts. They render on the server, scale to the container width,
// show exact numbers on hover (native tooltips), and carry a text summary for screen readers.

export type Series = { key: string; label: string; color: string };
export type BarDatum = { label: string; title?: string; values: Record<string, number> };

export const STATUS_COLORS = {
  present: "#059669", incomplete: "#d97706", absent: "#dc2626", sick_leave: "#0284c7", holiday: "#7c3aed", none: "#cbd5e1",
  regular: "#2563eb", overtime: "#ea580c", paid: "#c2410c",
} as const;

const AXIS = "#64748b";
const GRID = "#e2e8f0";

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const total = (d: BarDatum, series: Series[]) => series.reduce((a, s) => a + (d.values[s.key] ?? 0), 0);

export function Legend({ series }: { series: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {series.map((s) => (
        <li key={s.label} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</li>
      ))}
    </ul>
  );
}

/** Vertical stacked bars, one bar per label (for example one per day). */
export function StackedBars({ data, series, unit = "", refLine, ariaLabel, maxLabels = 16 }: {
  data: BarDatum[]; series: Series[]; unit?: string; refLine?: { value: number; label: string }; ariaLabel: string; maxLabels?: number;
}) {
  const W = 640, H = 250, L = 40, R = 10, T = 14, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const max = niceMax(Math.max(refLine?.value ?? 0, ...data.map((d) => total(d, series))) * 1.05);
  const step = iw / Math.max(data.length, 1);
  const bw = Math.min(46, step * 0.68);
  const y = (v: number) => T + ih - (v / max) * ih;
  const every = Math.ceil(data.length / maxLabels);
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max];

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={GRID} />
            <text x={L - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill={AXIS}>{fmt(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = L + i * step + (step - bw) / 2;
          let acc = 0;
          const tip = `${d.title ?? d.label}: ${series.map((s) => `${s.label} ${fmt(d.values[s.key] ?? 0)}${unit}`).join(", ")}`;
          return (
            <g key={`${d.label}-${i}`}>
              <title>{tip}</title>
              {series.map((s) => {
                const v = d.values[s.key] ?? 0;
                if (v <= 0) return null;
                const top = y(acc + v), h = y(acc) - top;
                acc += v;
                return <rect key={s.key} x={x} y={top} width={bw} height={Math.max(h, 0.5)} fill={s.color} rx="2" />;
              })}
              {i % every === 0 && <text x={x + bw / 2} y={H - 10} textAnchor="middle" fontSize="10" fill={AXIS}>{d.label}</text>}
            </g>
          );
        })}
        {refLine && (
          <g>
            <line x1={L} x2={W - R} y1={y(refLine.value)} y2={y(refLine.value)} stroke="#0f172a" strokeDasharray="5 4" />
            <text x={W - R} y={y(refLine.value) - 4} textAnchor="end" fontSize="10" fill="#0f172a">{refLine.label}</text>
          </g>
        )}
      </svg>
      <Legend series={series} />
    </div>
  );
}

/** Horizontal bars, one row per employee. Stacked when several series are given. */
export function HBars({ rows, series, unit = "", ariaLabel }: { rows: BarDatum[]; series: Series[]; unit?: string; ariaLabel: string }) {
  const W = 640, L = 150, R = 56, RH = 28;
  const H = rows.length * RH + 8;
  const iw = W - L - R;
  const max = niceMax(Math.max(...rows.map((r) => total(r, series)), 0) * 1.02);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} className="h-auto w-full">
        {rows.map((r, i) => {
          const cy = i * RH + 4;
          let acc = 0;
          const label = r.label.length > 22 ? `${r.label.slice(0, 21)}…` : r.label;
          const t = total(r, series);
          return (
            <g key={`${r.label}-${i}`}>
              <title>{`${r.title ?? r.label}: ${series.map((s) => `${s.label} ${fmt(r.values[s.key] ?? 0)}${unit}`).join(", ")}`}</title>
              <text x={L - 8} y={cy + RH / 2 + 1} textAnchor="end" fontSize="11" fill="#334155">{label}</text>
              <rect x={L} y={cy + 4} width={iw} height={RH - 10} fill="#f1f5f9" rx="3" />
              {series.map((s) => {
                const v = r.values[s.key] ?? 0;
                if (v <= 0) return null;
                const x = L + (acc / max) * iw, w = (v / max) * iw;
                acc += v;
                return <rect key={s.key} x={x} y={cy + 4} width={Math.max(w, 1)} height={RH - 10} fill={s.color} rx="3" />;
              })}
              <text x={L + (t / max) * iw + 6} y={cy + RH / 2 + 1} fontSize="11" fontWeight="600" fill="#0f172a">{fmt(t)}{unit}</text>
            </g>
          );
        })}
      </svg>
      {series.length > 1 && <Legend series={series} />}
    </div>
  );
}

/** Donut with the total in the middle and a legend beside it. */
export function Donut({ slices, centerLabel, ariaLabel }: { slices: { label: string; value: number; color: string }[]; centerLabel: string; ariaLabel: string }) {
  const sum = slices.reduce((a, s) => a + s.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6 p-5">
      <svg viewBox="0 0 140 140" role="img" aria-label={ariaLabel} className="h-36 w-36 shrink-0">
        <circle cx="70" cy="70" r={R} fill="none" stroke="#f1f5f9" strokeWidth="18" />
        {sum > 0 && slices.map((s) => {
          if (s.value <= 0) return null;
          const len = (s.value / sum) * C;
          const el = (
            <circle key={s.label} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="18"
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)">
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
        <text x="70" y="68" textAnchor="middle" fontSize="26" fontWeight="700" fill="#0f172a">{sum}</text>
        <text x="70" y="84" textAnchor="middle" fontSize="10" fill={AXIS}>{centerLabel}</text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-slate-700">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: s.color }} />
            <span className="w-28">{s.label}</span><span className="num font-semibold text-slate-900">{s.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
