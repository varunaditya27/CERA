export const API = process.env.NEXT_PUBLIC_CERA_API ?? 'http://127.0.0.1:8000';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  }).catch((e: Error) => {
    if (e.name === 'AbortError') throw e;
    throw new Error('The API on port 8000 is not answering.');
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body?.detail;
    throw new Error(typeof detail === 'string' ? detail : `Request failed (${response.status})`);
  }
  return body as T;
}

export type Dataset = {
  id: string; name: string; source: string; purpose: string; shift: string;
  split: string; note: string; variants: number | null; available: boolean;
};

export type Run = {
  status: string; id: string; dataset?: string; goal_id?: string | null; predictor?: string;
  seed?: number; repair?: boolean; stop_early?: boolean; gemini?: boolean;
  provider_attempts?: number; provider_fallbacks?: number;
  new_measurements?: number; best_observed?: number; stop_reason?: string;
  covered?: number; range_count?: number; mean_range_width?: number;
  warnings?: Record<string, number>; accepted_repairs?: number;
};

export type Measurement = { id: string; score: number; prediction: number; lower: number; upper: number };
export type Attempt = { term: string; proposed_weight: number; accepted: boolean; checks: Record<string, boolean> };
export type Batch = {
  round: number;
  measurements: Measurement[];
  warnings: { type: string; status: string }[];
  repairs: { warning: string; status: string; attempts: Attempt[]; advice_source: string | null }[];
};
export type Review = {
  summary: Run;
  batches: Batch[];
  curve: { new_measurements: number; best_observed: number }[];
  pool_best: number;
  specification: Spec;
  goal: string | null;
};

export type Spec = {
  goal: string;
  terms: Record<string, { weight: number; allowed_range: [number, number] }>;
  hard_constraints: { max_mutations: number };
  budget: { rounds: number; batch_size: number };
  abstain_after_failed_repairs: number;
};

export type Goal = { id: string; sha256: string; source: string; specification: Spec; input_goal: string; model: string };

export type Mixed = {
  pairs: number; mixed_higher: number; ties: number; ridge_higher: number;
  methods: Record<'mixed' | 'ridge', { covered: number; measured: number; mean_width: number; mean_seconds: number }>;
  audit_sha256: string;
};

export type Prediction = { mean: number; lower: number; upper: number; observed_role: string; representation_source: string; model_sha256: string };
export type Audit = { id: string; selections_checked: number; repair_replays_checked: number; predictors_refitted: boolean; recorded_predictions_used: boolean };

export const plain = {
  checks: {
    allowed_change_and_constraints: 'Stays inside the allowed range',
    counterexamples_displaced: 'Removes the picks that caused the warning',
    calibration_coverage: 'Keeps the model’s ranges trustworthy',
    earlier_rank_preserved: 'Does not scramble earlier picks',
  } as Record<string, string>,
  warnings: {
    constraint: 'A pick breaks a rule',
    support_shift: 'Picks sit far from anything measured',
    coverage: 'Real results fall outside the ranges',
    disagreement: 'The model’s members disagree',
    diversity: 'Picks are too alike',
    evidence: 'Not enough evidence yet',
  } as Record<string, string>,
  terms: {
    uncertainty_penalty: 'Distrust of uncertain guesses',
    distance_penalty: 'Pull toward known variants',
    diversity_bonus: 'Reward for varied picks',
  } as Record<string, string>,
  stop: {
    budget_exhausted: 'Used all of its lab tests',
    failed_repairs: 'Stopped early: none of its fixes passed the checks',
  } as Record<string, string>,
};
