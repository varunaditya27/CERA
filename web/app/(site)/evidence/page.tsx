import ScenePreset from '@/components/ScenePreset';
import data from '@/data/evidence.json';

type Finding = (typeof data.findings)[number];
const values = (f: Finding) => f.values as unknown as Record<string, number>;

function Chart({ f }: { f: Finding }) {
  const v = values(f);
  if (f.kind === 'split') {
    const total = v.better + v.same + v.worse;
    return (
      <div className="ev-stack">
        <div className="stack-bar go" role="img" aria-label={`${v.better} better, ${v.same} the same, ${v.worse} worse, out of ${total}`}>
          <i style={{ flex: v.better || 0.3, background: 'var(--chart)' }} /><i style={{ flex: v.same, background: 'var(--sage-2)' }} /><i style={{ flex: v.worse || 0.3, background: 'var(--vermilion)' }} />
        </div>
        <div className="ev-legend"><span>Better <b>{v.better}</b></span><span>Same <b>{v.same}</b></span><span>Worse <b>{v.worse}</b></span><span>of <b>{total}</b></span></div>
      </div>
    );
  }
  if (f.kind === 'pair') {
    const [a, b] = Object.entries(v);
    return <div className="ev-legend"><span>{a[0]} <b>{a[1].toFixed(2)}</b></span><span>{b[0]} <b>{b[1].toFixed(2)}</b></span></div>;
  }
  return (
    <div className="ev-bars">{Object.entries(v).map(([n, x]) => <div key={n}><b>{n}</b><span><i style={{ ['--w' as string]: x / 100 + 0.01, transform: 'scaleX(var(--w))', background: x > 50 ? 'var(--spruce)' : 'var(--vermilion)' }} /></span><em>{x}%</em></div>)}</div>
  );
}

const headline = data.findings[0];
const hv = values(headline);

const result = (f: Finding) => {
  const v = values(f);
  if (f.kind === 'split') return `${v.better} better, ${v.same} same, ${v.worse} worse`;
  if (f.kind === 'pair') return `${v.Before.toFixed(2)} to ${v.Now.toFixed(2)}`;
  return `${v['Imine reductase']}% on one protein, 0 to 12% on three`;
};

export default function Evidence() {
  return (
    <>
      <ScenePreset name="evidence" />
      <section className="chapter split ch-ink" data-tone="dark">
        <div>
          <p className="kicker" style={{ color: 'var(--chart)' }}>Evidence report</p>
          <h1 className="ch-title" data-split>What was tested, and what was not.</h1>
          <p className="ch-lead" data-rise>Numbers are copied from saved study records. All of them replay public lab data, and every result says whether it is exploratory.</p>
        </div>
        <div className="ev-headline" data-rise>
          <p className="ev-status">{headline.status}</p>
          <p className="big">{hv.better}<small> of {hv.better + hv.same + hv.worse}</small></p>
          <p className="ev-sentence">matched searches found a higher best score with {headline.title.split(', against ')[0].toLowerCase()} than a traditional ridge search. {hv.same} tied and {hv.worse} were lower.</p>
          <Chart f={headline} />
          <p className="ev-note">{headline.note}</p>
        </div>
      </section>

      <section className="chapter ch-sage" data-tone="light" style={{ alignContent: 'start' }}>
        <div className="wrap" style={{ padding: 0 }}>
          <p className="kicker"><b>{data.findings.length}</b>Results in full</p>
          <h2 className="ch-title" data-split style={{ fontSize: 'clamp(2.4rem, min(5vw, 8vh), 5rem)' }}>Every result, one line each.</h2>
          <div className="ev-rows" data-rise>
            {data.findings.map((f) => (
              <details key={f.id}>
                <summary><span className="t">{f.title}</span><span className="r">{result(f)}</span><span className="s">{f.status}</span></summary>
                <div className="ev-open">
                  <dl className="ev-meta"><div><dt>Metric</dt><dd>{f.metric}</dd></div><div><dt>Sample</dt><dd>{f.n}</dd></div><div><dt>Compared with</dt><dd>{f.baseline}</dd></div></dl>
                  <Chart f={f} />
                  <p>{f.note}</p>
                  <p className="ev-rec">Record: <code>{f.record}</code></p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="chapter split ch-cream" data-tone="light">
        <div>
          <p className="kicker" style={{ color: 'var(--vermilion)' }}>Limits</p>
          <h2 className="ch-title" data-split>What this does not show.</h2>
          <p className="ch-lead" data-rise>Reproduce any number with <code>make test</code> and the records in <code>output/</code>. The write-up is <code>docs/overview/status_and_results.md</code>.</p>
        </div>
        <div className="ev-limits" data-rise>
          <article><h3>Not yet tested</h3><ul>{data.missing.map((m) => <li key={m}>{m}</li>)}</ul></article>
          <article><h3>Read with care</h3><ul>{data.limits.map((m) => <li key={m}>{m}</li>)}</ul></article>
        </div>
      </section>
    </>
  );
}
