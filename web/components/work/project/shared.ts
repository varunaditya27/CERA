import type { Pick, Project, Result, Round } from '@/lib/api';

export const MIN_RESULTS = 5;
export const picksOf = (r: Round): Pick[] => (r.chosen === 'safer' ? r.safer : r.batch);

export function domain(project: Project): [number, number] {
  const values = project.rounds_detail.flatMap((r) => [...r.batch, ...r.safer].flatMap((p) => [p.lower, p.upper]).concat(r.results.map((x) => x.score)));
  return values.length ? [Math.min(...values), Math.max(...values)] : [0, 1];
}

export const flatResults = (project: Project): (Result & { round: number })[] =>
  project.rounds_detail.flatMap((r) => r.results.map((x) => ({ ...x, round: r.n })));

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}
