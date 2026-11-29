export const API = process.env.NEXT_PUBLIC_CERA_API ?? 'http://127.0.0.1:8000';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  }).catch((e: Error) => {
    if (e.name === 'AbortError') throw e;
    throw new Error('CERA cannot reach its backend. Start it on port 8000.');
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body?.detail;
    throw new Error(typeof detail === 'string' ? detail : `Request failed (${response.status})`);
  }
  return body as T;
}

export type Status = 'waiting' | 'trusted' | 'drifting' | 'unreliable';

export type Verdict = {
  n: number; status: Status; label: string; reason: string;
  coverage?: number; bias?: number; rank?: number | null; round?: number;
};

export type Pick = {
  key: string; changes: number; mean: number; std: number; lower: number; upper: number; reason: string;
};

export type Result = { key: string; score: number; mean: number; std: number; lower: number; upper: number; in_batch: boolean };

export type Round = {
  n: number; measured_before: number; chosen: 'standard' | 'safer';
  batch: Pick[]; safer: Pick[]; results: Result[]; watch: Verdict | null; best_after?: number;
};

export type Goal = {
  id: string; sha256: string; input_goal: string;
  specification: { terms: Record<string, { weight: number }>; hard_constraints: { max_mutations: number } };
};

export type Summary = {
  id: string; name: string; created: number; status: 'preparing' | 'ready' | 'failed'; error: string | null; stage: string | null;
  variants: number; measured: number; best: number | null; rounds: number; simulate: boolean; watch: Verdict | null;
};

export type Project = Summary & {
  sequence: string; start_best: number | null; model: string; predictor: string; goal: { id: string; text: string } | null; rounds_detail: Round[];
  history: { round: number; best: number | null; status: Status | null }[];
};

export type Point = { key: string; x: number; y: number; state: 'measured' | 'suggested' | 'candidate'; value: number; std: number };
