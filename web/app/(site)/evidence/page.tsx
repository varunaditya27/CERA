import ScenePreset from '@/components/ScenePreset';
import Band from '@/components/Band';
import { glossary } from '@/lib/glossary';

const tally = [
  { label: 'Better variant found', n: 32, kind: '' },
  { label: 'Same', n: 16, kind: 'mute' },
  { label: 'Worse', n: 2, kind: 'warn' },
];

const findings = [
  { h: 'Picking with doubt found better variants.', p: 'Pick ranks candidates by guess plus doubt. In 50 matched searches it found a higher best score than a traditional ridge search 32 times, the same 16 times and a lower one twice. Against the previous default it was higher 19 times, the same 23 and lower 8. The gains are on imine reductase and one hydrophobic-core protein. On alpha amylase the older rule did better. The design was chosen on the same proteins, so this is not a held-out test.' },
  { h: 'Protein-language features rank better.', p: 'Adding features from a protein language model raised how well the model ranks unseen variants from 0.40 to 0.56 (1 is perfect), with 96 labelled variants across six proteins. Exploratory.' },
  { h: 'Guesses fail when the data shifts.', p: 'On imine reductase the older model\'s ranges held for a median 90% of results. On three hydrophobic-core proteins they held for 0%, 11.7% and 10.6%. This is the failure Watch looks for.' },
  { h: 'Automatic repair rarely helped.', p: 'Across 360 runs on four proteins, repaired scoring found a higher best score in 0 of 40 paired starts, tied in 35 and did worse in 5. Most of the difference came from stopping early. This is why safer scoring is an option you choose, not the default.' },
  { h: 'What is still missing.', p: 'Lab validation of the Watch verdicts, a clean estimate of what repair adds, and a test on data that shifts over a real sequence of experiments.' },
];

const limits = [
  'Every result here replays public lab measurements. No new experiments were run.',
  'Watch needs at least 5 results in a round. It calls a round Trusted when 75% or more of results land inside the likely range and the order of guesses roughly matches, Drifting from 50%, and Don\'t rely on it below that. These cut-offs are our choice and are not validated against a real lab.',
  'Likely ranges assume the model is roughly right. When results come from a very different region of protein space, they can be too narrow.',
  'Everything runs on one computer with no login. Goal text, if you use it, is sent to Google Gemini.',
];

export default function Evidence() {
  return (
    <>
      <ScenePreset name="evidence" />
      <section className="stage page-head" data-tone="dark">
        <h1 className="display t-hero" data-split>Check the numbers.</h1>
        <div className="row"><p className="lead" data-rise data-delay="0.5">Each figure comes from a saved record in the repository. These are replays of public data.</p></div>
      </section>

      <Band tone="dark" title="Pick against the traditional search">
        <div className="panel dark stack" data-rise>
          <p className="label soft">50 matched searches, best variant found</p>
          {tally.map((t) => (
            <div key={t.label} className="tally-row">
              <span>{t.label}</span>
              <div className={`bar ${t.kind}`}><i style={{ ['--w' as string]: t.n / 50 }} /></div>
              <b className="num">{t.n}</b>
            </div>
          ))}
        </div>
      </Band>

      <Band tone="sage" title="What the tests found" intro="From the project status document, 22 November 2026.">
        <div className="findings">
          {findings.map((f) => (
            <article className="finding" key={f.h} data-rise><h3>{f.h}</h3><p className="lead">{f.p}</p></article>
          ))}
        </div>
      </Band>

      <Band title="Limits">
        <ul className="limits" data-rise-group>{limits.map((l) => <li key={l}>{l}</li>)}</ul>
      </Band>

      <Band tone="sage" title="Check it yourself">
        <div className="explain" data-rise-group>
          <div><h3>Read the records</h3><p>Saved runs live in <code>output/</code>. The full write-up is <code>docs/overview/status_and_results.md</code>.</p></div>
          <div><h3>Run the tests</h3><p>From the repository root: <code>PYTHONPATH=backend:. python3 -m unittest discover -s backend/tests -t backend</code></p></div>
          <div><h3>Try your own data</h3><p>Upload a file in the app and watch the verdicts after each round.</p></div>
        </div>
      </Band>

      <Band id="words" title="Words used here">
        <dl className="words" data-rise>
          {Object.values(glossary).map(([term, def]) => (<div key={term}><dt>{term}</dt><dd>{def}</dd></div>))}
        </dl>
      </Band>
    </>
  );
}
