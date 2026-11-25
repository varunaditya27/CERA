'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, LoaderCircle, Play, Shuffle, X } from 'lucide-react';
import { runProbes } from '../../lib/scene-store';
import { runStrategy } from './actions';
import {
  experimentDatasets,
  stopWords,
  strategies,
  type ProteinId,
  type Strategy,
} from '../../lib/experiment-datasets';

type Goal = { id: string; sha256: string; input_goal: string };
type Step = { state: 'waiting' | 'running' | 'done' | 'failed'; note?: string };
const order: Strategy[] = ['fixed', 'repair', 'keep'];
const idle = (): Record<Strategy, Step> => ({
  fixed: { state: 'waiting' },
  repair: { state: 'waiting' },
  keep: { state: 'waiting' },
});
const short: Record<ProteinId, string> = {
  amylase: 'Amylase',
  ired: 'IRED',
  'hydro-P06241': 'P06241',
  'hydro-P01053': 'P01053',
  'hydro-P0A9X9': 'P0A9X9',
};

export function TryIt({ goals }: { goals: Goal[] | null }) {
  const router = useRouter();
  const [protein, setProtein] = useState<ProteinId>('amylase');
  const [seed, setSeed] = useState('13');
  const [predictor, setPredictor] = useState<'ridge' | 'mixed' | 'augmented' | 'gp'>('gp');
  const [gemini, setGemini] = useState(false);
  const [goal, setGoal] = useState('default');
  const [steps, setSteps] = useState(idle);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    const start = Number(seed);
    if (!/^\d{1,10}$/.test(seed) || start > 2147483647) {
      setError('Start number must be a whole number.');
      return;
    }
    setBusy(true);
    setError('');
    const progress = idle();
    setSteps({ ...progress });
    const ids: string[] = [];
    for (const strategy of order) {
      runProbes(0, 100, 5);
      progress[strategy] = { state: 'running' };
      setSteps({ ...progress });
      const { result, error: failure } = await runStrategy({
        dataset: protein,
        seed: start,
        strategy,
        predictor: predictor === 'mixed' && protein !== 'amylase' ? 'augmented' : predictor,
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
        note: `Best ${result.best_observed.toFixed(3)}, ${stopWords[result.stop_reason] ?? result.stop_reason}`,
      };
      setSteps({ ...progress });
    }
    router.push(`/experiments/compare?runs=${ids.join(',')}`);
  }

  return (
    <form className="demo" onSubmit={run} aria-describedby={error ? 'run-error' : undefined}>
      <fieldset className="demo-step" disabled={busy}>
        <legend>
          <span className="step-number">1</span> Protein
        </legend>
        <div className="chips">
          {Object.entries(experimentDatasets).map(([id, name]) => (
            <label key={id} className="chip" title={name}>
              <input
                type="radio"
                name="protein"
                value={id}
                checked={protein === id}
                onChange={() => setProtein(id as ProteinId)}
              />
              <span>{short[id as ProteinId]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="demo-step" disabled={busy}>
        <legend>
          <span className="step-number">2</span> Start
        </legend>
        <div className="seed-input">
          <label htmlFor="seed" className="sr-only">
            Start number
          </label>
          <input
            id="seed"
            inputMode="numeric"
            value={seed}
            onChange={(e) => setSeed(e.target.value.trim())}
            required
          />
          <button
            type="button"
            className="icon-button"
            aria-label="Random start"
            onClick={() => setSeed(String(1 + Math.floor(Math.random() * 9999)))}
          >
            <Shuffle size={16} aria-hidden="true" />
          </button>
        </div>
      </fieldset>

      <div className="demo-step">
        <span className="legend">
          <span className="step-number">3</span> Run
        </span>
        <button type="submit" className="button" disabled={busy}>
          {busy ? (
            <LoaderCircle className="spin" size={18} aria-hidden="true" />
          ) : (
            <Play size={18} aria-hidden="true" />
          )}
          {busy ? 'Running' : 'Run three searches'}
        </button>
      </div>

      <ol
        className="progress-list"
        aria-live="polite"
        hidden={!busy && order.every((k) => steps[k].state === 'waiting')}
      >
        {order.map((strategy) => {
          const step = steps[strategy];
          return (
            <li key={strategy} className={`progress-${step.state}`}>
              <span className="progress-icon" aria-hidden="true">
                {step.state === 'done' ? (
                  <Check size={16} />
                ) : step.state === 'failed' ? (
                  <X size={16} />
                ) : step.state === 'running' ? (
                  <LoaderCircle className="spin" size={16} />
                ) : null}
              </span>
              <strong>{strategies[strategy].name}</strong>
              <span>{step.state === 'running' ? 'Running' : (step.note ?? '')}</span>
            </li>
          );
        })}
      </ol>
      {error && (
        <p id="run-error" className="error" role="alert">
          {error}
        </p>
      )}

      <details className="more-options">
        <summary>Options</summary>
        <label>
          Predictor
          <select
            value={predictor}
            onChange={(e) => setPredictor(e.target.value as typeof predictor)}
            disabled={busy}
          >
            <option value="gp">Language model with honest uncertainty (default)</option>
            <option value="augmented">Language model, earlier version</option>
            <option value="ridge">Five linear models</option>
            <option value="mixed" disabled={protein !== 'amylase'}>
              Linear and neural (Amylase only)
            </option>
          </select>
        </label>
        <label>
          Scoring rule
          <select value={goal} onChange={(e) => setGoal(e.target.value)} disabled={busy}>
            <option value="default">Standard</option>
            {goals?.map((g) => (
              <option key={g.id} value={`${g.id}:${g.sha256}`}>
                {g.input_goal.slice(0, 48)}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={gemini}
            onChange={(e) => setGemini(e.target.checked)}
            disabled={busy}
          />
          Gemini picks fixes (sends warnings to Google, may cost money)
        </label>
        <Link className="text-link" href="/goals">
          Write a goal
        </Link>
      </details>
    </form>
  );
}
