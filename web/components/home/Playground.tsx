'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import StatusIcon from '@/components/StatusIcon';
import Gauge from '@/components/work/Gauge';

const rank = (v: number[]) => { const order = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = Array(v.length).fill(0); order.forEach(([, i], k) => { r[i] = k; }); return r; };
const spearman = (a: number[], b: number[]) => { const x = rank(a), y = rank(b), n = a.length, mx = (n - 1) / 2; let c = 0, vx = 0, vy = 0; for (let i = 0; i < n; i++) { c += (x[i] - mx) * (y[i] - mx); vx += (x[i] - mx) ** 2; vy += (y[i] - mx) ** 2; } return c / Math.sqrt(vx * vy); };

const CANDIDATES = [
  { k: 'A12G', mean: 0.62, std: 0.05 }, { k: 'K24R', mean: 0.55, std: 0.3 }, { k: 'L40V', mean: 0.5, std: 0.1 },
  { k: 'D5E', mean: 0.4, std: 0.4 }, { k: 'P89R', mean: 0.58, std: 0.18 }, { k: 'G37D', mean: 0.3, std: 0.05 }, { k: 'T91A', mean: 0.45, std: 0.25 },
];

export function PickDemo() {
  const [mode, setMode] = useState<'standard' | 'safer'>('standard');
  const ranked = useMemo(() => [...CANDIDATES].sort((a, b) => (mode === 'standard' ? b.mean + b.std - (a.mean + a.std) : b.mean - 0.5 * b.std - (a.mean - 0.5 * a.std))), [mode]);
  return (
    <div className="job-mock">
      <div className="w-seg" role="group" aria-label="Scoring rule">
        <button aria-pressed={mode === 'standard'} onClick={() => setMode('standard')}>Standard</button>
        <button className="safer" aria-pressed={mode === 'safer'} onClick={() => setMode('safer')}>Conservative</button>
      </div>
      <p className="w-hint" aria-live="polite">{mode === 'standard' ? 'Ranks by guess plus doubt: unsure variants rise.' : 'Ranks by guess minus half the doubt: sure variants rise.'}</p>
      <ol className="pick-list">
        {ranked.map((c, i) => (
          <li key={c.k} data-in={i < 4}>
            <span className="demo-row" style={{ gridTemplateColumns: '4.2rem 1fr' }}><span>{c.k}</span><span className="demo-track"><i style={{ left: `${(c.mean - c.std) * 100}%`, width: `${c.std * 200}%` }} /><em style={{ left: `${c.mean * 100}%` }} /></span></span>
            <small>{i < 4 ? `Pick ${i + 1}` : 'Not picked'}</small>
          </li>
        ))}
      </ol>
      <p className="w-hint">Made-up numbers, real rule. The app uses the same two rankings.</p>
    </div>
  );
}

const BASE = [0.15, -0.55, 0.4, -0.1, 0.55, -0.35, 0.1, -0.45];
const MEANS = [0.7, 0.62, 0.55, 0.5, 0.45, 0.4, 0.66, 0.35];

export function WatchDemo() {
  const [shift, setShift] = useState(0);
  const rows = MEANS.map((m, i) => ({ k: ['K24R', 'D5E', 'P289R', 'A218V', 'G37D', 'L258F', 'S249T', 'V90L'][i], mean: m, lo: m - 0.22, hi: m + 0.22, score: m + BASE[i] * 0.4 - shift * 0.22 * (1 + i * 0.08) }));
  const inside = rows.filter((r) => r.score >= r.lo && r.score <= r.hi).length;
  const rho = spearman(rows.map((r) => r.mean), rows.map((r) => r.score));
  const cov = inside / rows.length;
  const status = cov >= 0.75 && rho >= 0.2 ? 'trusted' : cov >= 0.5 ? 'drifting' : 'unreliable';
  const label = { trusted: 'Holding up', drifting: 'Drifting', unreliable: 'Not holding up' }[status];
  const x = (v: number) => `${Math.min(100, Math.max(0, ((v - 0.1) / 0.8) * 100))}%`;
  return (
    <div className="job-mock">
      <label className="w-field"><span>How far the results drift below the guesses</span>
        <input type="range" min={0} max={3} step={0.05} value={shift} onChange={(e) => setShift(Number(e.target.value))} aria-valuetext={shift === 0 ? 'No drift' : `Drift ${shift.toFixed(1)}`} />
      </label>
      <div style={{ display: 'grid', gap: '0.55rem' }}>
        {rows.map((r) => (
          <div className="demo-row" key={r.k} style={{ gridTemplateColumns: '4.2rem 1fr' }}>
            <span>{r.k}</span>
            <span className="demo-track"><i style={{ left: x(r.lo), width: `calc(${x(r.hi)} - ${x(r.lo)})` }} /><em style={{ left: x(r.mean) }} /><b className={`on ${r.score >= r.lo && r.score <= r.hi ? 'in' : 'out'}`} style={{ left: x(r.score) }} /></span>
          </div>
        ))}
      </div>
      <div className="watch-out" aria-live="polite">
        <Gauge inside={inside} n={rows.length} needed={5} />
        <div><span className={`pill ${status}`}><StatusIcon status={status} />{label}</span><p className="w-hint">{inside} of {rows.length} inside the range, rank correlation {rho.toFixed(2)}.</p></div>
      </div>
      <p className="w-hint">Simulated results, the same cut-offs as the app: 75% inside and rank 0.2 for Holding up, 50% for Drifting.</p>
    </div>
  );
}

export function ExampleButton({ className = 'btn-range' }: { className?: string }) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
  const [message, setMessage] = useState('');
  async function open() {
    setState('busy');
    try {
      const made = await api<{ id: string }>('/api/projects/example', { method: 'POST', body: JSON.stringify({ dataset: 'ired' }) });
      router.push(`/app/${made.id}`);
    } catch (e) {
      setMessage((e as Error).message);
      setState('error');
    }
  }
  return (
    <span style={{ display: 'inline-grid', gap: '0.5rem' }}>
      <button className={className} onClick={open} disabled={state === 'busy'}>{state === 'busy' ? 'Opening an example…' : <>Open an example protein <span className="rb" aria-hidden="true"><i /><b /></span></>}</button>
      {state === 'error' && <span role="alert" className="ex-error">{message} Start both servers with <code>make up</code>.</span>}
    </span>
  );
}
