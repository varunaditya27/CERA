'use client';

import { useEffect, useState } from 'react';
import StatusIcon from '@/components/StatusIcon';

type Row = { key: string; lo: number; hi: number; mean: number; result: number };

const scenes: { round: string; rows: Row[]; verdict: 'trusted' | 'drifting'; label: string }[] = [
  { round: 'Round 2', verdict: 'trusted', label: 'Trusted', rows: [
    { key: 'K24R', lo: 52, hi: 84, mean: 68, result: 71 }, { key: 'D5E:K195N', lo: 40, hi: 78, mean: 59, result: 55 },
    { key: 'P289R', lo: 45, hi: 70, mean: 57, result: 62 }, { key: 'A218V', lo: 30, hi: 66, mean: 48, result: 52 },
    { key: 'G37D', lo: 58, hi: 92, mean: 75, result: 88 }, { key: 'L258F', lo: 24, hi: 60, mean: 42, result: 80 } ] },
  { round: 'Round 5', verdict: 'drifting', label: 'Drifting', rows: [
    { key: 'S249T', lo: 55, hi: 85, mean: 70, result: 44 }, { key: 'V90L', lo: 48, hi: 78, mean: 63, result: 58 },
    { key: 'T241A', lo: 50, hi: 80, mean: 65, result: 30 }, { key: 'E146G', lo: 40, hi: 72, mean: 56, result: 52 },
    { key: 'M120L', lo: 52, hi: 82, mean: 67, result: 26 }, { key: 'F215L', lo: 36, hi: 70, mean: 53, result: 60 } ] },
];

export default function HeroDemo() {
  const [scene, setScene] = useState(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(6); return; }
    const tick = setInterval(() => setShown((n) => (n >= 6 + 5 ? 0 : n + 1)), 650);
    return () => clearInterval(tick);
  }, []);
  useEffect(() => { if (shown === 0) setScene((s) => (s + 1) % scenes.length); }, [shown]);

  const { round, rows, verdict, label } = scenes[scene];
  const visible = Math.min(shown, 6);
  const inside = rows.slice(0, visible).filter((r) => r.result >= r.lo && r.result <= r.hi).length;
  const done = shown >= 6;

  return (
    <div className="demo" role="img" aria-label="Example round: ten guesses with likely ranges, then the results land and CERA gives a verdict.">
      <div className="demo-top"><b>{round}</b><span className="demo-live"><span className="pulse" aria-hidden="true" />Results arriving</span></div>
      {rows.map((r, i) => (
        <div className="demo-row" key={r.key}>
          <span>{r.key}</span>
          <span className="demo-track">
            <i style={{ left: `${r.lo}%`, width: `${r.hi - r.lo}%` }} />
            <em style={{ left: `${r.mean}%` }} />
            <b className={`${i < visible ? 'on' : ''} ${r.result >= r.lo && r.result <= r.hi ? 'in' : 'out'}`} style={{ left: `${r.result}%` }} />
          </span>
        </div>
      ))}
      <div className="demo-foot">
        <span>{visible ? `${inside} of ${visible} inside the range` : 'Waiting for results'}</span>
        <span className={`pill ${verdict}`} data-hidden={!done}><StatusIcon status={verdict} />{label}</span>
      </div>
    </div>
  );
}
