import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CircleCheck, CircleAlert } from 'lucide-react';
import { getDecisionAudit } from '../../../../lib/experiments';

export const metadata = { title: 'Decision check' };
export const dynamic = 'force-dynamic';

export default async function DecisionAudit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{32}$/.test(id)) notFound();
  const { audit, unavailable } = await getDecisionAudit(id);
  if (!audit && !unavailable) notFound();
  return (
    <div className="page narrow">
      <Link className="back-link" href={`/experiments/${id}`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to the search record
      </Link>
      {audit ? (
        <header className="page-head">
          <p className="verdict verdict-pass">
            <CircleCheck size={28} aria-hidden="true" /> Passed
          </p>
          <h1>Every recorded choice was reproduced.</h1>
          <p className="lead">
            We replayed {audit.selections_checked} rounds of choices and {audit.repair_replays_checked}{' '}
            attempted fixes from the saved predictions. Each one came out exactly as recorded.
          </p>
        </header>
      ) : (
        <header className="page-head">
          <p className="verdict verdict-fail">
            <CircleAlert size={28} aria-hidden="true" /> Could not confirm
          </p>
          <h1>This record could not be checked.</h1>
          <p className="lead">
            Either the research server is down, or the record was made by an earlier version of the code. The
            check only accepts records made by the code that is running now, so older records fail on purpose.
            Run a new search to check one.
          </p>
        </header>
      )}
      <section className="note" aria-labelledby="limits-heading">
        <h2 id="limits-heading">What this check does and does not show</h2>
        <ul>
          <li>It shows the record is internally consistent: the saved guesses lead to the saved choices.</li>
          <li>It does not retrain the models, and it does not show that the method is a good one.</li>
        </ul>
      </section>
    </div>
  );
}
