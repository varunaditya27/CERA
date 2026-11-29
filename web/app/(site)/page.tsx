import Link from 'next/link';
import ScenePreset from '@/components/ScenePreset';
import HeroDemo from '@/components/home/HeroDemo';
import { ExampleButton, PickDemo, WatchDemo } from '@/components/home/Playground';
import InView from '@/components/InView';
import Count from '@/components/Count';
import Scenes from '@/components/home/Scenes';
import { ArrowRight, ChartLineUp, Crosshair, Flask, Pulse } from '@phosphor-icons/react/ssr';

const steps: [typeof Pulse, string, string][] = [
  [ChartLineUp, 'Predict', 'A model guesses the score of every variant you have not measured, and gives each guess a likely range.'],
  [Crosshair, 'Select', 'Pick chooses ten to measure. Some are strong guesses, some are ones the model is unsure about.'],
  [Flask, 'Measure', 'You run the tests in your lab and enter the scores.'],
  [Pulse, 'Detect drift', 'Watch compares your results with the ranges. If the guesses stopped holding, it says so and why.'],
];

export default function Home() {
  return (
    <>
      <ScenePreset name="home" />
      <Scenes>
      <section className="stage hero" data-tone="dark" data-scene="home">
        <div className="hero-grid">
          <div className="hero-body">
            <h1 className="display t-hero" data-split data-delay="0.35">Test the right proteins. Trust the model only when it has earned it.</h1>
            <div className="hero-foot">
              <p className="lead" data-rise data-delay="1.1">CERA suggests which protein variants to measure next and shows how sure it is. After each round it checks its guesses against your results.</p>
              <div className="btn-row">
                <ExampleButton />
                <Link className="btn btn-ghost" href="/new">Upload your own <ArrowRight className="arrow" weight="bold" size={18} aria-hidden="true" /></Link>
              </div>
            </div>
          </div>
          <div data-rise data-delay="1.2"><HeroDemo /></div>
        </div>
      </section>

      <section id="how" className="chapter ch-ink" data-tone="dark" data-scene="how">
        <div className="wrap" style={{ padding: 0 }}>
          <h2 className="ch-title" data-split>Four steps, repeated.</h2>
          <ol className="rounds-list" data-rise-group>
            {steps.map(([Icon, h, p], i) => <li key={h}><span className="rl-n" aria-hidden="true"><Icon size={44} weight="duotone" /></span><h3 className="rl-h">{h}</h3><p>{p}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="pick" className="chapter sheet-up split ch-lime" data-tone="light" data-scene="pick">
        <div>
          <h2 className="ch-title" data-split>Ten variants to test next.</h2>
          <p className="ch-lead" data-rise>A variant is a protein with a few letters changed. Each pick comes with a guess and a likely range. Switch the ranking to see the difference.</p>
          <p className="ch-note" data-rise>Standard ranking also tests variants the model is unsure about, because their results teach it the most. Conservative ranking prefers sure ones. It is not a measure of biological safety.</p>
        </div>
        <div data-rise><PickDemo /></div>
      </section>

      <section id="watch" className="chapter sheet-up split rev ch-cream" data-tone="light" data-scene="watch">
        <div>
          <h2 className="ch-title" data-split>Did the guesses hold?</h2>
          <p className="ch-lead" data-rise>After a round, CERA compares your results with the ranges it gave before it saw them. Drag the slider to drift the results and see the verdict change.</p>
          <p className="ch-note" data-rise>The verdict describes what was observed in a small sample. It is not a validation of the model.</p>
        </div>
        <div data-rise><WatchDemo /></div>
      </section>

      <section id="proof" className="chapter ch-deep" data-tone="dark" data-scene="proof">
        <div className="wrap" style={{ padding: 0 }}>
          <h2 className="ch-title" data-split>What the tests show.</h2>
          <div className="figures">
            <InView className="figure a">
              <p className="big"><Count to={32} /> of 50</p>
              <p>matched searches found a better variant than a traditional approach.</p>
              <div className="stack-bar" aria-hidden="true"><i style={{ flex: 32, background: 'var(--chart)' }} /><i style={{ flex: 16, background: 'var(--sage-2)', transitionDelay: '0.15s' }} /><i style={{ flex: 2, background: 'var(--coral)', transitionDelay: '0.3s' }} /></div>
              <div className="legend-row"><span><i style={{ background: 'var(--chart)' }} />Better</span><span><i style={{ background: 'var(--sage-2)' }} />Same</span><span><i style={{ background: 'var(--coral)' }} />Worse</span></div>
            </InView>
            <InView className="figure b">
              <p className="big"><Count to={0.56} decimals={2} /></p>
              <p>rank correlation on unseen variants, up from 0.40. A perfect match is 1.</p>
              <div className="dumbbell" aria-hidden="true"><span className="link" style={{ left: '40%', width: '16%' }} /><i style={{ left: '40%', background: 'var(--muted-dark)' }} /><i style={{ left: '56%', background: 'var(--sun)' }} /></div>
            </InView>
            <InView className="figure c">
              <p className="big">0 to 12%</p>
              <p>of results fell inside the older model&apos;s range on three shifted proteins. Watch exists to catch this.</p>
              <div className="mini-bars" aria-hidden="true">{[['Hydro 1', 0], ['Hydro 2', 11.7], ['Hydro 3', 10.6]].map(([n, v]) => <div key={n}><b>{n}</b><span><i style={{ ['--w' as string]: Number(v) / 100 + 0.02 }} /></span><b>{v}%</b></div>)}</div>
            </InView>
            <InView className="figure d">
              <p className="big">0 of 40</p>
              <p>paired starts where automatic repair beat fixed scoring. 35 tied, 5 were worse.</p>
              <div className="stack-bar" aria-hidden="true"><i style={{ flex: 0.4, background: 'var(--chart)' }} /><i style={{ flex: 35, background: 'var(--sage-2)', transitionDelay: '0.15s' }} /><i style={{ flex: 5, background: 'var(--coral)', transitionDelay: '0.3s' }} /></div>
            </InView>
          </div>
          <p className="ch-note" data-rise>Replays of public lab measurements, not new experiments. <Link href="/evidence" className="inline">Read the evidence report</Link> for samples, baselines and limits.</p>
        </div>
      </section>

      <section id="data" className="chapter sheet-up split ch-sage" data-tone="light" data-scene="data">
        <div>
          <h2 className="ch-title" data-split>One spreadsheet is enough.</h2>
          <ol className="steps" data-rise-group>
            <li><div><b>List the variants.</b><span>One row each. A change is letter, position, letter, like A12G. Join several with a colon.</span></div></li>
            <li><div><b>Fill in the scores you have.</b><span>Ten is enough to start. Higher scores are better. Leave the rest blank: those are what CERA picks from.</span></div></li>
            <li><div><b>Add the starting sequence.</b><span>Paste it into the form. It must be the sequence your scores came from.</span></div></li>
          </ol>
          <div className="btn-row" style={{ marginTop: '1.75rem' }}>
            <Link className="btn" href="/new">Upload your data <ArrowRight className="arrow" weight="bold" size={18} aria-hidden="true" /></Link>
          </div>
        </div>
        <div className="grid-mock" data-rise role="img" aria-label="Example table with two columns, mutations and score. Some score cells are blank.">
          <div className="gm-row gm-head"><span>mutations</span><span>score</span></div>
          <div className="gm-row"><span>A12G</span><span>0.82</span></div>
          <div className="gm-row"><span>L40V</span><span>0.41</span></div>
          <div className="gm-row"><span>A12G:L40V</span><span>0.97</span></div>
          <div className="gm-row"><span>K55R</span><span className="blank">not measured</span></div>
          <div className="gm-row"><span>D90E</span><span className="blank">not measured</span></div>
        </div>
      </section>

      <section className="stage cta chapter" data-tone="dark" data-scene="cta">
        <div className="wrap cta-in" style={{ padding: 0 }}>
          <h2 className="ch-title" data-split>Try it in a minute.</h2>
          <p className="lead" data-rise>Open a built-in protein, or bring your own variants.</p>
          <div className="btn-row" data-rise>
            <ExampleButton />
            <Link className="btn btn-ghost" href="/evidence">Read the evidence report <ArrowRight className="arrow" weight="bold" size={18} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>
      </Scenes>
    </>
  );
}