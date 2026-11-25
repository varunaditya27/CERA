'use server';
import { revalidatePath } from 'next/cache';
import type { Experiment } from '../../lib/experiments';
import { experimentDatasets, type Strategy } from '../../lib/experiment-datasets';

export type RunRequest = {
  dataset: string;
  seed: number;
  strategy: Strategy;
  predictor: 'ridge' | 'mixed' | 'augmented' | 'gp';
  gemini: boolean;
  goal: string;
};
export type RunResult = { result?: Experiment; error?: string };

export async function runStrategy(request: RunRequest): Promise<RunResult> {
  const { dataset, seed, strategy, predictor, gemini, goal } = request;
  if (!Object.hasOwn(experimentDatasets, dataset)) return { error: 'Choose one of the listed proteins.' };
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647)
    return { error: 'The starting sample must be a whole number from 0 to 2,147,483,647.' };
  if (!['fixed', 'repair', 'keep'].includes(strategy)) return { error: 'Unknown strategy.' };
  if (
    !['ridge', 'mixed', 'augmented', 'gp'].includes(predictor) ||
    (predictor === 'mixed' && dataset !== 'amylase')
  )
    return { error: 'The model with neural networks is available for Alpha amylase only.' };
  if (goal !== 'default' && !/^[0-9a-f]{32}:[0-9a-f]{64}$/.test(goal))
    return { error: 'Choose a valid saved goal.' };
  const [goalId, goalSha] = goal === 'default' ? [null, null] : goal.split(':');
  const repair = strategy !== 'fixed';
  try {
    const response = await fetch(
      `${process.env.CERA_API_URL || 'http://127.0.0.1:8000'}/api/experiments/${encodeURIComponent(dataset)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seed,
          repair,
          stop_early: strategy !== 'keep',
          gemini: repair && gemini,
          predictor,
          goal_id: goalId,
          goal_sha256: goalSha,
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(180000),
      },
    );
    revalidatePath('/experiments');
    if (response.status === 503)
      return { error: 'Gemini is not set up. Add the key and model to backend/.env.' };
    if (response.status === 409) {
      const body = await response.json();
      return {
        error:
          body.detail === 'Saved goal is missing or has changed.'
            ? 'The saved goal changed or is missing. Review it again on the goals page.'
            : 'Another search is already running. Wait for it to finish, then try again.',
      };
    }
    if (!response.ok)
      return { error: 'The search did not finish. Any partial record was kept for inspection.' };
    return { result: (await response.json()) as Experiment };
  } catch {
    return { error: 'The research server did not answer. Check that the backend is running on port 8000.' };
  }
}
