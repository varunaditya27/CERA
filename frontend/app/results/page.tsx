import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CountUp, Reveal } from '../../components/motion';
import { getMixedSearchResults } from '../../lib/results';
import { heldOut, neverGivesUp, primary } from '../../lib/findings';

export const metadata = { title: 'Findings' };
export const dynamic = 'force-dynamic';

function Tally({
  higher,
  tied,
  lower,
  label,
}: {
  higher: number;
  tied: number;
  lower: number;
  label: string;
}) {
  return (
    <div className="tally" role="group" aria-label={label}>
      <div>
        <strong>
          <CountUp value={higher} />
        </strong>
        <span>better</span>
      </div>
      <div>
        <strong>
          <CountUp value={tied} />
        </strong>
        <span>the same</span>
      </div>
      <div>
        <strong className="is-warn">
          <CountUp value={lower} />
        </strong>
        <span>worse</span>
      </div>
    </div>
  );
}

export default async function Findings() {
  const mixed = await getMixedSearchResults();
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Findings</p>
        <h1>What we learned from more than 700 simulated searches.</h1>
        <p className="lead">
          Each search started from 100 measured variants and could test 100 more. We compared strategies from
          the same starting variants, so the only difference was the strategy.
        </p>
      </header>

      <section className="finding" aria-labelledby="f1">
        <Reveal>
          <p data-reveal className="finding-number">
            1
          </p>
          <h2 data-reveal id="f1">
            Repair never beat the fixed rule.
          </h2>
          <p data-reveal>
            Compared with keeping the scoring rule fixed, across {primary.starts} matched searches on four
            test proteins, repair found a:
          </p>
          <div data-reveal>
            <Tally {...primary} label={`Repair against the fixed rule, ${primary.starts} searches`} />
          </div>
          <details data-reveal>
            <summary>By protein</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Protein</th>
                  <th scope="col">Better</th>
                  <th scope="col">Same</th>
                  <th scope="col">Worse</th>
                </tr>
              </thead>
              <tbody>
                {primary.proteins.map((p) => (
                  <tr key={p.name}>
                    <th scope="row">{p.name}</th>
                    <td>{p.higher}</td>
                    <td>{p.tied}</td>
                    <td>{p.lower}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small">Source: {primary.source}</p>
          </details>
        </Reveal>
      </section>

      <section className="finding" aria-labelledby="f2">
        <Reveal>
          <p data-reveal className="finding-number">
            2
          </p>
          <h2 data-reveal id="f2">
            It lost because it gave up early.
          </h2>
          <p data-reveal>
            After two failed fixes in a row, repair stopped. The fixed rule always used all 100 tests. Typical
            number of tests repair used:
          </p>
          <ul data-reveal className="meters" aria-label="Typical tests used by repair, out of 100">
            {primary.proteins.map((p) => (
              <li key={p.name}>
                <span>{p.name}</span>
                <span className="meter" aria-hidden="true">
                  <span style={{ inlineSize: `${p.medianTests}%` }} />
                </span>
                <strong>{p.medianTests} of 100</strong>
              </li>
            ))}
          </ul>
          <p data-reveal>
            When we stopped it from giving up, repair matched the fixed rule almost every time. Across{' '}
            {neverGivesUp.starts} searches it was:
          </p>
          <div data-reveal>
            <Tally
              {...neverGivesUp}
              label={`Repair that never gives up against the fixed rule, ${neverGivesUp.starts} searches`}
            />
          </div>
          <p data-reveal className="small">
            So the losses came from stopping, not from the fixes. But the fixes did not produce a clear gain
            either. Source: {neverGivesUp.source}
          </p>
        </Reveal>
      </section>

      <section className="finding" aria-labelledby="f3">
        <Reveal>
          <p data-reveal className="finding-number">
            3
          </p>
          <h2 data-reveal id="f3">
            The models’ guesses break on unfamiliar variants.
          </h2>
          <p data-reveal>
            Each guess comes with a range meant to contain the real result 9 times out of 10. We trained on
            one group of variants and checked a different group:
          </p>
          <ul data-reveal className="meters" aria-label="Share of real results inside the predicted range">
            {heldOut.rows.map((row) => (
              <li key={row.name}>
                <span>
                  {row.name}
                  <small>tested on {row.shift}</small>
                </span>
                <span className="meter" aria-hidden="true">
                  <span
                    style={{ inlineSize: `${row.coverage}%` }}
                    className={row.coverage < 50 ? 'is-warn' : ''}
                  />
                  <span className="meter-target" style={{ insetInlineStart: `${heldOut.target}%` }} />
                </span>
                <strong>{row.coverage.toFixed(1)}%</strong>
              </li>
            ))}
          </ul>
          <p data-reveal className="small">
            The line marks the 90% target. This is the problem the warnings are meant to catch. Source:{' '}
            {heldOut.source}
          </p>
        </Reveal>
      </section>

      <section className="finding" aria-labelledby="f4">
        <Reveal>
          <p data-reveal className="finding-number">
            4
          </p>
          <h2 data-reveal id="f4">
            A more complex model did not change the result.
          </h2>
          {mixed ? (
            <p data-reveal>
              Adding two small neural networks to the linear models gave the same best score in{' '}
              <strong>
                {mixed.ties} of {mixed.pairs}
              </strong>{' '}
              matched searches on the practice protein. Its ranges held {mixed.methods.mixed.covered} of{' '}
              {mixed.methods.mixed.measured} results, against {mixed.methods.ridge.covered} for the linear
              models alone.
            </p>
          ) : (
            <p data-reveal>This result is read live from the research server, which is not answering.</p>
          )}
        </Reveal>
      </section>

      <section className="note" aria-labelledby="limits">
        <h2 id="limits">What these results do not show</h2>
        <ul>
          <li>They replay measurements other labs already made. No new protein was made or tested.</li>
          <li>Repeated starts reuse the same datasets, so they are not independent experiments.</li>
          <li>
            The warnings were tested on planted problems. Whether they catch real biological failures is
            unknown.
          </li>
        </ul>
        <Link className="text-link" href="/experiments">
          Run a comparison yourself <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
