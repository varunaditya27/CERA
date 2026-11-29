import type { Status } from '@/lib/api';
import { fmt } from '@/lib/format';

type P = { label: string; best: number; status: Status | null };
const W = 560, H = 210, M = { l: 44, r: 20, t: 24, b: 32 };
const fill: Record<string, string> = { trusted: 'var(--chart)', drifting: 'var(--sun)', unreliable: 'var(--coral)', waiting: 'var(--sage-2)' };

export default function BestChart({ points }: { points: P[] }) {
  const values = points.map((p) => p.best);
  const lo = Math.min(...values), hi = Math.max(...values), pad = (hi - lo || 1) * 0.2;
  const a = lo - pad, b = hi + pad;
  const x = (i: number) => M.l + (points.length === 1 ? (W - M.l - M.r) / 2 : (i / (points.length - 1)) * (W - M.l - M.r));
  const y = (v: number) => H - M.b - ((v - a) / (b - a)) * (H - M.t - M.b);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.best)}`).join(' ');
  const area = `${line} L${x(points.length - 1)} ${H - M.b} L${x(0)} ${H - M.b} Z`;
  const gain = points[points.length - 1].best - points[0].best;

  return (
    <figure style={{ margin: 0, display: 'grid', gap: '0.6rem' }}>
      <svg className="w-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Best score by round: ${points.map((p) => `${p.label} ${fmt(p.best)}`).join(', ')}.`}>
        <defs><linearGradient id="bestfill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffc94a" stopOpacity="0.45" /><stop offset="1" stopColor="#ffc94a" stopOpacity="0" /></linearGradient></defs>
        {[0, 1, 2].map((i) => { const v = a + ((b - a) * i) / 2; return <g key={i}><line className="grid" x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} /><text x={M.l - 6} y={y(v) + 4} textAnchor="end">{fmt(v)}</text></g>; })}
        {points.length > 1 && <><path d={area} fill="url(#bestfill)" /><path className="draw" pathLength={1} style={{ ['--len' as string]: 1 }} d={line} fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></>}
        {points.map((p, i) => (
          <g key={p.label}>
            <title>{`${p.label}: best ${fmt(p.best)}${p.status ? `, ${p.status}` : ''}`}</title>
            <circle cx={x(i)} cy={y(p.best)} r="8" fill={p.status ? fill[p.status] : 'var(--porcelain)'} stroke="var(--ink)" strokeWidth="2.5" />
            <text x={x(i)} y={H - 10} textAnchor="middle">{p.label}</text>
            <text x={x(i)} y={y(p.best) - 14} textAnchor="middle" style={{ fontWeight: 700, fill: 'var(--ink)' }}>{fmt(p.best)}</text>
          </g>
        ))}
      </svg>
      <figcaption className="w-hint">Best measured score after each round. The dot colour is that round&apos;s Watch verdict.{gain > 0 ? ` Up ${fmt(gain)} since the start.` : gain === 0 && points.length > 1 ? ' No improvement yet.' : ''}</figcaption>
    </figure>
  );
}
