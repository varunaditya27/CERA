import type { Measurement } from '@/lib/api';

type Series = { name: string; color: string; points: [number, number][]; dash?: string };

export function CurveChart({ series, poolBest, upto, id }: { series: Series[]; poolBest: number; upto: number; id: string }) {
  const W = 760, H = 340, L = 56, R = 18, T = 20, B = 40;
  const xs = series.flatMap((s) => s.points.map((p) => p[0]));
  const ys = [...series.flatMap((s) => s.points.map((p) => p[1])), poolBest];
  const x1 = Math.max(...xs, 1), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = (y1 - y0) * 0.08 || 0.1;
  const sx = (v: number) => L + (v / x1) * (W - L - R);
  const sy = (v: number) => H - B - ((v - (y0 - pad)) / (y1 - y0 + pad * 2)) * (H - T - B);
  const ticks = Array.from({ length: 5 }, (_, i) => y0 - pad + ((y1 - y0 + pad * 2) * i) / 4);
  const places = Math.min(4, Math.max(1, Math.ceil(-Math.log10((y1 - y0 + pad * 2) / 4))));
  const clipW = Math.max(0, Math.min(1, upto / x1)) * (W - L - R);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Best score found against measurements spent">
      <defs><clipPath id={`clip-${id}`}><rect x={L} y="0" width={clipW + 4} height={H} style={{ transition: 'width .7s cubic-bezier(.22,1,.36,1)' }} /></clipPath></defs>
      {ticks.map((t) => (
        <g key={t}><rect x={L} y={sy(t) - 0.5} width={W - L - R} height="1" fill="var(--porcelain)" opacity="0.08" /><text className="ax" x={L - 10} y={sy(t) + 4} textAnchor="end">{t.toFixed(places)}</text></g>
      ))}
      {[0, 0.25, 0.5, 0.75, 1].map((f) => <text className="ax" key={f} x={sx(f * x1)} y={H - 12} textAnchor="middle">{Math.round(f * x1)}</text>)}
      <line x1={L} x2={W - R} y1={sy(poolBest)} y2={sy(poolBest)} stroke="var(--mint)" strokeDasharray="3 7" strokeWidth="2" />
      <text className="ax" x={W - R} y={sy(poolBest) - 8} textAnchor="end" fill="var(--mint)">best variant in the data</text>
      <g clipPath={`url(#clip-${id})`}>
        {series.map((s) => (
          <g key={s.name}>
            <path className="draw" pathLength={1} style={{ ['--len' as string]: 1 }} d={s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0])},${sy(p[1])}`).join('')} fill="none" stroke={s.color} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash} />
            {s.points.map((p) => <circle key={p[0]} cx={sx(p[0])} cy={sy(p[1])} r="5" fill={s.color} />)}
          </g>
        ))}
      </g>
      <text className="ax" x={W / 2} y={H} textAnchor="middle" opacity="0">measurements</text>
    </svg>
  );
}

export function Scatter({ rows }: { rows: Measurement[] }) {
  const W = 520, H = 400, P = 44;
  const vals = rows.flatMap((m) => [m.score, m.prediction, m.lower, m.upper]);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.06 || 0.1;
  const s = (v: number, size: number, flip = false) => { const f = (v - (lo - pad)) / (hi - lo + pad * 2); return flip ? size - P - f * (size - P * 2) : P + f * (size - P * 2); };
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Measured score against predicted score for each variant, with the predicted range">
      <line x1={s(lo, W)} y1={s(lo, H, true)} x2={s(hi, W)} y2={s(hi, H, true)} stroke="var(--mint)" strokeOpacity="0.45" strokeDasharray="4 6" />
      {rows.map((m, i) => {
        const hit = m.score >= m.lower && m.score <= m.upper;
        return (
          <g key={m.id} className="pt" style={{ ['--i' as string]: i % 40 }}>
            <line x1={s(m.prediction, W)} x2={s(m.prediction, W)} y1={s(m.lower, H, true)} y2={s(m.upper, H, true)} stroke={hit ? 'var(--mint)' : 'var(--coral-soft)'} strokeWidth="2" strokeLinecap="round" opacity="0.35" />
            <circle cx={s(m.prediction, W)} cy={s(m.score, H, true)} r={hit ? 5 : 7} fill={hit ? 'var(--chart)' : 'var(--coral)'} />
          </g>
        );
      })}
      <text className="ax" x={W - P} y={H - 8} textAnchor="end">model’s guess →</text>
      <text className="ax" x="6" y={P - 18}>↑ real result</text>
    </svg>
  );
}
