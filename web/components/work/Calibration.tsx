import type { Result } from '@/lib/api';
import { fmt } from '@/lib/format';

const W = 380, H = 300, P = { l: 44, r: 14, t: 12, b: 38 };

export default function Calibration({ results }: { results: (Result & { round: number })[] }) {
  const values = results.flatMap((r) => [r.lower, r.upper, r.score, r.mean]);
  const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo || 1) * 0.06;
  const a = lo - pad, b = hi + pad;
  const x = (v: number) => P.l + ((v - a) / (b - a)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - ((v - a) / (b - a)) * (H - P.t - P.b);
  const ticks = [0, 1, 2, 3].map((i) => a + ((b - a) * i) / 3);
  const inside = results.filter((r) => r.lower <= r.score && r.score <= r.upper).length;

  return (
    <figure style={{ margin: 0, display: 'grid', gap: '0.6rem' }}>
      <svg className="w-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Guess against measured result for ${results.length} variants. ${inside} dots sit inside their bar.`}>
        {ticks.map((t) => (
          <g key={t}><line className="grid" x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} /><text x={P.l - 6} y={y(t) + 4} textAnchor="end">{fmt(t)}</text><text x={x(t)} y={H - P.b + 16} textAnchor="middle">{fmt(t)}</text></g>
        ))}
        <line className="diag" x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} />
        {results.map((r) => {
          const ok = r.lower <= r.score && r.score <= r.upper;
          return (
            <g key={`${r.round}${r.key}`}>
              <title>{`${r.key}: guess ${fmt(r.mean)}, range ${fmt(r.lower)} to ${fmt(r.upper)}, measured ${fmt(r.score)}`}</title>
              <line x1={x(r.mean)} x2={x(r.mean)} y1={y(r.lower)} y2={y(r.upper)} stroke="var(--sky)" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
              <circle cx={x(r.mean)} cy={y(r.score)} r="5.5" fill={ok ? 'var(--chart)' : 'var(--coral)'} stroke="var(--ink)" strokeWidth="1.5" />
            </g>
          );
        })}
        <text x={(P.l + W - P.r) / 2} y={H - 4} textAnchor="middle">Guess</text>
        <text transform={`translate(11 ${(H - P.b + P.t) / 2}) rotate(-90)`} textAnchor="middle">Measured</text>
      </svg>
      <figcaption className="w-hint">Each blue bar is a likely range. A dot on its bar is a hit. The dashed line is a perfect guess.</figcaption>
    </figure>
  );
}
