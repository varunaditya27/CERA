'use client';

import { useEffect, useState } from 'react';
import { api, plain, type Audit, type Dataset, type Mixed, type Run } from '@/lib/api';
import { glossary } from '@/lib/glossary';
import ScenePreset from '@/components/ScenePreset';
import Count from '@/components/Count';
import Band from '@/components/Band';
import Takeaway from '@/components/Takeaway';
import Term from '@/components/Term';

const findings = [
  { h: 'Repairs rarely beat the plain search.', p: 'Across four proteins and 40 head-to-head starts, the repaired search found a better variant 0 times, tied 35 times and did worse 5 times. It stopped early after failed checks in 35 runs.' },
  { h: 'Most of the effect is stopping early.', p: 'On the hydrophobic-core proteins the repaired search used 1,130 lab tests against 3,000 for the plain one. Given the same number of tests, the two tied in all 30 comparisons.' },
  { h: 'A better model helped more.', p: 'Adding protein-AI features raised how well the model ranked unseen variants from 0.40 to 0.56 (a score where 1 is perfect), across six proteins. Exploratory.' },
  { h: 'What is still missing.', p: 'Independent lab validation of the warnings, a clean estimate of how much repair really helps, and a test on data that shifts between training and testing.' },
];

function RunAudit({ id }: { id: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'bad'>('idle');
  const [msg, setMsg] = useState('');
  async function check() {
    setState('busy');
    try {
      const a = await api<Audit>(`/api/experiments/run/${id}/audit`);
      setMsg(`${a.selections_checked} picks and ${a.repair_replays_checked} fixes re-checked`); setState('ok');
    } catch (e) { setMsg((e as Error).message); setState('bad'); }
  }
  if (state === 'ok') return <span className="audit-ok">✓ {msg}</span>;
  if (state === 'bad') return <span className="err" title={msg}>Could not verify</span>;
  return <button className="chip" onClick={check} disabled={state === 'busy'}>{state === 'busy' ? 'Checking…' : 'Verify'}</button>;
}

export default function Evidence() {
  const [mixed, setMixed] = useState<Mixed | null>(null);
  const [sets, setSets] = useState<Dataset[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [shown, setShown] = useState(false);
  const [down, setDown] = useState(false);

  useEffect(() => {
    api<Mixed>('/api/results/mixed-search').then(setMixed).catch(() => setDown(true));
    api<Dataset[]>('/api/datasets').then(setSets).catch(() => setDown(true));
    api<Run[]>('/api/experiments').then((r) => setRuns(r.filter((x) => x.status === 'completed'))).catch(() => {});
    const t = setTimeout(() => setShown(true), 400);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <ScenePreset name="evidence" />
      <section className="stage page-head" data-tone="dark">
        <h1 className="display t-hero" data-split>Check the numbers.</h1>
        <div className="row"><p className="lead" data-rise data-delay="0.5">Every figure comes from a saved record you can re-verify yourself.</p></div>
      </section>

      {down && <Band><p className="err" role="alert">Live figures need the API on port 8000.</p></Band>}

      <Band tone="dark" title="The honest summary">
        <Takeaway head="Fixing the scoring rule mostly ties the plain search." body="It often just stops the search early. A better model helped more than a repair did." />
      </Band>

      <Band title="Which model’s guesses hold up?" intro="The share of real lab results that landed inside the model’s guessed range, over 10 head-to-head searches. Higher is more trustworthy.">
        <div className="versus">
          {(['mixed', 'ridge'] as const).map((k) => {
            const m = mixed?.methods[k];
            const pct = m ? (m.covered / m.measured) * 100 : 0;
            return (
              <div className="panel dark stack" key={k} data-rise>
                <p className="label soft"><Term k={k}>{k === 'mixed' ? 'Mixed model' : 'Ridge model'}</Term></p>
                {!m ? <div className="skeleton" style={{ height: 200 }} /> : (
                  <>
                    <div className="duel-big"><Count to={pct} decimals={1} suffix="%" /></div>
                    <div className={`bar ${k === 'ridge' ? 'mute' : ''}`}><i style={{ ['--w' as string]: shown ? pct / 100 : 0 }} /></div>
                    <p className="note">{m.covered} of {m.measured} guesses held. About {m.mean_seconds.toFixed(1)} seconds per search.</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {mixed && <p className="note soft">Best variant found: mixed model better {mixed.mixed_higher} times, tied {mixed.ties}, worse {mixed.ridge_higher}, out of {mixed.pairs}.</p>}
      </Band>

      <Band tone="sage" title="What the project found" intro="Summarised from the project status document, 22 November 2026. Exploratory results.">
        <div className="findings">
          {findings.map((f, i) => (
            <article className="finding" key={i} data-rise><h3>{f.h}</h3><p className="lead">{f.p}</p></article>
          ))}
        </div>
      </Band>

      <Band title="The proteins" intro="Five real datasets from public benchmarks. Each variant is one protein with a few letters changed.">
        <div className="table-wrap" data-rise>
          <table>
            <thead><tr><th>Protein</th><th>Source</th><th>Used for</th><th>What is hard about it</th><th className="r">Variants</th></tr></thead>
            <tbody>{sets.map((d) => <tr key={d.id}><td>{d.name}</td><td>{d.source}</td><td>{d.purpose}</td><td>{d.note}</td><td className="r">{d.variants?.toLocaleString('en-US') ?? 'Not on disk'}</td></tr>)}</tbody>
          </table>
        </div>
      </Band>

      <Band tone="sage" title="Every saved run" intro={<>Press <Term k="audit">Verify</Term> and the page rebuilds each pick and fix from the saved record to confirm it matches.</>}>
        <div className="table-wrap" data-rise>
          <table>
            <thead><tr><th>Protein</th><th>Start</th><th>Search</th><th className="r">Lab tests</th><th className="r">Best score</th><th className="r">Guesses held</th><th>Why it ended</th><th>Check</th></tr></thead>
            <tbody>
              {runs.slice(0, 20).map((r) => (
                <tr key={r.id}>
                  <td>{r.dataset}</td><td className="num">{r.seed}</td><td>{r.repair ? 'Repaired' : 'Fixed'}</td>
                  <td className="r">{r.new_measurements}</td><td className="r">{r.best_observed?.toFixed(2)}</td>
                  <td className="r">{r.range_count ? Math.round(((r.covered ?? 0) / r.range_count) * 100) : 0}%</td>
                  <td>{plain.stop[r.stop_reason ?? ''] ?? r.stop_reason}</td><td><RunAudit id={r.id} /></td>
                </tr>
              ))}
              {!runs.length && <tr><td colSpan={8}>No completed runs on disk.</td></tr>}
            </tbody>
          </table>
        </div>
      </Band>

      <Band id="words" title="Words used here" intro="Every underlined term in the app, in plain language.">
        <dl className="words" data-rise>
          {Object.values(glossary).map(([term, def]) => (<div key={term}><dt>{term}</dt><dd>{def}</dd></div>))}
        </dl>
      </Band>
    </>
  );
}
