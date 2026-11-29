'use client';

import { useEffect, useState } from 'react';

const C = 110, R = 88;
const point = (frac: number, r = R) => [C + r * Math.cos(Math.PI * (1 - frac)), C - r * Math.sin(Math.PI * (1 - frac))];
const arc = (a: number, b: number) => {
  const [x1, y1] = point(a), [x2, y2] = point(b);
  return `M${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2}`;
};

export default function Gauge({ inside, n, needed }: { inside: number; n: number; needed: number }) {
  const waiting = n < needed;
  const target = waiting ? 0 : inside / n;
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown(target), 60); return () => clearTimeout(t); }, [target]);

  return (
    <svg className="w-gauge" viewBox="0 0 220 168" role="img" aria-label={waiting ? `${n} of ${needed} results needed` : `${inside} of ${n} results inside the likely range`}>
      {waiting ? (
        <>
          <path className="zone" d={arc(0, 1)} stroke="var(--sage-2)" strokeDasharray="3 6" />
          <path className="zone" d={arc(0, Math.max(n / needed, 0.001))} stroke="var(--mint)" />
        </>
      ) : (
        <>
          <path className="zone" d={arc(0, 0.5)} stroke="var(--coral)" />
          <path className="zone" d={arc(0.5, 0.75)} stroke="var(--sun)" />
          <path className="zone" d={arc(0.75, 1)} stroke="var(--chart)" />
          <g className="needle" style={{ transform: `rotate(${180 * shown}deg)` }}>
            <line x1={C} y1={C} x2={C - R + 14} y2={C} stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <circle cx={C} cy={C} r="7" fill="var(--ink)" />
        </>
      )}
      <text x={C} y={142} textAnchor="middle" fontSize="28">{waiting ? `${n} of ${needed}` : `${inside} of ${n}`}</text>
      <text className="cap" x={C} y={160} textAnchor="middle">{waiting ? 'results needed to judge' : 'inside the likely range'}</text>
      {!waiting && (<><text className="cap" x="22" y="128" textAnchor="middle">0</text><text className="cap" x="198" y="128" textAnchor="middle">all</text></>)}
    </svg>
  );
}
