import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getRunReview, type Batch } from '../../../lib/experiments';
import {
  datasetName,
  stopWords,
  strategies,
  strategyOf,
  warningWords,
} from '../../../lib/experiment-datasets';
import { ScoreChart } from '../../../components/score-chart';
import { Reveal } from '../../../components/motion';

export const metadata = { title: 'Search record' };
export const dynamic = 'force-dynamic';

const termWords: Record<string, string> = {
  uncertainty_penalty: 'caution about uncertain guesses',
  distance_penalty: 'caution about unfamiliar variants',
  diversity_bonus: 'reward for variety',
};
const repairWords: Record<string, string> = {
  retained: 'none passed the safety checks, so the rule stayed the same',
  recheck_not_triggered: 'on a second look the warning no longer applied',
  no_replayed_targets: 'the flagged variants were no longer chosen, so nothing needed fixing',
};

function repairSentence(repair: Batch['repairs'][number]) {
  const accepted = repair.attempts.find((a) => a.accepted);
  const source = repair.advice_source === 'gemini' ? ' Gemini chose the order to try them in.' : '';
  if (repair.status === 'accepted' && accepted)
    return `Changed the ${termWords[accepted.term] ?? accepted.term} to ${accepted.proposed_weight} after trying ${repair.attempts.length}.${source}`;
  const tried = repair.attempts.length ? `Tried ${repair.attempts.length} changes; ` : '';
  return `${tried}${repairWords[repair.status] ?? repair.status}.${source}`;
}

export default async function RunRecord({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{32}$/.test(id)) notFound();
  const { review, unavailable } = await getRunReview(id);
  if (!review && !unavailable) notFound();
  if (!review)
    return (
      <div className="page">
        <p className="error" role="alert">
          This record could not be loaded. The research server may be down, or the saved file did not pass its
          consistency checks.
        </p>
      </div>
    );
  const { summary } = review;
  const strategy = strategyOf(summary);
  const terms = review.specification.terms;
  return (
    <div className="page">
      <Link className="back-link" href="/experiments">
        <ArrowLeft size={16} aria-hidden="true" /> Try it live
      </Link>
      <header className="page-head">
        <p className="eyebrow">
          {datasetName(summary.dataset)}, starting sample {summary.seed}
          {summary.predictor === 'mixed' ? ', with neural networks' : ''}
          {summary.gemini ? ', Gemini fixes' : ''}
        </p>
        <h1>
          {strategies[strategy].name} {stopWords[summary.stop_reason] ?? summary.stop_reason}.
        </h1>
        <p className="lead">
          It tested {summary.new_measurements} variants and the best one scored{' '}
          {summary.best_observed.toFixed(3)}.{' '}
          {summary.covered !== null &&
            `${summary.covered} of ${summary.range_count} results landed inside the range the models predicted.`}
        </p>
      </header>

      <ScoreChart
        title="Best score found so far"
        series={[{ strategy, points: review.curve, gaveUp: summary.stop_reason === 'failed_repairs' }]}
      />

      <section aria-labelledby="rounds-heading">
        <h2 id="rounds-heading">Round by round</h2>
        <p className="small">
          In each round the models guessed first, then the 10 chosen variants were revealed. Open a round to
          see each guess next to its real result.
        </p>
        <Reveal as="ol" className="rounds" stagger={0.05}>
          {review.batches.map((batch) => {
            const inside = batch.measurements.filter((m) => m.lower <= m.score && m.score <= m.upper).length;
            const best = review.curve[batch.round]?.best_observed;
            const fired = batch.warnings.filter((w) => w.status === 'triggered');
            return (
              <li data-reveal key={batch.round} className="round">
                <div className="round-head">
                  <strong>Round {batch.round}</strong>
                  <span>
                    {batch.measurements.length} tested, {inside} inside the predicted range
                    {best !== undefined ? `, best so far ${best.toFixed(3)}` : ''}
                  </span>
                </div>
                {fired.length > 0 && (
                  <ul className="chips" aria-label="Warnings">
                    {fired.map((w) => (
                      <li key={w.type}>{warningWords[w.type] ?? w.type}</li>
                    ))}
                  </ul>
                )}
                {batch.repairs.map((repair, n) => (
                  <p key={n} className={`repair repair-${repair.status}`}>
                    <strong>
                      Fix for “{(warningWords[repair.warning] ?? repair.warning).toLowerCase()}”:
                    </strong>{' '}
                    {repairSentence(repair)}
                  </p>
                ))}
                <details>
                  <summary>Guesses and results</summary>
                  <div
                    className="table-wrap"
                    role="region"
                    aria-label={`Round ${batch.round} results`}
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Variant</th>
                          <th scope="col">Guess</th>
                          <th scope="col">Predicted range</th>
                          <th scope="col">Real result</th>
                          <th scope="col">Inside range</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batch.measurements.map((m) => (
                          <tr key={m.id}>
                            <th scope="row" title={m.id}>
                              {m.id.slice(0, 8)}
                            </th>
                            <td>{m.prediction.toFixed(3)}</td>
                            <td>
                              {m.lower.toFixed(3)} to {m.upper.toFixed(3)}
                            </td>
                            <td>{m.score.toFixed(3)}</td>
                            <td>{m.lower <= m.score && m.score <= m.upper ? 'yes' : 'no'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </li>
            );
          })}
        </Reveal>
      </section>

      <section className="note" aria-labelledby="rule-heading">
        <h2 id="rule-heading">The scoring rule it started with</h2>
        {review.goal && <p>Made from the written goal: “{review.goal}”</p>}
        <p>
          Predicted score, minus {terms.uncertainty_penalty.weight} × uncertainty, minus{' '}
          {terms.distance_penalty.weight} × unfamiliarity, plus {terms.diversity_bonus.weight} × variety
          within the batch.
        </p>
      </section>

      <section className="note" aria-labelledby="check-heading">
        <h2 id="check-heading">Check this record</h2>
        <p>
          Replays every choice from the saved predictions and confirms the record is consistent with the code
          that made it.
        </p>
        <Link className="button-quiet" href={`/experiments/${id}/audit`}>
          <ShieldCheck size={18} aria-hidden="true" /> Check the recorded decisions
        </Link>
      </section>
    </div>
  );
}
