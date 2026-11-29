import type { Project } from '@/lib/api';
import StatusIcon from '@/components/StatusIcon';
import { fmt } from '@/lib/format';
import BestChart from '@/components/work/BestChart';
import Count from '@/components/Count';
import { MIN_RESULTS, download, flatResults, picksOf } from './shared';

export default function Overview({ project, burst, go }: { project: Project; burst: boolean; go: (view: string) => void }) {
  const round = project.rounds_detail.at(-1)!;
  const picks = picksOf(round);
  const measured = new Set(round.results.map((r) => r.key));
  const pending = picks.filter((p) => !measured.has(p.key)).length;
  const everything = project.measured >= project.variants;
  const gain = project.best !== null && project.start_best !== null ? project.best - project.start_best : 0;
  const bests = project.rounds_detail.filter((r) => r.best_after !== undefined).map((r) => r.best_after as number);
  let stale = 0;
  for (let i = bests.length - 1; i > 0 && bests[i] <= bests[i - 1]; i--) stale++;
  const chart = [
    ...(project.start_best !== null ? [{ label: 'Start', best: project.start_best, status: null }] : []),
    ...project.rounds_detail.filter((r) => r.best_after !== undefined).map((r) => ({ label: `R${r.n}`, best: r.best_after as number, status: r.watch?.status ?? null })),
  ];
  const action = everything
    ? { text: 'Every variant is measured. There is nothing left to pick.', button: null }
    : round.results.length === 0
      ? { text: project.simulate ? `Reveal the results for round ${round.n}.` : `Measure the ${picks.length} picks in round ${round.n}, then enter the scores.`, button: 'Open round' }
      : pending > 0
        ? { text: `${pending} of the ${picks.length} picks in round ${round.n} have no result yet.`, button: 'Open round' }
        : { text: `Round ${round.n} is complete. Choose the next ten.`, button: 'Open round' };
  const verdict = project.watch;
  const exportAll = () => download(`${project.name}-results.csv`, ['round,mutations,guess,lower,upper,measured,inside_range', ...flatResults(project).map((r) => `${r.round},${r.key},${r.mean},${r.lower},${r.upper},${r.score},${r.lower <= r.score && r.score <= r.upper}`)].join('\n'));

  return (
    <div className="w-stack">
      <section className="w-next" aria-labelledby="next">
        <div><h2 id="next">Next</h2><p>{action.text}</p></div>
        {action.button && <button className="w-btn" onClick={() => go('rounds')}>{action.button}</button>}
      </section>

      <dl className="w-strip">
        <div><dt>Measured</dt><dd><Count to={project.measured} /><small> of {project.variants}</small></dd></div>
        <div className={burst ? 'burst' : undefined}><dt>Best score</dt><dd>{project.best !== null ? fmt(project.best) : '–'}<small>{gain > 0 ? ` up ${fmt(gain)} since the start` : ' unchanged since the start'}</small></dd></div>
        <div><dt>Round</dt><dd><Count to={project.rounds} /><small>{round.results.length ? ' has results' : ' awaits results'}</small></dd></div>
        <div><dt>Observed behaviour</dt><dd>{verdict ? <span className={`pill ${verdict.status}`}><StatusIcon status={verdict.status} />{verdict.label}</span> : <span className="w-hint">None yet</span>}<small>{verdict ? ` round ${verdict.round}, ${verdict.n} results` : ` needs ${MIN_RESULTS} results`}</small></dd></div>
      </dl>

      <section className="w-panel" aria-labelledby="prog">
        <div className="w-sec-head"><h2 id="prog">Best score by round</h2>{stale >= 2 && <span className="w-chip warn">No new best in {stale} rounds</span>}</div>
        {chart.length > 1 ? <div style={{ maxWidth: '44rem' }}><BestChart points={chart} /></div> : <p className="w-hint">The chart appears after the first round has results.</p>}
      </section>

      <section className="w-panel" aria-labelledby="prov">
        <div className="w-sec-head"><h2 id="prov">Provenance</h2><button className="w-btn quiet small" onClick={exportAll} disabled={!project.rounds_detail.some((r) => r.results.length)}>Export results (CSV)</button></div>
        <dl className="w-prov">
          <div><dt>Data</dt><dd>{project.simulate ? 'Simulated lab: scores are hidden in the file and revealed on request' : 'Scores you entered or uploaded'}</dd></div>
          <div><dt>Variants</dt><dd>{project.variants} on a {project.sequence.length}-letter sequence, {project.rounds_detail[0]?.measured_before ?? project.measured} measured at the start</dd></div>
          <div><dt>Language model</dt><dd className="w-key" style={{ minWidth: 0 }}>{project.model}</dd></div>
          <div><dt>Predictor</dt><dd>{project.predictor}. Ranges are the guess plus or minus 1.645 standard deviations, including measurement noise</dd></div>
          <div><dt>Scoring in round {round.n}</dt><dd>{round.chosen === 'safer' ? 'Conservative' : 'Standard'}{project.goal ? `, goal: “${project.goal.text}”` : ''}</dd></div>
          <div><dt>Watch rules</dt><dd>At least {MIN_RESULTS} results per round. Holding up: 75% or more inside the range and rank correlation 0.2 or more. Drifting: 50% or more. Our cut-offs, not validated against a laboratory</dd></div>
        </dl>
      </section>
    </div>
  );
}
