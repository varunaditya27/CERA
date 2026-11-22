'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, LoaderCircle, Play, Shuffle, X } from 'lucide-react';
import { runStrategy } from './actions';
import {
  experimentDatasets,
  proteinNotes,
  stopWords,
  strategies,
  type ProteinId,
  type Strategy,
} from '../../lib/experiment-datasets';

type Goal = { id: string; sha256: string; input_goal: string };
type Step = { state: 'waiting' | 'running' | 'done' | 'failed'; note?: string; id?: string };
const order: Strategy[] = ['fixed', 'repair', 'keep'];
const idle = (): Record<Strategy, Step> => ({
  fixed: { state: 'waiting' },
  repair: { state: 'waiting' },
  keep: { state: 'waiting' },
});

export function TryIt({ goals }: { goals: Goal[] | null }) {
  const router = useRouter();
  const [protein, setProtein] = useState<ProteinId>('amylase');
  const [seed, setSeed] = useState('13');
  const [predictor, setPredictor] = useState<'ridge' | 'mixed'>('ridge');
  const [gemini, setGemini] = useState(false);
  const [goal, setGoal] = useState('default');
  const [steps, setSteps] = useState(idle);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    const start = Number(seed);
    if (!/^\d{1,10}$/.test(seed) || start > 2147483647) {
      setError('Enter a whole number for the starting sample.');
      return;
    }
    setBusy(true);
    setError('');
    const progress = idle();
    setSteps({ ...progress });
    const ids: string[] = [];
    for (const strategy of order) {
      progress[strategy] = { state: 'running' };
      setSteps({ ...progress });
      const { result, error: failure } = await runStrategy({
        dataset: protein,
        seed: start,
        strategy,
        predictor: protein === 'amylase' ? predictor : 'ridge',
        gemini,
        goal,
      });
      if (!result) {
        progress[strategy] = { state: 'failed', note: failure };
        setSteps({ ...progress });
        setError(failure ?? 'The search did not finish.');
        setBusy(false);
        return;
      }
      ids.push(result.id);
      progress[strategy] = {
        state: 'done',
        id: result.id,
        note: `${stopWords[result.stop_reason] ?? result.stop_reason}, best score ${result.best_observed.toFixed(3)}`,
      };
      setSteps({ ...progress });
    }
    router.push(`/experiments/compare?runs=${ids.join(',')}`);
  }

  return (
    <form className="try-form" onSubmit={run} aria-describedby={error ? 'run-error' : undefined}>
      <fieldset className="choice-grid" disabled={busy}>
        <legend>
          <span className="step-number">1</span> Choose a protein
        </legend>
        {Object.entries(experimentDatasets).map(([id, name]) => (
          <label key={id} className="choice-card">
            <input
              type="radio"
              name="protein"
              value={id}
              checked={protein === id}
              onChange={() => setProtein(id as ProteinId)}
            />
            <span className="choice-role">{proteinNotes[id as ProteinId].role}</span>
            <strong>{name}</strong>
            <span>{proteinNotes[id as ProteinId].about}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="seed-row" disabled={busy}>
        <legend>
          <span className="step-number">2</span> Choose a starting sample
        </legend>
        <p id="seed-help">
          Each number picks a different set of 100 already-measured variants to start from. The same number
          always gives the same start, so results can be repeated.
        </p>
        <div className="seed-input">
          <label htmlFor="seed" className="sr-only">
            Starting sample number
          </label>
          <input
            id="seed"
            inputMode="numeric"
            value={seed}
            onChange={(e) => setSeed(e.target.value.trim())}
            aria-describedby="seed-help"
            required
          />
          <button
            type="button"
            className="button-quiet"
            onClick={() => setSeed(String(1 + Math.floor(Math.random() * 9999)))}
          >
            <Shuffle size={16} aria-hidden="true" /> Pick another
          </button>
        </div>
      </fieldset>

      <details className="more-options">
        <summary>More options</summary>
        <fieldset disabled={busy || protein !== 'amylase'}>
          <legend>Prediction model</legend>
          <label>
            <input
              type="radio"
              name="predictor"
              checked={predictor === 'ridge'}
              onChange={() => setPredictor('ridge')}
            />{' '}
            Five simple linear models (standard)
          </label>
          <label>
            <input
              type="radio"
              name="predictor"
              checked={predictor === 'mixed'}
              onChange={() => setPredictor('mixed')}
            />{' '}
            Three linear models plus two small neural networks (Alpha amylase only)
          </label>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Who suggests the fixes</legend>
          <label>
            <input type="radio" name="advice" checked={!gemini} onChange={() => setGemini(false)} /> Fixed
            rules (no internet)
          </label>
          <label>
            <input type="radio" name="advice" checked={gemini} onChange={() => setGemini(true)} /> Gemini
            picks from the same list of fixes. Sends the warning type and the list to Google and may cost
            money.
          </label>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Scoring rule</legend>
          <select aria-label="Scoring rule" value={goal} onChange={(e) => setGoal(e.target.value)}>
            <option value="default">Standard scoring rule</option>
            {goals?.map((g) => (
              <option key={g.id} value={`${g.id}:${g.sha256}`}>
                From a written goal: {g.input_goal.slice(0, 60)}
              </option>
            ))}
          </select>
          <p>
            <Link className="text-link" href="/goals">
              Write a goal in plain words
            </Link>{' '}
            to make your own scoring rule.
          </p>
        </fieldset>
      </details>

      <div className="run-row">
        <button type="submit" className="button" disabled={busy}>
          {busy ? (
            <LoaderCircle className="spin" size={18} aria-hidden="true" />
          ) : (
            <Play size={18} aria-hidden="true" />
          )}
          {busy ? 'Searching…' : 'Run all three strategies'}
        </button>
        <p>Each search tests up to 100 variants. All three take about ten seconds together.</p>
      </div>

      <ol className="progress-list" aria-live="polite">
        {order.map((strategy) => {
          const step = steps[strategy];
          return (
            <li key={strategy} className={`progress-${step.state}`} data-strategy={strategy}>
              <span className="progress-icon" aria-hidden="true">
                {step.state === 'done' ? (
                  <Check size={16} />
                ) : step.state === 'failed' ? (
                  <X size={16} />
                ) : step.state === 'running' ? (
                  <LoaderCircle className="spin" size={16} />
                ) : null}
              </span>
              <div>
                <strong>{strategies[strategy].name}</strong>
                <span>
                  {step.state === 'waiting'
                    ? strategies[strategy].about
                    : step.state === 'running'
                      ? 'Searching…'
                      : step.note}
                </span>
              </div>
            </li>
          );
        })}
      </ol>
      {error && (
        <p id="run-error" className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
