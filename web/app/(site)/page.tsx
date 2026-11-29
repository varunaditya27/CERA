import Link from 'next/link';
import ScenePreset from '@/components/ScenePreset';
import Story from '@/components/home/Story';

const names = ['Alpha amylase', 'Imine reductase', 'Hydrophobic core', 'GB1', 'Green fluorescent protein'];

const proof = [
  { big: '32 of 50', text: 'searches found a better variant than the older approach. 16 tied and 2 did worse.' },
  { big: '0.56', text: 'how well it ranks variants it has not seen, up from 0.40. A perfect ranking is 1.' },
  { big: '0 to 12%', text: 'of results landed inside the older model\'s range on three shifted proteins. This is the failure Watch is built to catch.' },
];

export default function Home() {
  return (
    <>
      <ScenePreset name="home" />
      <section className="stage hero" data-tone="dark">
        <div className="hero-body">
          <h1 className="display t-hero" data-split data-delay="0.35">Test the right proteins. Trust the model only when it has earned it.</h1>
          <div className="hero-foot">
            <p className="lead" data-rise data-delay="1.1">CERA suggests which protein variants to measure next and shows how sure it is. After each round it checks whether its guesses matched your results.</p>
            <div className="btn-row" data-rise data-delay="1.3">
              <Link className="btn" href="/app" data-magnetic>Start a project <span className="arrow">→</span></Link>
              <Link className="btn btn-ghost" href="/evidence" data-magnetic>See the evidence</Link>
            </div>
          </div>
        </div>
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">{[...names, ...names, ...names, ...names].map((n, i) => <span key={i}>{n}</span>)}</div>
        </div>
      </section>

      <section className="sheet" data-tone="light">
        <div className="wrap halves">
          <h2 className="display t-xl" data-split>Two jobs. One project.</h2>
          <div className="half-grid" data-rise-group>
            <article className="half">
              <h3 className="display t-m">Pick</h3>
              <p>Ten variants to test next, each with a guess and a likely range. A variant is a protein with a few letters changed.</p>
              <ul className="mock" aria-label="Example of picks">
                {[['K24R', 72, 18], ['D5E:K195N', 64, 28], ['P289R', 58, 20]].map(([k, c, w]) => (
                  <li key={k}><b>{k}</b><span className="mock-bar"><i style={{ left: `${Number(c) - Number(w) / 2}%`, width: `${w}%` }} /><em style={{ left: `${c}%` }} /></span></li>
                ))}
              </ul>
            </article>
            <article className="half">
              <h3 className="display t-m">Watch</h3>
              <p>A plain verdict after every round: did the model's guesses match what you measured?</p>
              <ul className="mock verdicts" aria-label="Example of verdicts">
                <li><span className="pill trusted">Trusted</span>9 of 10 results inside the range</li>
                <li><span className="pill drifting">Drifting</span>7 of 10, guesses ran too high</li>
                <li><span className="pill unreliable">Don't rely on it</span>3 of 10 inside the range</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <Story />

      <section className="sheet sage" data-tone="light">
        <div className="wrap proofstrip">
          <h2 className="display t-xl" data-split>What the tests show.</h2>
          <div className="proof-grid" data-rise-group>
            {proof.map((p) => (
              <article key={p.big}>
                <p className="proof-big display">{p.big}</p>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
          <p className="note soft" data-rise>Replays of public lab measurements, not new experiments. Details and limits are on the <Link href="/evidence" className="inline">Evidence page</Link>.</p>
        </div>
      </section>

      <section className="stage cta" data-tone="dark">
        <div className="wrap cta-in">
          <h2 className="display t-xl" data-split>Try it in a minute.</h2>
          <p className="lead" data-rise>Open a built-in protein, or upload your own variants.</p>
          <div className="btn-row" data-rise>
            <Link className="btn" href="/app" data-magnetic>Open the app <span className="arrow">→</span></Link>
            <Link className="btn btn-ghost" href="/app/new" data-magnetic>Upload a file</Link>
          </div>
        </div>
      </section>
    </>
  );
}
