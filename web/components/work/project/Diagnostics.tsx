import type { Project } from '@/lib/api';
import StatusIcon from '@/components/StatusIcon';
import { fmt } from '@/lib/format';
import Gauge from '@/components/work/Gauge';
import Calibration from '@/components/work/Calibration';
import { MIN_RESULTS, flatResults } from './shared';

function Residuals({ values }: { values: number[] }) {
  const W = 380, H = 190, M = { l: 30, r: 10, t: 14, b: 34 };
  const bound = Math.max(...values.map(Math.abs), 1e-9) * 1.05, bins = 9;
  const counts = Array.from({ length: bins }, () => 0);
  values.forEach((v) => { counts[Math.min(bins - 1, Math.floor(((v + bound) / (2 * bound)) * bins))]++; });
  const top = Math.max(...counts, 1), bw = (W - M.l - M.r) / bins;
  const x0 = M.l + (W - M.l - M.r) / 2;
  return (
    <figure style={{ margin: 0, display: 'grid', gap: '0.5rem' }}>
      <svg className="w-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Distribution of measured minus guessed, ${values.length} results. Mean ${fmt(values.reduce((a, b) => a + b, 0) / values.length)}.`}>
        {counts.map((c, i) => <rect key={i} x={M.l + i * bw + 2} width={bw - 4} y={H - M.b - (c / top) * (H - M.t - M.b)} height={(c / top) * (H - M.t - M.b)} fill={(i + 0.5) / bins < 0.5 ? 'var(--vermilion)' : 'var(--blue)'} opacity="0.75" rx="2"><title>{`${c} results`}</title></rect>)}
        <line x1={x0} x2={x0} y1={M.t} y2={H - M.b} stroke="var(--ink)" strokeWidth="2" />
        <text x={M.l} y={H - 8}>{fmt(-bound)}</text><text x={x0} y={H - 8} textAnchor="middle">0</text><text x={W - M.r} y={H - 8} textAnchor="end">{fmt(bound)}</text>
      </svg>
      <figcaption className="w-hint">Measured minus guessed. Bars left of the line mean the guess was too high; right of it, too low.</figcaption>
    </figure>
  );
}

function Trend({ rounds }: { rounds: { n: number; c: number }[] }) {
  const W = 380, H = 190, M = { l: 38, r: 12, t: 12, b: 28 };
  const x = (i: number) => M.l + (rounds.length === 1 ? (W - M.l - M.r) / 2 : (i / (rounds.length - 1)) * (W - M.l - M.r));
  const y = (v: number) => H - M.b - v * (H - M.t - M.b);
  return (
    <figure style={{ margin: 0, display: 'grid', gap: '0.5rem' }}>
      <svg className="w-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Share of results inside the range by round: ${rounds.map((r) => `round ${r.n} ${Math.round(r.c * 100)}%`).join(', ')}`}>
        {[[0.75, 'Holding up from 75%'], [0.5, 'Drifting from 50%']].map(([v, l]) => <g key={String(l)}><line x1={M.l} x2={W - M.r} y1={y(+v)} y2={y(+v)} stroke="var(--control)" strokeDasharray="4 4" /><text x={W - M.r} y={y(+v) - 4} textAnchor="end">{l}</text></g>)}
        {[0, 1].map((v) => <text key={v} x={M.l - 6} y={y(v) + 4} textAnchor="end">{v * 100}%</text>)}
        {rounds.length > 1 && <polyline points={rounds.map((r, i) => `${x(i)},${y(r.c)}`).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="2.5" />}
        {rounds.map((r, i) => <g key={r.n}><circle cx={x(i)} cy={y(r.c)} r="6" fill="var(--chart)" stroke="var(--ink)" strokeWidth="2" /><text x={x(i)} y={H - 8} textAnchor="middle">R{r.n}</text></g>)}
      </svg>
      <figcaption className="w-hint">Share of results inside the likely range, per round.</figcaption>
    </figure>
  );
}

export default function Diagnostics({ project }: { project: Project }) {
  const all = flatResults(project);
  const judged = [...project.rounds_detail].reverse().find((r) => r.results.length);
  const verdict = project.watch;
  const rounds = project.rounds_detail.filter((r) => r.results.length);
  if (!judged) {
    return <section className="w-panel"><h2>Diagnostics</h2><p className="w-hint">Nothing to diagnose yet. Add results for round {project.rounds} in the Rounds view. CERA needs at least {MIN_RESULTS} to judge a round.</p></section>;
  }
  const trend = rounds.filter((r) => r.watch?.coverage !== undefined).map((r) => ({ n: r.n, c: r.watch!.coverage as number }));
  const bias = verdict?.bias;
  const hints: string[] = [];
  if (verdict && verdict.status !== 'trusted' && verdict.status !== 'waiting') {
    if (bias !== undefined && bias < 0) hints.push('Guesses ran high. Check in the Explorer whether the newest picks sit far from the variants you measured.');
    if (bias !== undefined && bias > 0) hints.push('Guesses ran low. The model may be underrating a region you have only just started to measure.');
    if (verdict.rank !== undefined && verdict.rank !== null && verdict.rank < 0.2) hints.push('The order of the guesses did not follow the order of the results, so picking by rank is less reliable here.');
    hints.push('Consider measuring a few variants near the ones that missed before trusting the next batch.');
  }
  return (
    <div className="w-stack">
      <section className="w-panel" aria-labelledby="diag">
        <div className="w-sec-head"><h2 id="diag">What Watch sees</h2></div>
        <div className="w-diag-top">
          <Gauge inside={Math.round((judged.watch?.coverage ?? 0) * judged.results.length)} n={judged.results.length} needed={MIN_RESULTS} />
          {verdict && (
            <div className="w-verdict" aria-live="polite">
              <span className={`pill ${verdict.status}`}><StatusIcon status={verdict.status} />{verdict.label}</span>
              <p>{verdict.reason}</p>
              <p className="w-hint">Round {verdict.round}. {verdict.n} results. A small sample, so treat this as an observation of the model, not a guarantee.</p>
              {hints.length > 0 && <ul className="w-hints">{hints.map((h) => <li key={h}>{h}</li>)}</ul>}
            </div>
          )}
        </div>
      </section>

      <section className="w-panel" aria-labelledby="rt">
        <div className="w-sec-head"><h2 id="rt">By round</h2></div>
        <div className="w-table-wrap" tabIndex={0} role="region" aria-label="Metrics by round">
          <table className="w-table">
            <thead><tr><th>Round</th><th className="r">Results</th><th className="r">Inside range</th><th className="r">Bias</th><th className="r">Rank correlation</th><th>Observed</th></tr></thead>
            <tbody>
              {[...rounds].reverse().map((r) => (
                <tr key={r.n}>
                  <td>{r.n}</td><td className="r">{r.results.length}</td>
                  <td className="r">{r.watch?.coverage !== undefined ? `${Math.round(r.watch.coverage * r.watch.n)} of ${r.watch.n}` : '–'}</td>
                  <td className="r">{r.watch?.bias !== undefined ? fmt(r.watch.bias) : '–'}</td>
                  <td className="r">{r.watch?.rank !== undefined && r.watch.rank !== null ? r.watch.rank.toFixed(2) : '–'}</td>
                  <td><span className={`pill ${r.watch?.status ?? 'waiting'}`}><StatusIcon status={r.watch?.status ?? 'waiting'} />{r.watch?.label ?? 'Too few results'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="w-hint">Bias is the average of measured minus guessed. Holding up needs at least 75% of results inside the range and a rank correlation of 0.2 or more; Drifting starts at 50%. These cut-offs are our choice and have not been validated against a real laboratory. Rounds with fewer than {MIN_RESULTS} results are not judged.</p>
      </section>

      <div className="w-two">
        <section className="w-panel" aria-labelledby="cal"><h2 id="cal">Guess against measured</h2><Calibration results={all} /></section>
        <section className="w-panel" aria-labelledby="res"><h2 id="res">Errors</h2><Residuals values={all.map((r) => r.score - r.mean)} /></section>
      </div>
      {trend.length > 0 && <section className="w-panel" aria-labelledby="tr"><h2 id="tr">Over time</h2><div className="w-two"><Trend rounds={trend} /><p className="w-hint">A falling line after a rising one is the signal to look at the Explorer: the model may have moved into a region it knows less about.</p></div></section>}
    </div>
  );
}
