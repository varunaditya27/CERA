import type { Pick, Project, Round } from '@/lib/api';
import { fmt } from '@/lib/format';
import { picksOf } from '@/components/work/project/shared';

export type Part = string | { key: string };
export type Answer = Part[];

const KEY = /[A-Za-z]\d+[A-Za-z](?::[A-Za-z]\d+[A-Za-z])*/g;
const inside = (r: { lower: number; upper: number; score: number }) => r.lower <= r.score && r.score <= r.upper;

function about(project: Project, key: string): Answer {
  for (const round of [...project.rounds_detail].reverse()) {
    const pick: Pick | undefined = picksOf(round).find((p) => p.key === key);
    if (!pick) continue;
    const result = round.results.find((r) => r.key === key);
    const out: Answer = [{ key }, ` was picked in round ${round.n}. ${pick.reason}. `, `The guess was ${fmt(pick.mean)}, likely range ${fmt(pick.lower)} to ${fmt(pick.upper)}. `];
    out.push(result ? `You measured ${fmt(result.score)}, which is ${inside(result) ? 'inside' : 'outside'} the range.` : 'It has not been measured yet.');
    return out;
  }
  return [{ key }, ' has not been picked in any round yet. Open it in the Explorer to see its guess.'];
}

function verdict(project: Project): Answer {
  const rounds = project.rounds_detail.filter((r) => r.watch);
  const last = rounds.at(-1)?.watch;
  if (!last) return ['Watch has no verdict yet. It needs at least a few measured results from a round.'];
  const out: Answer = [`Watch says "${last.label}" after round ${last.round ?? rounds.at(-1)!.n}. ${last.reason} `];
  if (last.coverage !== undefined) out.push(`${Math.round(last.coverage * 100)}% of results fell inside their likely range. `);
  if (typeof last.rank === 'number') out.push(`Guesses and results agree in order at ${fmt(last.rank)} (1 is perfect). `);
  const worst = [...(rounds.at(-1) as Round).results].filter((r) => !inside(r)).sort((a, b) => Math.abs(b.score - b.mean) - Math.abs(a.score - a.mean)).slice(0, 3);
  if (worst.length) { out.push('Biggest misses: '); worst.forEach((r, i) => out.push({ key: r.key }, i < worst.length - 1 ? ', ' : '.')); }
  return out;
}

function progress(project: Project): Answer {
  if (project.best === null) return ['No variant has a score yet.'];
  const gain = project.start_best !== null ? project.best - project.start_best : 0;
  return [`The best score is ${fmt(project.best)} after ${project.rounds} ${project.rounds === 1 ? 'round' : 'rounds'}${project.start_best !== null ? `, ${gain > 0 ? `up ${fmt(gain)} from` : 'the same as'} the starting best of ${fmt(project.start_best)}` : ''}.`];
}

function next(project: Project): Answer {
  const round = project.rounds_detail.at(-1);
  if (!round) return ['There is no round yet.'];
  const open = round.results.length === 0;
  const out: Answer = [open ? `Round ${round.n} suggests testing: ` : `Round ${round.n} suggested: `];
  const picks = picksOf(round);
  picks.forEach((p, i) => out.push({ key: p.key }, i < picks.length - 1 ? ', ' : '.'));
  return out;
}

export const suggestions = ['Why is Watch worried?', 'What should I test next?', 'How much have we improved?'];

export function answer(project: Project, question: string): Answer {
  const q = question.toLowerCase();
  const keys = [...new Set((question.match(KEY) ?? []).map((k) => k.toUpperCase()))];
  if (keys.length) return keys.flatMap((k, i) => (i ? ['\n', ...about(project, k)] : about(project, k)));
  if (/drift|watch|trust|reliab|verdict|worr|warn|hold/.test(q)) return verdict(project);
  if (/best|progress|improv|gain|better/.test(q)) return progress(project);
  if (/next|pick|test|measure|suggest|choose/.test(q)) return next(project);
  return ['I can answer from this protein\'s recorded numbers. Try a variant name like ', { key: project.rounds_detail.at(-1)?.batch[0]?.key ?? 'A12G' }, ', or ask about the verdict, the best score or the next picks.'];
}
