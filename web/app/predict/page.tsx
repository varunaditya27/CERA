'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, type Prediction } from '@/lib/api';
import { setScene } from '@/lib/scene';
import ScenePreset from '@/components/ScenePreset';
import Count from '@/components/Count';
import Band from '@/components/Band';
import Guide from '@/components/Guide';
import Term from '@/components/Term';

const AA = 'ACDEFGHIKLMNPQRSTVWY'.split('');
const hydrophobic = new Set('AVILMFWC');
const charged = new Set('DEKRH');
const MAX = 4;
const roles: Record<string, string> = {
  fitting: 'The model learned from this exact protein.',
  range_setting: 'This exact protein was held back to set the model’s margin of error.',
  unobserved_in_episode: 'The model has never seen this exact protein.',
};

function verdict(now: Prediction, base: Prediction | null, changes: number) {
  if (!changes || !base) return { head: 'This is the original protein.', body: 'Change a letter above and the model will compare its guess with this one.' };
  const delta = now.mean - base.mean;
  const half = (now.upper - now.lower) / 2;
  const size = Math.abs(delta).toFixed(2);
  if (Math.abs(delta) < half) return { head: 'About the same as the original.', body: `The guess moved by ${size}, less than the model’s own margin of error (±${half.toFixed(2)}). It cannot really tell the two apart.` };
  return delta > 0
    ? { head: 'Predicted to work better.', body: `Up by ${size}, more than the model’s margin of error (±${half.toFixed(2)}). Still only a guess, not a lab result.` }
    : { head: 'Predicted to work worse.', body: `Down by ${size}, more than the model’s margin of error (±${half.toFixed(2)}). Still only a guess, not a lab result.` };
}

function RangeBar({ ref0, now }: { ref0: Prediction | null; now: Prediction }) {
  const vals = [now.lower, now.upper, ref0?.lower ?? now.lower, ref0?.upper ?? now.upper];
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.15 || 0.1;
  const x = (v: number) => 20 + ((v - (lo - pad)) / (hi - lo + pad * 2)) * 460;
  const ease = { transition: 'all .8s cubic-bezier(.22,1,.36,1)' };
  return (
    <svg className="range-svg" viewBox="0 0 500 128" role="img" aria-label={`Likely range from ${now.lower.toFixed(2)} to ${now.upper.toFixed(2)}`}>
      {ref0 && <rect x={x(ref0.lower)} y="22" width={Math.max(2, x(ref0.upper) - x(ref0.lower))} height="14" rx="7" fill="var(--muted-dark)" opacity="0.4" style={ease} />}
      <rect x={x(now.lower)} y="52" width={Math.max(2, x(now.upper) - x(now.lower))} height="26" rx="13" fill="var(--chart)" style={ease} />
      <rect x={x(now.mean) - 2} y="44" width="4" height="42" rx="2" fill="var(--spruce-deep)" style={ease} />
      <text className="tx" x={x(now.lower)} y="104" textAnchor="middle">{now.lower.toFixed(2)}</text>
      <text className="tx" x={x(now.upper)} y="104" textAnchor="middle">{now.upper.toFixed(2)}</text>
      <text className="tx" x="250" y="124" textAnchor="middle">likely range (the dark tick is the guess)</text>
      {ref0 && <text className="tx" x={x(ref0.mean)} y="14" textAnchor="middle">original</text>}
    </svg>
  );
}

export default function Predict() {
  const [reference, setReference] = useState('');
  const [seq, setSeq] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [base, setBase] = useState<Prediction | null>(null);
  const [now, setNow] = useState<Prediction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(0);

  useEffect(() => {
    api<{ sequence: string }>('/api/predictions/amylase/reference')
      .then((r) => { setReference(r.sequence); setSeq(r.sequence.split('')); })
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  const changed = useMemo(() => seq.flatMap((a, i) => (a !== reference[i] ? [i] : [])), [seq, reference]);

  const predict = useCallback(async (s: string, signal: AbortSignal) => {
    setBusy(true); setError('');
    try {
      const p = await api<Prediction>('/api/predictions/amylase', { method: 'POST', body: JSON.stringify({ sequence: s }), signal });
      setNow(p);
      setScene({ rough: Math.min(0.8, (p.upper - p.lower) * 0.9), amp: 0.9 });
      return p;
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message);
    } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    if (!seq.length) return;
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    const id = setTimeout(async () => {
      const p = await predict(seq.join(''), ctl.signal);
      if (p && changed.length === 0) setBase(p);
    }, 500);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [seq, predict, changed.length]);

  const set = (i: number, a: string) => setSeq((s) => s.map((x, j) => (j === i ? a : x)));
  const random = () => {
    const next = reference.split('');
    while (next.filter((a, i) => a !== reference[i]).length < 3) {
      const i = Math.floor(Math.random() * next.length);
      const a = AA[Math.floor(Math.random() * AA.length)];
      if (a !== reference[i]) next[i] = a;
    }
    setSeq(next); setOpen(null);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const cols = getComputedStyle(grid.current!).gridTemplateColumns.split(' ').length;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = Math.min(seq.length - 1, Math.max(0, focus + step));
    setFocus(next);
    (grid.current!.children[next] as HTMLElement).focus();
  };
  const close = () => { setOpen(null); (grid.current?.children[focus] as HTMLElement | undefined)?.focus(); };
  const v = now ? verdict(now, base, changed.length) : null;

  return (
    <>
      <ScenePreset name="predict" />
      <section className="stage page-head" data-tone="dark">
        <h1 className="display t-hero" data-split>Edit a protein.</h1>
        <div className="row">
          <p className="lead" data-rise data-delay="0.5">Change a few letters of an enzyme and see how well the <Term k="model">model</Term> thinks it will work.</p>
          <div className="btn-row" data-rise data-delay="0.7">
            <button className="btn" onClick={random}>Try three random changes <span className="arrow">↻</span></button>
            <button className="btn btn-ghost" onClick={() => { setSeq(reference.split('')); setOpen(null); }} disabled={!changed.length}>Reset</button>
          </div>
        </div>
      </section>

      <Band title="Make your changes">
          <Guide steps={[['Click a letter', 'Each box is one amino acid in the enzyme.'], ['Choose a new one', 'You can change up to four.'], ['Read the guess', 'The panel on the right updates by itself.']]} />
        <div className="predict">
          <div className="stack">
            <div className="between">
              <p className="label">Alpha amylase, an enzyme that breaks down starch</p>
              <p className="soft">{changed.length} of {MAX} changes used</p>
            </div>
            {loadError && <p className="err">{loadError}</p>}
            {!seq.length && !loadError && <div className="skeleton" style={{ height: 420 }} />}
            <div ref={grid} className="seq" role="group" aria-label="Sequence" onKeyDown={onKey}>
              {seq.map((a, i) => (
                <button key={i} className={`res ${hydrophobic.has(reference[i]) ? 'h' : charged.has(reference[i]) ? 'c' : ''} ${a !== reference[i] ? 'on' : ''} ${open === i ? 'pick' : ''}`} style={{ ['--i' as string]: i }}
                  tabIndex={focus === i ? 0 : -1} onFocus={() => setFocus(i)} onClick={() => setOpen(open === i ? null : i)} aria-label={`Position ${i + 1}, ${a}${a !== reference[i] ? `, was ${reference[i]}` : ''}`}>{a}</button>
              ))}
            </div>
            <p className="soft">Lime boxes are your changes.</p>
          </div>

          <aside className="panel dark readout" aria-live="polite">
            <p className="label soft">The model’s guess at <Term k="fitness">fitness</Term></p>
            {!now && !error && <div className="skeleton" style={{ height: 150 }} />}
            {error && <p className="err">{error}</p>}
            {now && v && (
              <>
                <div className="readout-num"><Count to={now.mean} decimals={2} /></div>
                <div className="stack-s">
                  <p className="display t-m">{v.head}</p>
                  <p className="soft">{v.body}</p>
                  {busy && <p className="cluster soft"><i className="pulse" /> Thinking</p>}
                </div>
                <RangeBar ref0={changed.length ? base : null} now={now} />
                <p className="soft">{roles[now.observed_role]}</p>
              </>
            )}
            <p className="soft">Higher is better. Scores are in dataset units, from a development model.</p>
          </aside>
        </div>
      </Band>

      <Band tone="sage" title="How to read the result" intro="The panel always shows three things.">
        <div className="explain">
          <div><h3>The guess</h3><p>One number: how well the model thinks this protein does its job. Higher is better.</p></div>
          <div><h3>The likely range</h3><p>The model’s margin of error. A wide bar means it is unsure about this protein.</p></div>
          <div><h3>The verdict</h3><p>We compare the guess with the original. If the gap is smaller than the margin of error, the model cannot tell them apart.</p></div>
        </div>
      </Band>

      {open !== null && (
        <div className="dock" role="dialog" aria-label={`Choose a letter for position ${open + 1}`} onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
          <div className="between">
            <p><b>Box {open + 1}</b> <span className="soft">was {reference[open]}. Pick a replacement.</span></p>
            <button className="chip" onClick={close}>Done</button>
          </div>
          <div className="aa">
            {AA.map((a) => (
              <button key={a} autoFocus={seq[open] === a} aria-pressed={seq[open] === a} onClick={() => set(open, a)}
                disabled={a !== reference[open] && seq[open] === reference[open] && changed.length >= MAX}>{a}</button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
