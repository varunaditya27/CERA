'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, plain, type Run, type Review } from '@/lib/api';
import { setScene } from '@/lib/scene';
import ScenePreset from '@/components/ScenePreset';
import Count from '@/components/Count';
import Guide from '@/components/Guide';
import Band from '@/components/Band';
import Takeaway from '@/components/Takeaway';
import Term from '@/components/Term';
import { CurveChart, Scatter } from '@/components/Charts';

const DATASETS = [
  ['amylase', 'Alpha amylase'], ['ired', 'Imine reductase'], ['hydro-P06241', 'Hydrophobic core P06241'],
  ['hydro-P01053', 'Hydrophobic core P01053'], ['hydro-P0A9X9', 'Hydrophobic core P0A9X9'],
] as const;
const predictors: Record<string, string> = { ridge: 'Ridge model', augmented: 'Language model', mixed: 'Mixed model' };
const name = (id?: string) => DATASETS.find((d) => d[0] === id)?.[1] ?? id ?? '';

type Pair = { key: string; fixed: Run; repair: Run };

function pairsOf(runs: Run[]): Pair[] {
  const done = runs.filter((r) => r.status === 'completed');
  const out: Pair[] = [];
  for (const r of done.filter((x) => x.repair)) {
    const f = done.find((x) => !x.repair && x.dataset === r.dataset && x.seed === r.seed && x.predictor === r.predictor && x.goal_id === r.goal_id);
    if (f) out.push({ key: `${f.id}${r.id}`, fixed: f, repair: r });
  }
  return out;
}

function verdict(f: Run, r: Run) {
  const fb = f.best_observed ?? 0, rb = r.best_observed ?? 0;
  const ft = f.new_measurements ?? 0, rt = r.new_measurements ?? 0;
  const saved = ft - rt;
  const stopped = r.stop_reason === 'failed_repairs';
  if (Math.abs(fb - rb) < 1e-6) {
    return saved > 0
      ? { head: `Same best result, ${saved} fewer lab tests.`, body: `Both searches found a variant scoring ${fb.toFixed(2)}. The repaired search stopped after ${rt} tests because none of its fixes passed all four checks.` }
      : { head: 'Both searches found the same best variant.', body: `Each scored ${fb.toFixed(2)}. Repairing the scoring rule changed nothing here.` };
  }
  if (rb > fb) return { head: 'The repaired search found a better variant.', body: `It scored ${rb.toFixed(2)} against ${fb.toFixed(2)}${saved > 0 ? `, using ${saved} fewer lab tests` : ''}.` };
  return { head: 'The repaired search did worse here.', body: `It scored ${rb.toFixed(2)} against ${fb.toFixed(2)}${stopped ? `, because it stopped after ${rt} of ${ft} tests` : ''}.` };
}

function Kpis({ run, review, tone }: { run: Run; review: Review; tone: string }) {
  const held = run.range_count ? ((run.covered ?? 0) / run.range_count) * 100 : 0;
  return (
    <div className="stack-s">
      <p className="label"><span style={{ color: tone }}>●</span> {run.repair ? <Term k="repaired">Repaired reward</Term> : <Term k="fixed">Fixed reward</Term>}</p>
      <div className="kpis">
        <div className="kpi"><span className="v"><Count to={run.best_observed ?? 0} decimals={2} /></span><span className="t">best score found (best possible {review.pool_best.toFixed(2)})</span></div>
        <div className="kpi"><span className="v"><Count to={run.new_measurements ?? 0} /></span><span className="t"><Term k="test">lab tests</Term> used</span></div>
        <div className="kpi"><span className="v"><Count to={held} suffix="%" /></span><span className="t"><Term k="held">guesses that held</Term></span></div>
        <div className="kpi"><span className="v"><Count to={run.accepted_repairs ?? 0} /></span><span className="t">fixes accepted</span></div>
      </div>
      <p className="soft">{plain.stop[run.stop_reason ?? ''] ?? run.stop_reason}</p>
      {run.gemini && <p className="soft">Gemini advised {run.provider_attempts} times. {run.provider_fallbacks} fell back to the local rules.</p>}
    </div>
  );
}

export default function Search() {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [pairKey, setPairKey] = useState('');
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [loading, setLoading] = useState(false);
  const [round, setRound] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<'repair' | 'fixed'>('repair');
  const [error, setError] = useState('');
  const [form, setForm] = useState({ dataset: 'amylase', seed: 7, predictor: 'ridge', gemini: false });
  const [working, setWorking] = useState('');
  const [goal, setGoal] = useState<{ id: string; sha: string } | null>(null);
  const cache = useRef<Record<string, Review>>({});

  const refresh = useCallback(async (select?: string) => {
    try {
      const list = await api<Run[]>('/api/experiments');
      setRuns(list);
      const p = pairsOf(list);
      setPairKey((k) => select ?? (k || p[0]?.key || ''));
    } catch (e) { setError((e as Error).message); setRuns([]); }
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('goal') && q.get('sha')) setGoal({ id: q.get('goal')!, sha: q.get('sha')! });
    refresh();
  }, [refresh]);

  const pairs = useMemo(() => pairsOf(runs ?? []), [runs]);
  const pair = pairs.find((p) => p.key === pairKey);

  useEffect(() => {
    if (!pair) return;
    let live = true;
    setLoading(true); setPlaying(false);
    Promise.all([pair.fixed.id, pair.repair.id].map(async (id) => {
      cache.current[id] ??= await api<Review>(`/api/experiments/run/${id}/review`);
      return cache.current[id];
    })).then(() => {
      if (live) {
        setReviews({ ...cache.current });
        setRound(Math.max(cache.current[pair.fixed.id].batches.length, cache.current[pair.repair.id].batches.length));
        setLoading(false);
      }
    }).catch((e: Error) => { if (live) { setError(e.message); setLoading(false); } });
    return () => { live = false; };
  }, [pair]);

  const rf = pair && reviews[pair.fixed.id], rr = pair && reviews[pair.repair.id];
  const rounds = Math.max(rf?.batches.length ?? 0, rr?.batches.length ?? 0);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setRound((r) => { if (r >= rounds) { setPlaying(false); return r; } return r + 1; }), 900);
    return () => clearInterval(id);
  }, [playing, rounds]);

  const shown = view === 'repair' ? rr : rf;
  const measurements = useMemo(() => shown?.batches.slice(0, round).flatMap((b) => b.measurements) ?? [], [shown, round]);
  const spent = round * 10;
  const missed = measurements.filter((m) => m.score < m.lower || m.score > m.upper).length;

  useEffect(() => {
    setScene({ drift: measurements.length ? Math.min(1, (missed / measurements.length) * 2.5) : 0, rough: 0.2, amp: 1.1 });
  }, [measurements, missed]);

  async function runNew() {
    setError('');
    const base = { seed: form.seed, predictor: form.predictor, gemini: false, ...(goal ? { goal_id: goal.id, goal_sha256: goal.sha } : {}) };
    try {
      setWorking('Running the search with a fixed reward…');
      await api(`/api/experiments/${form.dataset}`, { method: 'POST', body: JSON.stringify({ ...base, repair: false, stop_early: true }) });
      setWorking('Running the search with a repaired reward…');
      await api(`/api/experiments/${form.dataset}`, { method: 'POST', body: JSON.stringify({ ...base, repair: true, stop_early: true, gemini: form.gemini }) });
      const list = await api<Run[]>('/api/experiments');
      setRuns(list);
      const fresh = pairsOf(list).find((p) => p.repair.seed === form.seed && p.repair.dataset === form.dataset && p.repair.predictor === form.predictor);
      if (fresh) setPairKey(fresh.key);
    } catch (e) { setError((e as Error).message); } finally { setWorking(''); }
  }

  const v = pair ? verdict(pair.fixed, pair.repair) : null;

  return (
    <>
      <ScenePreset name="search" />
      <section className="stage page-head" data-tone="dark">
        <h1 className="display t-hero" data-split>Watch the reward drift.</h1>
        <div className="row">
          <p className="lead" data-rise data-delay="0.5">Two searches hunt for the best protein, starting from the same variants. One never changes how it scores picks. The other checks its scoring every round.</p>
        </div>
      </section>

      <Band title="Choose a comparison" intro="Each card is one saved pair of searches that started from the same variants.">
        <Guide steps={[['Pick a comparison', 'Choose any card below.'], ['Read the result', 'A sentence says which search did better.'], ['Replay it', 'Step through the rounds to see where guesses went wrong.']]} />
        {error && <p className="err" role="alert">{error}</p>}
        {!runs && <div className="picker-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton" style={{ height: 84 }} />)}</div>}
        {runs && !pairs.length && <p className="empty">No saved comparisons. Run one at the bottom of the page.</p>}
        <div className="picker-grid">
          {pairs.slice(0, 12).map((p, i) => (
            <button key={p.key} className="run-card enter" style={{ ['--i' as string]: i }} aria-pressed={p.key === pairKey} onClick={() => setPairKey(p.key)}>
              <b>{name(p.repair.dataset)}</b>
              <span>{predictors[p.repair.predictor ?? ''] ?? p.repair.predictor} · start {p.repair.seed}{p.repair.stop_early ? '' : ' · runs to the end'}</span>
            </button>
          ))}
        </div>
      </Band>

      {loading && <Band tone="dark"><div className="working"><i className="pulse" /><p className="display t-m">Loading the saved searches…</p></div></Band>}

      {pair && rf && rr && !loading && v && (
        <>
          <Band tone="dark" title="The result" intro="Both searches had the same lab-test budget. This is how each one ended.">
            <Takeaway head={v.head} body={v.body} />
            <div className="grid-2 even">
              <Kpis run={pair.fixed} review={rf} tone="var(--porcelain)" />
              <Kpis run={pair.repair} review={rr} tone="var(--chart)" />
            </div>
          </Band>

          <Band title="How the best score grew" intro="Each lab test can reveal a better variant. The dashed line is the best one that exists in the data.">
            <div className="panel dark stack">
              <div className="between">
                <p className="label">Best score found so far</p>
                <div className="legend"><span><i style={{ background: 'var(--porcelain)' }} />Fixed reward</span><span><i style={{ background: 'var(--chart)' }} />Repaired reward</span></div>
              </div>
              <CurveChart id={pair.key} poolBest={rr.pool_best} upto={spent}
                series={[
                  { name: 'Fixed', color: 'var(--porcelain)', points: rf.curve.map((c) => [c.new_measurements, c.best_observed]) },
                  { name: 'Repair', color: 'var(--chart)', points: rr.curve.map((c) => [c.new_measurements, c.best_observed]) },
                ]} />
              <p className="soft">Along the bottom: lab tests used. A line that stops early means that search ended.</p>
            </div>
          </Band>

          <Band tone="sage" title="Where the guesses went wrong" intro="Every dot is one variant the search tested. A good model puts the dots on the dashed line.">
            <div className="grid-2">
              <div className="panel dark stack">
                <div className="between">
                  <p className="label">Model’s guess against real result</p>
                  <div className="cluster">
                    <button className="chip" aria-pressed={view === 'fixed'} onClick={() => setView('fixed')}>Fixed search</button>
                    <button className="chip" aria-pressed={view === 'repair'} onClick={() => setView('repair')}>Repaired search</button>
                  </div>
                </div>
                <Scatter key={`${pair.key}${view}`} rows={measurements} />
                <div className="legend"><span><i style={{ background: 'var(--chart)' }} />Real result inside the guessed range</span><span><i style={{ background: 'var(--coral)' }} />Outside it: a <Term k="counterexample">counterexample</Term></span></div>
              </div>
              <div className="panel stack">
                <p className="label">Round {round} of {rounds}</p>
                <input className="slider" type="range" min={1} max={rounds} value={round} aria-label="Round" onChange={(e) => { setPlaying(false); setRound(Number(e.target.value)); }} />
                <div className="btn-row">
                  <button className="btn" onClick={() => { if (round >= rounds) setRound(1); setPlaying((p) => !p); }}>{playing ? 'Pause' : 'Replay the search'} <span className="arrow">{playing ? '❚❚' : '▶'}</span></button>
                </div>
                <p className="display t-m">{missed} of {measurements.length} missed.</p>
                <p className="soft">That many real results fell outside the model’s guessed range so far. The terrain behind the page turns coral as misses pile up.</p>
              </div>
            </div>
          </Band>

          <Band title="What the audit did, round by round" intro="After each round the audit looks for warning signs, and tries a fix when it finds one.">
            <div className="ledger" key={pair.key}>
              {rr.batches.slice(0, round).map((b, i) => {
                const hits = b.warnings.filter((w) => w.status === 'triggered');
                return (
                  <article className="round enter" style={{ ['--i' as string]: i % 6 }} key={b.round}>
                    <h3>Round {b.round}</h3>
                    <div className="stack-s">
                      <div className="tags">
                        {hits.length ? hits.map((w) => <span className="tag" key={w.type}>{plain.warnings[w.type] ?? w.type}</span>) : <span className="tag quiet">No warnings</span>}
                      </div>
                      {b.repairs.map((r, j) => (
                        <div className="attempt" key={j}>
                          <span><span className={`tag ${r.status === 'accepted' ? 'ok' : 'quiet'}`}>{r.status === 'accepted' ? 'Fix accepted' : 'Fix rejected'}</span> for “{plain.warnings[r.warning] ?? r.warning}”</span>
                          {r.attempts.length > 0 && (
                            <details className="more">
                              <summary>Why {r.status === 'accepted' ? 'it passed' : 'it failed'}</summary>
                              <div className="stack-s">
                                <span>Tried {plain.terms[r.attempts[0].term] ?? r.attempts[0].term} at {r.attempts.map((a) => a.proposed_weight).join(', ')}</span>
                                <div className="checks">
                                  {Object.keys(r.attempts[0].checks).map((c) => {
                                    const passed = r.attempts.filter((a) => a.checks[c]).length;
                                    return <span key={c} className={passed === r.attempts.length ? 'pass' : 'fail'}>{plain.checks[c] ?? c}{passed === r.attempts.length ? '' : ` (failed ${r.attempts.length - passed} of ${r.attempts.length} tries)`}</span>;
                                  })}
                                </div>
                              </div>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </Band>
        </>
      )}

      <Band tone="dark" title="Run your own comparison" intro="Pick a protein and a model, and the app runs both searches for you.">
        {goal && <p><span className="chip" style={{ background: 'var(--chart)', color: 'var(--ink)' }}>Using your saved goal</span></p>}
        <div className="grid-2 fields">
          <label className="field"><span className="label">Protein</span>
            <select className="input" value={form.dataset} onChange={(e) => setForm({ ...form, dataset: e.target.value, predictor: e.target.value !== 'amylase' && form.predictor === 'mixed' ? 'ridge' : form.predictor })}>
              {DATASETS.map(([v2, l]) => <option key={v2} value={v2}>{l}</option>)}</select></label>
          <label className="field"><span className="label">Model used for guessing</span>
            <select className="input" value={form.predictor} onChange={(e) => setForm({ ...form, predictor: e.target.value })}>
              <option value="ridge">Ridge model (simple, fast)</option><option value="augmented">Language model (uses a protein AI)</option>
              <option value="mixed" disabled={form.dataset !== 'amylase'}>Mixed model (amylase only)</option></select></label>
          <label className="field"><span className="label"><Term k="start">Starting number</Term></span>
            <input className="input" type="number" min={0} value={form.seed} onChange={(e) => setForm({ ...form, seed: Math.max(0, Math.floor(Number(e.target.value))) })} /></label>
        </div>
        <label className="cluster check"><input type="checkbox" checked={form.gemini} onChange={(e) => setForm({ ...form, gemini: e.target.checked })} /> Let Google’s Gemini AI choose which fix to try <span className="soft">(sent to Google, may bill)</span></label>
        {working ? <div className="cluster"><i className="pulse" /><p>{working} This can take minutes.</p></div>
          : <div className="btn-row"><button className="btn" onClick={runNew}>Run both searches <span className="arrow">→</span></button></div>}
      </Band>
    </>
  );
}
