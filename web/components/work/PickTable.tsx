'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle, WarningDiamond } from '@phosphor-icons/react';
import type { Pick, Result } from '@/lib/api';
import { fmt } from '@/lib/format';

function RangeBar({ row, lo, hi, result }: { row: Pick; lo: number; hi: number; result?: Result }) {
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo || 1)) * 100))}%`;
  const inside = result ? result.lower <= result.score && result.score <= result.upper : true;
  return (
    <div className="w-range" role="img" aria-label={`Likely range ${fmt(row.lower)} to ${fmt(row.upper)}${result ? `, measured ${fmt(result.score)}, ${inside ? 'inside' : 'outside'}` : ''}`}>
      <i style={{ left: at(row.lower), width: `calc(${at(row.upper)} - ${at(row.lower)})` }} />
      <em style={{ left: at(row.mean) }} />
      {result && <b className={inside ? '' : 'miss'} style={{ left: at(result.score) }} />}
    </div>
  );
}

type Key = 'order' | 'guess' | 'doubt' | 'key';

export default function PickTable({ rows, results, drafts, edit, hot, onHot, onSelect, bad, domain, flag, focus }: {
  rows: Pick[]; results: Result[]; drafts: Record<string, string> | null; edit: (key: string, value: string) => void;
  hot: string | null; onHot: (key: string | null) => void; onSelect?: (key: string) => void; bad: Set<string>;
  domain: [number, number]; flag?: (key: string) => string | null; focus?: string | null;
}) {
  const [sort, setSort] = useState<{ by: Key; dir: 1 | -1 }>({ by: 'order', dir: 1 });
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) wrap.current?.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focus]);
  const done = new Map(results.map((r) => [r.key, r]));
  const shown = useMemo(() => {
    const out = rows.map((r, i) => ({ r, i }));
    const value = (x: { r: Pick; i: number }) => (sort.by === 'guess' ? x.r.mean : sort.by === 'doubt' ? x.r.upper - x.r.lower : sort.by === 'key' ? x.r.key : x.i);
    return out.sort((a, b) => (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0) * sort.dir).map((x) => x.r);
  }, [rows, sort]);
  const head = (by: Key, label: string, right = false) => (
    <th className={right ? 'r' : undefined} aria-sort={sort.by === by ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="w-sort" onClick={() => setSort((s) => ({ by, dir: s.by === by ? (s.dir === 1 ? -1 : 1) : by === 'order' || by === 'key' ? 1 : -1 }))}>{label}{sort.by === by && (sort.dir === 1 ? <ArrowUp size={12} weight="bold" aria-hidden="true" /> : <ArrowDown size={12} weight="bold" aria-hidden="true" />)}</button>
    </th>
  );
  return (
    <div className="w-table-wrap" tabIndex={0} role="region" aria-label="Variants" ref={wrap}>
      <table className="w-table">
        <thead><tr>{head('key', 'Variant')}{head('guess', 'Guess', true)}{head('doubt', 'Likely range')}<th className="r">Result</th></tr></thead>
        <tbody>
          {shown.map((r, i) => {
            const result = done.get(r.key);
            const hit = result ? result.lower <= result.score && result.score <= result.upper : null;
            const note = flag?.(r.key);
            return (
              <tr key={r.key} data-key={r.key} style={{ ['--i' as string]: i }} data-hot={hot === r.key} onMouseEnter={() => onHot(r.key)} onMouseLeave={() => onHot(null)} onFocus={() => onHot(r.key)} onBlur={() => onHot(null)}>
                <td className="w-key">
                  {onSelect ? <button className="w-keybtn" onClick={() => onSelect(r.key)} title="Show in the explorer">{r.key.replaceAll(':', ':​')}</button> : r.key.replaceAll(':', ':​')}
                  <small>{r.changes} {r.changes === 1 ? 'change' : 'changes'}. {r.reason}{note ? ` ${note}` : ''}</small>
                </td>
                <td className="r">{fmt(r.mean)}<small className="w-sm">{fmt(r.lower)} to {fmt(r.upper)}</small></td>
                <td><RangeBar row={r} lo={domain[0]} hi={domain[1]} result={result} /></td>
                <td className="r">
                  {result ? (<><b>{fmt(result.score)}</b><br /><span className={`w-mark ${hit ? 'in' : 'out'}`}>{hit ? <><CheckCircle size={14} weight="fill" aria-hidden="true" /> Inside</> : <><WarningDiamond size={14} weight="fill" aria-hidden="true" /> Outside</>}</span></>) : drafts ? (
                    <input className="w-input num" inputMode="decimal" aria-label={`Result for ${r.key}`} aria-invalid={bad.has(r.key)} value={drafts[r.key] ?? ''} onChange={(e) => edit(r.key, e.target.value)} />
                  ) : <span className="w-hint">Not measured</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
