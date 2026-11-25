import Link from 'next/link';
import { ArrowRight, Download, Eye } from 'lucide-react';
import { CountUp, Reveal, SplitHeading } from '../components/motion';
import { BarPairs } from '../components/bar-pairs';
import { ScrollCam } from '../components/scroll-cam';
import { newPredictor } from '../lib/findings';
import { getGoals } from '../lib/goals';
import { getDatasets } from '../lib/datasets';
import { datasetLinks } from '../lib/dataset-links';
import { TryIt } from './experiments/try-it';

const process = ['Pick a protein', 'Run three searches', 'Read the result'];

export default async function Home() {
  const [goals, datasets] = await Promise.all([getGoals(), getDatasets()]);
  const rows = (id: string) => datasets?.find((d) => d.id === id)?.variants;
  const { search } = newPredictor;
  return (
    <>
      <ScrollCam />
      <section className="home-hero">
        <SplitHeading className="hero-title">Teach a search to doubt itself.</SplitHeading>
        <p className="lead">A model picks proteins to test, then audits its own guesses.</p>
        <ol className="process" aria-label="How to use it">
          {process.map((label, i) => (
            <li key={label}>
              <span>{i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      </section>

      <section id="demo" className="home-demo" aria-label="Run a search">
        <TryIt goals={goals} />
      </section>

      <div className="after">
        <section className="home-block" aria-labelledby="rank-heading">
          <Reveal>
            <h2 data-reveal id="rank-heading">
              The new predictor ranks better.
            </h2>
            <p data-reveal className="small">
              Rank correlation, {newPredictor.labels} labelled variants. 1.00 is perfect.
            </p>
            <div data-reveal>
              <BarPairs rows={newPredictor.ranking} />
            </div>
          </Reveal>
        </section>

        <section className="home-block" aria-labelledby="search-heading">
          <Reveal>
            <h2 data-reveal id="search-heading">
              It finds better proteins.
            </h2>
            <div data-reveal className="tally">
              <div>
                <strong>
                  <CountUp value={search.higher} />
                </strong>
                <span>higher</span>
              </div>
              <div>
                <strong>
                  <CountUp value={search.tied} />
                </strong>
                <span>equal</span>
              </div>
              <div>
                <strong className="is-warn">
                  <CountUp value={search.lower} />
                </strong>
                <span>lower</span>
              </div>
            </div>
            <div
              className="split-bar"
              role="img"
              aria-label={`${search.higher} higher, ${search.tied} equal, ${search.lower} lower out of ${search.starts}`}
            >
              <span style={{ flexGrow: search.higher }} className="is-up" />
              <span style={{ flexGrow: search.tied }} className="is-same" />
              <span style={{ flexGrow: search.lower }} className="is-down" />
            </div>
            <p data-reveal className="small">
              {search.starts} matched searches against a traditional ridge search, five proteins. Against the
              previous version: {newPredictor.searchVsPrevious.higher} higher,{' '}
              {newPredictor.searchVsPrevious.tied} equal, {newPredictor.searchVsPrevious.lower} lower.
            </p>
          </Reveal>
        </section>

        <section className="home-block" aria-labelledby="repair-heading">
          <Reveal>
            <h2 data-reveal id="repair-heading">
              Repair now helps on one protein.
            </h2>
            <div data-reveal className="tally">
              <div>
                <strong>
                  <CountUp value={newPredictor.repair.higher} />
                </strong>
                <span>higher</span>
              </div>
              <div>
                <strong>
                  <CountUp value={newPredictor.repair.tied} />
                </strong>
                <span>equal</span>
              </div>
              <div>
                <strong className="is-warn">
                  <CountUp value={newPredictor.repair.lower} />
                </strong>
                <span>lower</span>
              </div>
            </div>
            <p data-reveal className="small">
              {newPredictor.repair.starts} matched searches against the fixed rule. The gain is on Hydro
              P0A9X9.
            </p>
            <Link data-reveal className="text-link" href="/results">
              All findings <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Reveal>
        </section>

        <section id="data" className="home-block" aria-labelledby="data-heading">
          <Reveal>
            <h2 data-reveal id="data-heading">
              The measured data.
            </h2>
            <p data-reveal className="small">
              Every result replays these public measurements.
            </p>
            <ul data-reveal className="data-list">
              {datasetLinks.map((d) => (
                <li key={d.id}>
                  <div>
                    <strong>{d.name}</strong>
                    <span className="small">
                      {rows(d.id) ? `${rows(d.id)?.toLocaleString('en')} variants · ` : ''}
                      {d.license}
                    </span>
                  </div>
                  <a className="text-link" href={d.original} rel="noreferrer" target="_blank">
                    {d.originalLabel}
                  </a>
                  <Link className="text-link" href={`/datasets/${d.id}`} aria-label={`View ${d.name}`}>
                    <Eye size={16} aria-hidden="true" /> View
                  </Link>
                  <a
                    className="text-link"
                    href={`/datasets/${d.id}/download`}
                    download
                    aria-label={`Download ${d.name} as CSV`}
                  >
                    <Download size={16} aria-hidden="true" /> CSV
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>
      </div>
    </>
  );
}
