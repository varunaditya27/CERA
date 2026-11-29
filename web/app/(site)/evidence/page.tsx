import ScenePreset from '@/components/ScenePreset';
import InView from '@/components/InView';
import { glossary } from '@/lib/glossary';
import data from '@/data/evidence.json';

type Finding = (typeof data.findings)[number];

function Chart({ f }: { f: Finding }) {
  const v = f.values as unknown as Record<string, number>;
  if (f.kind === 'split') {
    const total = v.better + v.same + v.worse;
    return (
      <div className="ev-stack">
        <div className="stack-bar" role="img" aria-label={`${v.better} better, ${v.same} the same, ${v.worse} worse, out of ${total}`}>
          <i style={{ flex: v.better || 0.3, background: 'var(--chart)' }} /><i style={{ flex: v.same, background: 'var(--sage-2)' }} /><i style={{ flex: v.worse || 0.3, background: 'var(--vermilion)' }} />
        </div>
        <div className="ev-legend"><span>Better <b>{v.better}</b></span><span>Same <b>{v.same}</b></span><span>Worse <b>{v.worse}</b></span><span>of <b>{total}</b></span></div>
      </div>
    );
  }
  if (f.kind === 'pair') {
    const [a, b] = Object.entries(v);
    return (
      <div>
        <div className="ev-dumb" role="img" aria-label={`${a[0]} ${a[1]}, ${b[0]} ${b[1]}`}><span className="rail" /><span className="link" style={{ left: `${a[1] * 100}%`, width: `${(b[1] - a[1]) * 100}%` }} /><i style={{ left: `${a[1] * 100}%`, background: 'var(--sage-2)' }} /><i style={{ left: `${b[1] * 100}%`, background: 'var(--chart)' }} /></div>
        <div className="ev-legend"><span>{a[0]} <b>{a[1].toFixed(2)}</b></span><span>{b[0]} <b>{b[1].toFixed(2)}</b></span></div>
      </div>
    );
  }
  return (
    <div className="ev-bars">{Object.entries(v).map(([n, x]) => <div key={n}><b>{n}</b><span><i style={{ ['--w' as string]: x / 100 + 0.01, background: x > 50 ? 'var(--spruce)' : 'var(--vermilion)' }} /></span><em>{x}%</em></div>)}</div>
  );
}

export default function Evidence() {
  return (
    <>
      <ScenePreset name="evidence" />
      <section className="stage page-head" data-tone="dark">
        <span className="eyebrow" style={{ color: 'var(--chart)' }}>Evidence report</span>
        <h1 className="display t-hero" data-split style={{ fontSize: 'clamp(2.6rem, 6vw, 5.5rem)' }}>What was tested, and what was not.</h1>
        <div className="row"><p className="lead" data-rise data-delay="0.5">Numbers are copied from saved study records. All of them replay public data, and each says whether it is exploratory.</p></div>
      </section>

      <section className="sheet ev-sage" data-tone="light">
        <div className="wrap">
          <div className="sec-head">
            <h2 className="display t-l" data-split>Summary</h2>
            <p className="w-hint" style={{ color: 'var(--muted)' }}>Data file <code>web/data/evidence.json</code>, updated {data.updated} from <code>{data.source}</code>.</p>
          </div>
          <div className="ev-table-wrap" tabIndex={0} role="region" aria-label="Summary of results">
            <table className="ev-table">
              <thead><tr><th>Finding</th><th>Metric</th><th>Sample</th><th>Status</th></tr></thead>
              <tbody>{data.findings.map((f) => <tr key={f.id}><td><a href={`#${f.id}`}>{f.title}</a></td><td>{f.metric}</td><td>{f.n}</td><td>{f.status}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="sheet ev-dark" data-tone="dark">
        <div className="wrap">
          <div className="sec-head"><h2 className="display t-l" data-split>Results</h2></div>
          <div className="ev-report">
            {data.findings.map((f) => (
              <InView className="ev-entry" key={f.id} as="article">
                <div id={f.id} className="ev-entry-head"><h3>{f.title}</h3><span className="ev-status">{f.status}</span></div>
                <dl className="ev-meta"><div><dt>Metric</dt><dd>{f.metric}</dd></div><div><dt>Sample</dt><dd>{f.n}</dd></div><div><dt>Compared with</dt><dd>{f.baseline}</dd></div></dl>
                <Chart f={f} />
                <p className="ev-note">{f.note}</p>
                <p className="ev-rec">Record: <code>{f.record}</code></p>
              </InView>
            ))}
          </div>
        </div>
      </section>

      <section className="sheet ev-cream" data-tone="light">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow" style={{ color: 'var(--vermilion)' }}>Limits</span><h2 className="display t-l" data-split>What this does not show.</h2></div>
          <div className="ev-limits">
            <article><h3>Not yet tested</h3><ul>{data.missing.map((m) => <li key={m}>{m}</li>)}</ul></article>
            <article><h3>Read with care</h3><ul>{data.limits.map((m) => <li key={m}>{m}</li>)}</ul></article>
          </div>
        </div>
      </section>

      <section className="sheet ev-dark" data-tone="dark">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow" style={{ color: 'var(--mint)' }}>Reproduce</span><h2 className="display t-l" data-split>Check it yourself.</h2></div>
          <div className="ev-check">
            <div><h3>Read the records</h3><p>Saved runs are in <code>output/</code>, indexed in <code>output/README.md</code>. The write-up is <code>docs/overview/status_and_results.md</code>.</p></div>
            <div><h3>Run the tests</h3><p><code>make test</code> runs the backend suite, including the Watch rules the app uses.</p></div>
            <div><h3>Try your own data</h3><p>Upload a file in the app and read the diagnostics after each round.</p></div>
          </div>
        </div>
      </section>

      <section id="words" className="sheet ev-sage" data-tone="light">
        <div className="wrap">
          <div className="sec-head"><h2 className="display t-l" data-split>Words used here.</h2></div>
          <dl className="words ev-words">{Object.values(glossary).map(([term, def]) => (<div key={term}><dt>{term}</dt><dd>{def}</dd></div>))}</dl>
        </div>
      </section>
    </>
  );
}
