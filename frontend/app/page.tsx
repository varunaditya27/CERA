import Link from 'next/link';
import { ArrowRight, ArrowDown } from 'lucide-react';
import { CountUp, Parallax, Reveal, ScrubWords, SplitHeading } from '../components/motion';
import { LoopDiagram } from '../components/loop-diagram';
import { VariantField } from '../components/variant-field';
import { neverGivesUp, primary } from '../lib/findings';

export default function Home() {
  return (
    <>
      <section className="hero">
        <VariantField />
        <Parallax className="hero-copy">
          <p className="eyebrow">A research project on protein design</p>
          <SplitHeading className="hero-title">Can a protein search catch its own bad guesses?</SplitHeading>
          <Reveal className="hero-body">
            <p data-reveal className="lead">
              Testing protein variants in a lab is slow and costly, so a computer model guesses which ones are
              worth testing. The guesses are sometimes wrong. CERA watches for signs of that and tries to fix
              its scoring rule while the search is running.
            </p>
            <div data-reveal className="actions">
              <Link className="button" href="/experiments">
                Try it live <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link className="button-quiet" href="/results">
                See what we found
              </Link>
            </div>
          </Reveal>
        </Parallax>
        <p className="hero-key">
          Behind this text: each dot is a protein variant. Teal dots have been tested, ten at a time; the
          orange dot is the best one found so far.
        </p>
        <a className="scroll-cue" href="#answer-heading">
          <ArrowDown size={18} aria-hidden="true" /> The short answer
        </a>
      </section>

      <section className="band" aria-labelledby="answer-heading">
        <div className="band-inner">
          <p className="eyebrow">The short answer</p>
          <ScrubWords id="answer-heading" className="statement">
            Fixing the scoring rule mid-search did not beat simply keeping it fixed.
          </ScrubWords>
          <Reveal className="tally" stagger={0.12}>
            <div data-reveal>
              <strong>
                <CountUp value={primary.higher} />
              </strong>
              <span>times repair found a better variant</span>
            </div>
            <div data-reveal>
              <strong>
                <CountUp value={primary.tied} />
              </strong>
              <span>times it found an equally good one</span>
            </div>
            <div data-reveal>
              <strong className="is-warn">
                <CountUp value={primary.lower} />
              </strong>
              <span>times it did worse</span>
            </div>
          </Reveal>
          <p className="small">
            Out of {primary.starts} matched searches on four test proteins. Each pair started from the same
            measured variants, so the only difference was the strategy.
          </p>
        </div>
      </section>

      <section className="section split" aria-labelledby="round-heading">
        <Reveal>
          <p data-reveal className="eyebrow">
            One search round
          </p>
          <h2 data-reveal id="round-heading">
            Guess, test, check, fix.
          </h2>
          <p data-reveal>
            Models guess a score for every untested variant. The ten most promising are tested. If the results
            look wrong, a warning fires and repair tries to adjust the scoring rule. Ten rounds, at most 100
            tests.
          </p>
          <Link data-reveal className="text-link" href="/workflow">
            Walk through it step by step <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Reveal>
        <LoopDiagram />
      </section>

      <section className="section narrow-section" aria-labelledby="why-heading">
        <Reveal>
          <p data-reveal className="eyebrow">
            Why repair lost
          </p>
          <h2 data-reveal id="why-heading" className="statement-dark">
            It gave up too early.
          </h2>
          <p data-reveal className="lead">
            After two failed fixes in a row, repair stopped searching, often with half its tests unused. When
            we let it keep going, it matched the fixed rule in {neverGivesUp.tied} of {neverGivesUp.starts}{' '}
            searches. So stopping explains the losses, but repair has not yet shown a clear gain.
          </p>
          <Link data-reveal className="text-link" href="/results">
            Read all four findings <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </Reveal>
      </section>

      <section className="cta-band" aria-labelledby="cta-heading">
        <Reveal className="cta-inner">
          <h2 data-reveal id="cta-heading">
            See it happen in about ten seconds.
          </h2>
          <p data-reveal>Pick a protein and watch all three strategies search from the same start.</p>
          <Link data-reveal className="button button-light" href="/experiments">
            Try it live <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </Reveal>
      </section>
    </>
  );
}
