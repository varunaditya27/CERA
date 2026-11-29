'use client';

import { useMemo, useRef, useState } from 'react';
import type { Point, Project } from '@/lib/api';
import { fmt } from '@/lib/format';
import ProjectMap, { type Show } from '@/components/work/ProjectMap';
import { picksOf } from './shared';

const STATE = { measured: { c: '#112e29', l: 'Measured' }, suggested: { c: '#a85a08', l: 'Suggested' }, candidate: { c: '#1767a0', l: 'Not measured' } } as const;

function Plane({ points, sel, onSelect, show }: { points: Point[]; sel: string | null; onSelect: (k: string) => void; show: Show }) {
  const [zoom, setZoom] = useState({ k: 1, x: 0, y: 0 });
  const stdMax = Math.max(...points.map((p) => p.std), 1e-9);
  const size = 360, half = 1.08 / zoom.k;
  const vb = `${zoom.x - half} ${zoom.y - half} ${2 * half} ${2 * half}`;
  const step = (f: number) => setZoom((z) => ({ ...z, k: Math.min(12, Math.max(1, z.k * f)) }));
  const centre = (key: string) => { const p = points.find((q) => q.key === key); if (p) setZoom((z) => ({ ...z, x: p.x, y: -p.y, k: Math.max(z.k, 3) })); };
  const unit = 2.16 / (zoom.k * size);
  return (
    <div className="w-plane">
      <div className="w-plane-tools" role="group" aria-label="Zoom">
        <button className="w-btn quiet small" onClick={() => step(1.5)} aria-label="Zoom in">+</button>
        <button className="w-btn quiet small" onClick={() => step(1 / 1.5)} aria-label="Zoom out">−</button>
        <button className="w-btn quiet small" onClick={() => setZoom({ k: 1, x: 0, y: 0 })}>Reset</button>
        {sel && <button className="w-btn quiet small" onClick={() => centre(sel)}>Centre on selection</button>}
      </div>
      <svg viewBox={vb} className="w-plane-svg" role="img" aria-label={`Scatter of ${points.length} variants by their first two principal components. Zoom ${zoom.k.toFixed(1)} times.`}>
        <line x1={-1.08} x2={1.08} y1={0} y2={0} stroke="var(--spruce-14)" strokeWidth={unit} />
        <line y1={-1.08} y2={1.08} x1={0} x2={0} stroke="var(--spruce-14)" strokeWidth={unit} />
        {points.filter((p) => show[p.state]).map((p) => {
          const r = (p.state === 'candidate' ? 3 + (p.std / stdMax) * 4 : 5) * unit;
          const cx = p.x, cy = -p.y, on = p.key === sel;
          const c = STATE[p.state].c;
          const shape = p.state === 'suggested' ? <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill={c} transform={`rotate(45 ${cx} ${cy})`} /> : p.state === 'candidate' ? <circle cx={cx} cy={cy} r={r} fill="none" stroke={c} strokeWidth={1.6 * unit} /> : <circle cx={cx} cy={cy} r={r} fill={c} />;
          return (
            <g key={p.key} onClick={() => onSelect(p.key)} style={{ cursor: 'pointer' }}>
              <title>{`${p.key}: ${p.state === 'measured' ? `measured ${fmt(p.value)}` : `guess ${fmt(p.value)}`}`}</title>
              {shape}
              {on && <circle cx={cx} cy={cy} r={r * 2.4} fill="none" stroke="var(--ink)" strokeWidth={2.4 * unit} />}
            </g>
          );
        })}
      </svg>
      <p className="w-hint">Position is the first two principal components of each variant&apos;s language-model embedding (mutation-site and whole-sequence), scaled to between −1 and 1. The axes have no units. Close points are similar to the model, not necessarily to each other biologically. Measured is a dot, suggested a diamond, not measured a ring; bigger rings mean more doubt.</p>
    </div>
  );
}

export default function Explorer({ project, points, sel, onSelect, mode, setMode, hot, onShow }: {
  project: Project; points: Point[]; sel: string | null; onSelect: (k: string | null) => void; mode: '2d' | '3d'; setMode: (m: '2d' | '3d') => void; hot: string | null; onShow: (key: string) => void;
}) {
  const [show, setShow] = useState<Show>({ measured: true, candidate: true, suggested: true });
  const [query, setQuery] = useState('');
  const frame = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => (query.trim() ? points.filter((p) => p.key.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8) : []), [points, query]);
  const point = points.find((p) => p.key === sel);
  const round = project.rounds_detail.at(-1);
  const pick = round ? picksOf(round).find((p) => p.key === sel) : undefined;
  const measured = round?.results.find((r) => r.key === sel);

  return (
    <div className="w-explore">
      <section className="w-panel" aria-labelledby="map" ref={frame}>
        <div className="w-sec-head">
          <h2 id="map">Variant explorer</h2>
          <div className="w-actions">
            <div className="w-seg" role="group" aria-label="View"><button aria-pressed={mode === '2d'} onClick={() => setMode('2d')}>2D plane</button><button aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>3D landscape</button></div>
            <button className="w-btn quiet small" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen?.())}>Fullscreen</button>
          </div>
        </div>
        <div className="w-legend">
          {(['measured', 'suggested', 'candidate'] as const).map((k) => (
            <button key={k} aria-pressed={show[k]} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}><i style={{ background: STATE[k].c }} />{STATE[k].l} ({points.filter((p) => p.state === k).length})</button>
          ))}
        </div>
        {mode === '2d' ? <Plane points={points} sel={sel} onSelect={onSelect} show={show} /> : (
          <>
            <div className="w-mapwrap"><ProjectMap points={points} highlight={sel ?? hot} show={show} onSelect={onSelect} /></div>
            <p className="w-hint">Horizontal position is the same principal-component projection as the 2D plane. Height is the guess for unmeasured variants and the measured score for measured ones, so heights of the two kinds are not the same quantity. Drag to turn, scroll to zoom, click a dot to select it. The view does not rotate by itself.</p>
          </>
        )}
      </section>

      <aside className="w-panel" aria-label="Selected variant">
        <h2>Find a variant</h2>
        <div className="w-field"><input className="w-input" aria-label="Search variants" placeholder="Search, for example A12G" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        {matches.length > 0 && <ul className="w-matches">{matches.map((m) => <li key={m.key}><button onClick={() => { onSelect(m.key); setQuery(''); }}><b className="w-key" style={{ minWidth: 0 }}>{m.key}</b><span className="w-hint">{STATE[m.state].l}</span></button></li>)}</ul>}
        {query && matches.length === 0 && <p className="w-hint">No variant matches “{query}”.</p>}
        {point ? (
          <dl className="w-detail">
            <div className="w-sec-head"><h3 className="w-key" style={{ minWidth: 0 }}>{point.key.replaceAll(':', ':​')}</h3><div className="w-actions">{pick && <button className="w-btn quiet small" onClick={() => onShow(point.key)}>Show in rounds</button>}<button className="w-btn quiet small" onClick={() => onSelect(null)}>Clear</button></div></div>
            <dt>Status</dt><dd>{STATE[point.state].l}</dd>
            {point.state === 'measured' ? (<><dt>Measured score</dt><dd>{fmt(point.value)}</dd></>) : (<><dt>Guess</dt><dd>{fmt(point.value)} (likely range {fmt(point.value - 1.645 * point.std)} to {fmt(point.value + 1.645 * point.std)}, before measurement noise)</dd></>)}
            {pick && (<><dt>In round {round!.n}</dt><dd>{pick.reason}. Likely range {fmt(pick.lower)} to {fmt(pick.upper)}.{measured ? ` Measured ${fmt(measured.score)}.` : ''}</dd></>)}
            <dt>Position</dt><dd>{point.x.toFixed(2)}, {point.y.toFixed(2)} on the two components</dd>
          </dl>
        ) : <p className="w-hint">Select a dot, a table row or a search result to see its guess, range and round.</p>}
      </aside>
    </div>
  );
}
