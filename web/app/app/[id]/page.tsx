'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, type Pick, type Point, type Project, type Result, type Round } from '@/lib/api';
import { fmt } from '@/lib/format';
import Pill from '@/components/work/Pill';
import ProjectMap from '@/components/work/ProjectMap';

function RangeBar({ row, lo, hi, result }: { row: Pick; lo: number; hi: number; result?: Result }) {
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo || 1)) * 100))}%`;
  const inside = result ? result.lower <= result.score && result.score <= result.upper : true;
  return (
    <div className="w-range" role="img" aria-label={`Likely range ${fmt(row.lower)} to ${fmt(row.upper)}${result ? `, measured ${fmt(result.score)}` : ''}`}>
      <i style={{ left: at(row.lower), width: `calc(${at(row.upper)} - ${at(row.lower)})` }} />
      <em style={{ left: at(row.mean) }} />
      {result && <b className={inside ? '' : 'miss'} style={{ left: at(result.score) }} />}
    </div>
  );
}

function table(rows: Pick[], results: Result[], drafts: Record<string, string> | null, edit: (key: string, value: string) => void) {
  const done = new Map(results.map((r) => [r.key, r]));
  const all = [...rows.flatMap((r) => [r.lower, r.upper]), ...results.map((r) => r.score)];
  const lo = Math.min(...all), hi = Math.max(...all);
  return (
    <div className="w-table-wrap" tabIndex={0} role="region" aria-label="Variants">
      <table className="w-table">
        <thead><tr><th>Variant</th><th className="r">Guess</th><th>Likely range</th><th className="r">Result</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const result = done.get(r.key);
            return (
              <tr key={r.key}>
                <td className="w-key">{r.key.replaceAll(':', ':\u200b')}<small>{r.changes} {r.changes === 1 ? 'change' : 'changes'}. {r.reason}</small></td>
                <td className="r">{fmt(r.mean)}</td>
                <td><RangeBar row={r} lo={lo} hi={hi} result={result} /></td>
                <td className="r">
                  {result ? fmt(result.score) : drafts ? (
                    <input className="w-input num" inputMode="decimal" aria-label={`Result for ${r.key}`} value={drafts[r.key] ?? ''} onChange={(e) => edit(r.key, e.target.value)} />
                  ) : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const p = await api<Project>(`/api/projects/${id}`);
      setProject(p);
      if (p.status === 'ready') setPoints(await api<Point[]>(`/api/projects/${id}/landscape`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (project?.status !== 'preparing') return;
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [project?.status, load]);

  async function act(name: string, path: string, body?: unknown) {
    setBusy(name);
    setError('');
    try {
      setProject(await api<Project>(`/api/projects/${id}/${path}`, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }));
      setDrafts({});
      setPoints(await api<Point[]>(`/api/projects/${id}/landscape`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }

  const round: Round | undefined = project?.rounds_detail.at(-1);
  const open = !!round && round.results.length === 0;
  const picks = round ? (round.chosen === 'safer' ? round.safer : round.batch) : [];
  const changed = useMemo(() => {
    if (!round) return 0;
    const standard = new Set(round.batch.map((r) => r.key));
    return round.safer.filter((r) => !standard.has(r.key)).length;
  }, [round]);
  const entered = Object.entries(drafts).filter(([, v]) => v.trim() !== '');
  const invalid = entered.some(([, v]) => !Number.isFinite(Number(v)));

  if (!project) return error ? <p className="w-err" role="alert">{error}</p> : <div className="w-skel" />;

  if (project.status === 'preparing') {
    return (
      <div className="w-wait">
        <span className="pulse" aria-hidden="true" />
        <h1>Reading {project.variants} sequences</h1>
        <p className="w-sub" role="status">This takes under a minute. CERA is describing each variant with a protein language model.</p>
      </div>
    );
  }

  if (project.status === 'failed') {
    return (
      <>
        <h1>{project.name}</h1>
        <p className="w-err" role="alert">{project.error}</p>
        <div className="w-actions"><Link className="w-btn quiet" href="/app">Back to projects</Link></div>
      </>
    );
  }

  const verdict = project.watch;
  return (
    <>
      <div className="w-head">
        <div>
          <p className="w-sub"><Link className="inline" href="/app">Projects</Link>{project.simulate ? ' / Example with hidden scores' : ''}</p>
          <h1>{project.name}</h1>
        </div>
        <div className="w-stats">
          <div className="w-stat"><b>{project.measured}</b><span>of {project.variants} measured</span></div>
          <div className="w-stat"><b>{project.best !== null ? fmt(project.best) : '–'}</b><span>best score</span></div>
          <div className="w-stat"><b>{project.rounds}</b><span>{project.rounds === 1 ? 'round' : 'rounds'}</span></div>
        </div>
      </div>
      {error && <p className="w-err" role="alert">{error}</p>}

      <div className="w-cols">
        <div style={{ display: 'grid', gap: '1.5rem', minWidth: 0 }}>
          {round && (
            <section className="w-card" aria-labelledby="pick">
              <div className="w-head">
                <h2 id="pick">Round {round.n}: {open ? 'next ten to test' : 'results'}</h2>
                {open && (
                  <div className="w-seg" role="group" aria-label="Scoring">
                    <button aria-pressed={round.chosen === 'standard'} disabled={!!busy} onClick={() => act('safer', 'safer', { use: false })}>Standard</button>
                    <button aria-pressed={round.chosen === 'safer'} disabled={!!busy || !round.safer.length} onClick={() => act('safer', 'safer', { use: true })}>Try safer scoring</button>
                  </div>
                )}
              </div>
              {open && (
                <p className="w-hint">
                  {round.chosen === 'standard'
                    ? 'Standard scoring ranks by the guess plus the model\'s doubt, so it also tests variants it knows little about.'
                    : `Safer scoring avoids doubtful guesses and variants far from the ones you measured. ${changed} of ${round.safer.length} picks differ from standard. In our tests it rarely beat standard scoring.${project.goal ? ` It follows your goal: "${project.goal.text}".` : ''}`}
                </p>
              )}
              {table(picks, round.results, open && !project.simulate ? drafts : null, (k, v) => setDrafts((d) => ({ ...d, [k]: v })))}
              <div className="w-actions">
                {open && project.simulate && <button className="w-btn" disabled={!!busy} onClick={() => act('reveal', 'reveal')}>{busy === 'reveal' ? 'Measuring…' : 'Reveal results from the file'}</button>}
                {open && !project.simulate && (
                  <button className="w-btn" disabled={!!busy || !entered.length || invalid} onClick={() => act('results', 'results', { scores: Object.fromEntries(entered.map(([k, v]) => [k, Number(v)])) })}>
                    {busy === 'results' ? 'Saving…' : `Save ${entered.length || ''} ${entered.length === 1 ? 'result' : 'results'}`}
                  </button>
                )}
                {!open && <button className="w-btn" disabled={!!busy || project.measured >= project.variants} onClick={() => act('suggest', 'suggest')}>{busy === 'suggest' ? 'Choosing…' : 'Suggest the next ten'}</button>}
                {open && !project.simulate && <span className="w-hint">Enter the scores you measured. You can leave some blank.</span>}
              </div>
            </section>
          )}

          {project.rounds_detail.slice(0, -1).reverse().map((r) => (
            <details className="w-card w-details" key={r.n}>
              <summary>Round {r.n}: {r.results.length} results{r.watch ? `, ${r.watch.label.toLowerCase()}` : ''}</summary>
              {table(r.chosen === 'safer' ? r.safer : r.batch, r.results, null, () => {})}
            </details>
          ))}
        </div>

        <aside className="w-side">
          <section className="w-card white" aria-labelledby="watch">
            <h2 id="watch">Watch</h2>
            {!verdict ? <p className="w-sub">Add results for a round and CERA will check its guesses.</p> : (
              <div className="w-verdict">
                <span className={`pill ${verdict.status}`}>{verdict.label}</span>
                <p>{verdict.reason}</p>
                <p className="w-hint">Round {verdict.round}. An estimate from {verdict.n} results, not a guarantee.</p>
              </div>
            )}
            {project.rounds_detail.some((r) => r.watch) && (
              <ul className="w-rounds">
                {[...project.rounds_detail].reverse().filter((r) => r.watch).map((r) => (
                  <li key={r.n}>
                    <b>Round {r.n}</b>
                    <span className={`pill ${r.watch!.status}`}>{r.watch!.label}</span>
                    <span>{r.watch!.coverage !== undefined ? `${Math.round(r.watch!.coverage * r.watch!.n)} of ${r.watch!.n} inside range` : `${r.watch!.n} results`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="w-card deep" aria-labelledby="map">
            <h2 id="map">Map of variants</h2>
            <ProjectMap points={points} />
            <div className="w-legend">
              <span><i style={{ background: '#f6fbf3' }} />Measured</span>
              <span><i style={{ background: '#c9f45c' }} />Suggested, with likely range</span>
              <span><i style={{ background: '#5cb8ff' }} />Not measured, larger means more doubt</span>
              <span><i style={{ background: '#ffc94a' }} />Best so far</span>
            </div>
            <p className="w-hint">Height is the guess or the measured score. Drag to turn, scroll to zoom.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
