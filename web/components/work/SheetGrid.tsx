'use client';

import { useMemo, useRef } from 'react';
import { WarningCircle } from '@phosphor-icons/react';

type Row = [string, string];

const INVISIBLE = /[​-‍⁠﻿]/g;
const CHANGE = /^([ACDEFGHIKLMNPQRSTVWY])(\d+)([ACDEFGHIKLMNPQRSTVWY])$/;
const clean = (t: string) => t.replace(INVISIBLE, '').replace(/ /g, ' ').trim();

function split(csv: string) {
  const lines = csv.replace(/^﻿/, '').split(/\r?\n/);
  const comments = lines.filter((l) => l.startsWith('#'));
  const body = lines.filter((l) => l.trim() && !l.startsWith('#'));
  const rows: Row[] = body.slice(/^mutations/i.test(body[0] ?? '') ? 1 : 0).map((l) => { const [m = '', ...s] = l.split(','); return [m, s.join(',')]; });
  return { comments, rows };
}

const join = (comments: string[], rows: Row[]) => {
  const kept = rows.filter(([m, s]) => m || s);
  return kept.length ? [...comments, 'mutations,score', ...kept.map(([m, s]) => `${m},${s}`)].join('\n') : comments.join('\n');
};

export function check(row: Row, sequence: string, seen: Set<string>): string {
  const [m, s] = row;
  if (!m && !s) return '';
  if (!m) return 'Add the change for this score.';
  const parts = m.toUpperCase().split(':');
  for (const part of parts) {
    const f = CHANGE.exec(part);
    if (!f) return `"${part}" is not a change like A12G (letters must be standard amino acids).`;
    if (sequence) {
      const at = Number(f[2]);
      if (at < 1 || at > sequence.length) return `Position ${at} is outside the sequence (1 to ${sequence.length}).`;
      if (sequence[at - 1] !== f[1]) return `Position ${at} is ${sequence[at - 1]}, not ${f[1]}.`;
    }
    if (f[1] === f[3]) return `"${part}" does not change the letter.`;
  }
  const key = parts.sort().join(':');
  if (seen.has(key)) return `${m} appears more than once.`;
  seen.add(key);
  if (s && !Number.isFinite(Number(s))) return `"${s}" is not a number.`;
  return '';
}

export default function SheetGrid({ value, onChange, sequence }: { value: string; onChange: (csv: string) => void; sequence: string }) {
  const { comments, rows } = useMemo(() => split(value), [value]);
  const grid = useRef<HTMLDivElement>(null);
  const shown: Row[] = [...rows, ['', '']];
  const seen = new Set<string>();
  const problems = shown.map((r) => check(r, sequence, seen));

  const set = (row: number, col: number, text: string) => {
    const next = shown.map((r) => [...r] as Row);
    next[row][col] = text;
    onChange(join(comments, next));
  };

  const paste = (e: React.ClipboardEvent, row: number, col: number) => {
    const text = e.clipboardData.getData('text');
    if (!/[\t\n]/.test(text)) return;
    e.preventDefault();
    let lines = clean(text.replace(/\r/g, '')).split('\n').map((l) => l.split(/\t|,/).map(clean));
    if (lines.length && /^mutation/i.test(lines[0][0])) lines = lines.slice(1);
    const next = shown.map((r) => [...r] as Row);
    lines.forEach((cells, i) => {
      if (!next[row + i]) next[row + i] = ['', ''];
      cells.slice(0, 2 - col).forEach((cell, j) => { next[row + i][col + j] = cell; });
    });
    onChange(join(comments, next));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLInputElement>(`[data-r="${Math.min(row + lines.length, next.length)}"][data-c="0"]`)?.focus());
  };

  const move = (e: React.KeyboardEvent, row: number, col: number) => {
    const to = e.key === 'Enter' || e.key === 'ArrowDown' ? [row + 1, col] : e.key === 'ArrowUp' ? [row - 1, col] : null;
    if (!to) return;
    e.preventDefault();
    grid.current?.querySelector<HTMLInputElement>(`[data-r="${to[0]}"][data-c="${to[1]}"]`)?.focus();
  };

  return (
    <div className="w-sheet" ref={grid} role="group" aria-label="Variants table">
      <div className="w-sheet-row w-sheet-head"><span>mutations</span><span>score</span></div>
      <div className="w-sheet-body">
        {shown.map((r, i) => (
          <div key={i} className="w-sheet-row" data-bad={!!problems[i]}>
            {[0, 1].map((c) => (
              <input key={c} data-r={i} data-c={c} value={r[c]} spellCheck={false} aria-label={`${c ? 'Score' : 'Mutations'}, row ${i + 1}`} aria-invalid={!!problems[i]} placeholder={i === 0 && !c ? 'A12G, or A12G:L40V' : i === 0 ? 'blank = not measured' : ''}
                inputMode={c ? 'decimal' : 'text'} onChange={(e) => set(i, c, e.target.value)} onPaste={(e) => paste(e, i, c)} onKeyDown={(e) => move(e, i, c)} />
            ))}
            {problems[i] && <span className="w-sheet-err" title={problems[i]}><WarningCircle size={16} weight="fill" aria-hidden="true" /><span>{problems[i]}</span></span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export const badRows = (csv: string, sequence: string) => {
  const seen = new Set<string>();
  return split(csv).rows.filter((r) => check(r, sequence, seen)).length;
};
