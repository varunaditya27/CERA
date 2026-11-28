import Link from 'next/link';
import ScenePreset from '@/components/ScenePreset';
import Term from '@/components/Term';
import Counterexamples from '@/components/home/Counterexamples';
import Story from '@/components/home/Story';
import Proof from '@/components/home/Proof';
import Datasets from '@/components/home/Datasets';

const names = ['Alpha amylase', 'Imine reductase', 'Hydrophobic core', 'GB1', 'Green fluorescent protein'];
const doors = [
  { href: '/predict', title: 'Predict', text: 'Change a protein and see the model’s guess.' },
  { href: '/search', title: 'Search', text: 'Watch two searches run side by side.' },
  { href: '/goal', title: 'Goal', text: 'Describe what you want in plain words.' },
  { href: '/evidence', title: 'Evidence', text: 'The numbers, and how to check them.' },
];

export default function Home() {
  return (
    <>
      <ScenePreset name="home" />
      <section className="stage hero" data-tone="dark">
        <div className="hero-body">
          <h1 className="display t-hero" data-split data-delay="0.35">Can you trust the model’s guesses?</h1>
          <div className="hero-foot">
            <p className="lead" data-rise data-delay="1.1">Scientists use a <Term k="model">model</Term> to guess which protein changes to test next. C.E.R.A. checks those guesses while the search runs, and fixes the scoring when they go wrong.</p>
            <div className="btn-row" data-rise data-delay="1.3">
              <Link className="btn" href="/predict" data-magnetic>Try the live demo <span className="arrow">→</span></Link>
              <a className="btn btn-ghost" href="#why" data-magnetic>How it works</a>
            </div>
          </div>
        </div>
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">{[...names, ...names, ...names, ...names].map((n, i) => <span key={i}>{n}</span>)}</div>
        </div>
      </section>

      <section id="why" className="sheet" data-tone="light">
        <div className="wrap statement">
          <h2 className="display t-xl" data-split>A model can be confidently wrong.</h2>
          <aside>
            <p className="lead" data-rise>When its guesses miss in a steady way, the search keeps following them. Each dot below is one <Term k="variant">protein change</Term>.</p>
            <Counterexamples />
          </aside>
        </div>
      </section>

      <Story />
      <Proof />

      <section className="sheet tight" data-tone="light" style={{ padding: 0 }}>
        <div className="wrap" style={{ padding: 'clamp(4rem,9vw,8.75rem) var(--gutter) 2.5rem' }}>
          <h2 className="display t-xl" data-split>Try it yourself.</h2>
        </div>
        <div className="doors">
          {doors.map((d) => (
            <Link key={d.href} href={d.href} className="door" data-rise>
              <h3>{d.title}</h3>
              <p>{d.text}</p>
              <span className="go" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <Datasets />
    </>
  );
}
