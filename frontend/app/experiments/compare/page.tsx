import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getRunReview, type RunReview } from '../../../lib/experiments';
import {
  datasetName,
  stopWords,
  strategies,
  strategyOf,
  type Strategy,
} from '../../../lib/experiment-datasets';
import { ScoreChart } from '../../../components/score-chart';
import { Reveal } from '../../../components/motion';

export const metadata = { title: 'Comparison' };
export const dynamic = 'force-dynamic';
const TIE = 1e-12;

function verdict(value: number, reference: number) {
  return Math.abs(value - reference) <= TIE
    ? 'found the same best variant as'
    : value > reference
      ? 'beat'
      : 'did worse than';
}

export default async function Compare({ searchParams }: { searchParams: Promise<{ runs?: string }> }) {
  const ids = ((await searchParams).runs ?? '').split(',');
  if (ids.length < 1 || ids.length > 3 || ids.some((id) => !/^[0-9a-f]{32}$/.test(id))) notFound();
  const loaded = await Promise.all(ids.map(getRunReview));
  if (loaded.some((item) => !item.review)) {
    return (
      <div className="page">
        <p className="error" role="alert">
          These searches could not be loaded. The research server may be down, or the records may have
          changed.
        </p>
        <Link className="text-link" href="/experiments">
          Back to Try it
        </Link>
      </div>
    );
  }
  const runs = new Map<Strategy, RunReview>();
  for (const { review } of loaded) runs.set(strategyOf(review!.summary), review!);
  const any = loaded[0].review!;
  const fixed = runs.get('fixed');
  const repair = runs.get('repair');
  const keep = runs.get('keep');
  const order = (['fixed', 'repair', 'keep'] as Strategy[]).filter((s) => runs.has(s));

  return (
    <div className="page">
      <Link className="back-link" href="/experiments">
        <ArrowLeft size={16} aria-hidden="true" /> Run another
      </Link>
      <header className="page-head">
        <p className="eyebrow">
          {datasetName(any.summary.dataset)}, starting sample {any.summary.seed}
        </p>
        <h1>
          {repair && repair.summary.stop_reason === 'failed_repairs'
            ? `Repair gave up after ${repair.summary.new_measurements} tests.`
            : 'Every strategy used its full set of tests.'}
        </h1>
      </header>

      <ScoreChart
        title="Best score found so far"
        series={order.map((s) => ({
          strategy: s,
          points: runs.get(s)!.curve,
          gaveUp: runs.get(s)!.summary.stop_reason === 'failed_repairs',
        }))}
      />
      <p className="small">Higher is better. Best in dataset: {any.pool_best.toFixed(3)}.</p>

      <Reveal className="cards">
        {order.map((s) => {
          const run = runs.get(s)!;
          const warnings = Object.values(run.summary.warnings).reduce((a, b) => a + b, 0);
          return (
            <article data-reveal key={s} className={`card card-${s}`}>
              <h2>{strategies[s].name}</h2>
              <dl>
                <div>
                  <dt>Variants tested</dt>
                  <dd>{run.summary.new_measurements} of 100</dd>
                </div>
                <div>
                  <dt>Best score</dt>
                  <dd>{run.summary.best_observed.toFixed(3)}</dd>
                </div>
                <div>
                  <dt>Warnings</dt>
                  <dd>{warnings}</dd>
                </div>
                <div>
                  <dt>Fixes kept</dt>
                  <dd>{s === 'fixed' ? 'none tried' : run.summary.accepted_repairs}</dd>
                </div>
              </dl>
              <p className="card-end">It {stopWords[run.summary.stop_reason] ?? run.summary.stop_reason}.</p>
              <Link className="text-link" href={`/experiments/${run.summary.id}`}>
                See every round <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </Reveal>
    </div>
  );
}
