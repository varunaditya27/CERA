import Link from 'next/link';
import { getRecentExperiments } from '../../lib/experiments';
import { getGoals } from '../../lib/goals';
import { datasetName, stopWords, strategies, strategyOf } from '../../lib/experiment-datasets';
import { TryIt } from './try-it';

export const metadata = { title: 'Try it live' };
export const dynamic = 'force-dynamic';

export default async function Experiments() {
  const [runs, goals] = await Promise.all([getRecentExperiments(), getGoals()]);
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Try it live</p>
        <h1>Run three strategies from the same start.</h1>
        <p className="lead">
          The computer plays scientist. It starts with 100 variants whose scores are known, then picks 10 more
          to test in each round. Tests are simulated by revealing scores that a real lab already measured.
        </p>
      </header>
      {runs === null && (
        <p className="error" role="alert">
          The research server is not answering, so searches cannot run. Start the backend on port 8000 and
          reload.
        </p>
      )}
      <TryIt goals={goals} />
      {runs && runs.length > 0 && (
        <section className="recent" aria-labelledby="recent-heading">
          <h2 id="recent-heading">Recent searches</h2>
          <ul>
            {runs.slice(0, 8).map((run) =>
              run.status === 'completed' ? (
                <li key={run.id}>
                  <Link href={`/experiments/${run.id}`}>
                    <strong>{strategies[strategyOf(run)].name}</strong>
                    <span>
                      {datasetName(run.dataset)}, start {run.seed}
                      {run.goal_id ? ', written goal' : ''}
                      {run.predictor === 'mixed' ? ', with neural networks' : ''}
                      {run.gemini ? ', Gemini fixes' : ''}
                    </span>
                    <span>
                      {run.new_measurements} tests, best {run.best_observed.toFixed(3)},{' '}
                      {stopWords[run.stop_reason] ?? run.stop_reason}
                    </span>
                  </Link>
                </li>
              ) : (
                <li key={run.id}>
                  <span>
                    <strong>{run.status === 'running' ? 'Still running' : 'Did not finish'}</strong>
                    <span>Record {run.id.slice(0, 8)} was kept for inspection.</span>
                  </span>
                </li>
              ),
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
