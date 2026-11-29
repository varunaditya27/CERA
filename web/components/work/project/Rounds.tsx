'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Pick, Project } from '@/lib/api';
import { fmt } from '@/lib/format';
import PickTable from '@/components/work/PickTable';
import { MIN_RESULTS, domain as scale, download, picksOf } from './shared';

type Act = (name: string, path: string, body?: unknown, done?: string) => Promise<boolean>;
const median = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : 0);
const width = (p: Pick) => p.upper - p.lower;

function useDrafts(id: string, round: number) {
  const key = `cera-drafts-${id}-${round}`;
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { return {}; }
  });
  useEffect(() => {
    try { Object.keys(drafts).length ? localStorage.setItem(key, JSON.stringify(drafts)) : localStorage.removeItem(key); } catch { /* storage unavailable */ }
  }, [key, drafts]);
  return [drafts, setDrafts] as const;
}

function Column({ title, rows, other, active, onUse, disabled, note }: { title: string; rows: Pick[]; other: Pick[]; active: boolean; onUse: () => void; disabled: boolean; note: string }) {
  const keep = new Set(other.map((p) => p.key));
  return (
    <div className="w-cmp-col" data-active={active}>
      <div className="w-sec-head"><h3>{title}</h3><button className={`w-btn small${active ? '' : ' quiet'}`} aria-pressed={active} disabled={disabled} onClick={onUse}>{active ? 'In use' : 'Use this batch'}</button></div>
      <ol className="w-cmp-list">
        {rows.map((p) => (
          <li key={p.key} data-diff={!keep.has(p.key)}>
            <span className="w-key" style={{ minWidth: 0 }}>{p.key.replaceAll(':', ':​')}</span>
            <span className="w-hint">{keep.has(p.key) ? 'In both batches' : `Only here. Guess ${fmt(p.mean)}, range width ${fmt(width(p))}`}</span>
          </li>
        ))}
        {rows.length === 0 && <li><span className="w-hint">No candidates pass these rules.</span></li>}
      </ol>
      <p className="w-hint">{note}</p>
    </div>
  );
}

export default function Rounds({ project, busy, act, hot, onHot, onSelect, focus }: {
  project: Project; busy: string; act: Act; hot: string | null; onHot: (k: string | null) => void; onSelect: (k: string) => void; focus: string | null;
}) {
  const round = project.rounds_detail.at(-1)!;
  const [drafts, setDrafts] = useDrafts(project.id, round.n);
  const picks = picksOf(round);
  const measured = new Set(round.results.map((r) => r.key));
  const pending = picks.filter((p) => !measured.has(p.key));
  const open = round.results.length === 0;
  const entered = Object.entries(drafts).filter(([k, v]) => v.trim() !== '' && picks.some((p) => p.key === k));
  const hidden = Object.entries(drafts).filter(([k, v]) => v.trim() !== '' && !picks.some((p) => p.key === k)).length;
  const bad = new Set(entered.filter(([, v]) => !Number.isFinite(Number(v))).map(([k]) => k));
  const sc = useMemo(() => scale(project), [project]);
  const everything = project.measured >= project.variants;
  const step = (n: 1 | 2 | 3) => (n === 1 ? 'done' : n === 2 ? (open || pending.length ? 'now' : 'done') : round.watch && round.watch.status !== 'waiting' ? 'done' : round.results.length ? 'now' : 'todo');

  async function save() {
    const ok = await act('results', 'results', { scores: Object.fromEntries(entered.map(([k, v]) => [k, Number(v)])) }, 'Results saved');
    if (ok) setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !entered.some(([e]) => e === k))));
  }
  const exportPicks = () => download(`${project.name}-round-${round.n}-picks.csv`, ['mutations,changes,guess,lower,upper,reason', ...picks.map((p) => `${p.key},${p.changes},${p.mean},${p.lower},${p.upper},"${p.reason}"`)].join('\n'));

  return (
    <div className="w-stack">
      <section className="w-panel" aria-labelledby="pick">
        <div className="w-sec-head"><h2 id="pick">Round {round.n}: {open ? 'test these next' : 'results'}</h2><button className="w-btn quiet small" onClick={exportPicks}>Export picks (CSV)</button></div>
        <ol className="w-steps" aria-label="Round progress">
          <li data-n="1" data-state={step(1)}><b>Suggested</b><span>{picks.length} variants</span></li>
          <li data-n="2" data-state={step(2)}><b>Results in</b><span>{round.results.length} of {picks.length}</span></li>
          <li data-n="3" data-state={step(3)}><b>Guesses checked</b><span>{round.watch && round.watch.status !== 'waiting' ? round.watch.label : `needs ${MIN_RESULTS} results`}</span></li>
        </ol>

        {open && (
          <div className="w-cmp">
            <Column title="Standard" rows={round.batch} other={round.safer} active={round.chosen === 'standard'} disabled={!!busy} onUse={() => act('safer', 'safer', { use: false })}
              note="Ranks by the guess plus the model's doubt, so it also tests variants the model knows little about." />
            <Column title="Conservative" rows={round.safer} other={round.batch} active={round.chosen === 'safer'} disabled={!!busy || !round.safer.length} onUse={() => act('safer', 'safer', { use: true })}
              note={`Ranks by the guess minus doubt and distance from measured variants, adds a bonus for variety, and skips variants with more than 4 changes. It is not a biological safety measure. In our tests it rarely beat standard scoring.${project.goal ? ` Goal in use: “${project.goal.text}”.` : ''}`} />
          </div>
        )}
        {open && round.safer.length > 0 && <p className="w-hint">{round.batch.filter((p) => !round.safer.some((q) => q.key === p.key)).length} of {round.batch.length} picks differ. Median range width: standard {fmt(median(round.batch.map(width)))}, conservative {fmt(median(round.safer.map(width)))}. A narrower range means the model is more sure of those variants.</p>}
        {hidden > 0 && <p className="w-hint">{hidden} entered {hidden === 1 ? 'value is' : 'values are'} kept for the other batch.</p>}

        <PickTable rows={picks} results={round.results} drafts={!project.simulate && pending.length ? drafts : null} edit={(k, v) => setDrafts((d) => ({ ...d, [k]: v }))} hot={hot} onHot={onHot} onSelect={onSelect} bad={bad} domain={sc} focus={focus} />
        {bad.size > 0 && <p className="w-error-line" role="alert">Results must be numbers. Check the highlighted rows.</p>}

        {everything ? (
          <div className="w-done"><h3>Every variant is measured.</h3><p>The best score is {fmt(project.best ?? 0)}. There is nothing left to pick.</p></div>
        ) : (
          <div className="w-actions">
            {project.simulate && open && <button className="w-btn" disabled={!!busy} onClick={() => act('reveal', 'reveal', undefined, 'Results revealed')}>{busy === 'reveal' ? <><span className="spin" />Measuring</> : 'Reveal results from the file'}</button>}
            {!project.simulate && pending.length > 0 && <button className="w-btn" disabled={!!busy || !entered.length || bad.size > 0} onClick={save}>{busy === 'results' ? <><span className="spin" />Saving</> : `Save ${entered.length} ${entered.length === 1 ? 'result' : 'results'}`}</button>}
            {!open && <button className={pending.length ? 'w-btn quiet' : 'w-btn'} disabled={!!busy} onClick={() => act('suggest', 'suggest', undefined, 'Next ten chosen')}>{busy === 'suggest' ? <><span className="spin" />Choosing</> : 'Suggest the next ten'}</button>}
            {!project.simulate && pending.length > 0 && <span className="w-hint">{open ? 'Enter the scores you have. Drafts are kept on this computer until you save.' : `${pending.length} without a result will go back to the pool if you continue.`}</span>}
          </div>
        )}
      </section>

      {project.rounds_detail.slice(0, -1).reverse().map((r) => (
        <details className="w-panel w-past" key={r.n}>
          <summary>Round {r.n} <span className="w-hint">{r.results.length} results{r.chosen === 'safer' ? ', conservative scoring' : ''}</span>{r.watch && <span className={`pill ${r.watch.status}`}>{r.watch.label}</span>}</summary>
          <PickTable rows={picksOf(r)} results={r.results} drafts={null} edit={() => {}} hot={hot} onHot={onHot} onSelect={onSelect} bad={new Set()} domain={sc} />
        </details>
      ))}
    </div>
  );
}
