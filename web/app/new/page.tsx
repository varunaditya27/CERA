'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, API, type Goal } from '@/lib/api';
import { UploadSimple } from '@phosphor-icons/react';
import SheetGrid, { badRows } from '@/components/work/SheetGrid';

const AMINO = /^[ACDEFGHIKLMNPQRSTVWY]*$/;
const MIN = 10;
const DRAFT = 'cera-new-project';

function inspect(text: string) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const embedded = lines.find((l) => /^#\s*sequence\s*:/i.test(l))?.split(':').slice(1).join(':').replace(/\s/g, '').toUpperCase() ?? '';
  const body = lines.filter((l) => l.trim() && !l.startsWith('#'));
  const header = (body[0] ?? '').split(',').map((h) => h.trim().toLowerCase());
  const rows = body.slice(1);
  const scoreAt = header.indexOf('score');
  const scored = scoreAt < 0 ? 0 : rows.filter((r) => (r.split(',')[scoreAt] ?? '').trim() !== '').length;
  return { embedded, columns: header.includes('mutations') && scoreAt >= 0, rows: rows.length, scored, blank: rows.length - scored };
}

export default function NewProject() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [fileName, setFileName] = useState('');
  const [sequence, setSequence] = useState('');
  const [csv, setCsv] = useState('');
  const [over, setOver] = useState(false);
  const [simulate, setSimulate] = useState(true);
  const [start, setStart] = useState(40);
  const [goalOn, setGoalOn] = useState(false);
  const [goalText, setGoalText] = useState('');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalBusy, setGoalBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api<{ goal: boolean }>('/api/features').then((f) => setGoalOn(f.goal)).catch(() => setGoalOn(false)); }, []);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null');
      if (d) { setName(d.name ?? ''); setSequence(d.sequence ?? ''); setGoalText(d.goalText ?? ''); setCsv(d.csv ?? ''); setFileName(d.fileName ?? ''); if (d.csv || d.name) setRestored(true); }
    } catch { /* no saved draft */ }
  }, []);
  useEffect(() => {
    try {
      const keep = csv.length < 1_500_000;
      localStorage.setItem(DRAFT, JSON.stringify({ name, sequence, goalText, csv: keep ? csv : '', fileName: keep ? fileName : '' }));
    } catch { /* storage unavailable */ }
  }, [name, sequence, goalText, csv, fileName]);

  const info = useMemo(() => inspect(csv), [csv]);
  const typed = sequence.replace(/\s/g, '').toUpperCase().replace(/^>.*$/m, '');
  const letters = (typed || info.embedded);
  const allScored = info.rows > 0 && info.blank === 0;
  const seqBad = letters && !AMINO.test(letters);
  const problems: string[] = [];
  if (csv && !info.columns) problems.push('The table needs two columns named "mutations" and "score".');
  if (csv && info.columns && info.scored < MIN) problems.push(`At least ${MIN} rows need a score. This file has ${info.scored}.`);
  if (csv && info.columns && info.rows > 3000) problems.push('The file has more than 3,000 variants.');
  if (csv && !letters) problems.push('Add the starting sequence.');
  if (seqBad) problems.push('The sequence has letters that are not the 20 standard amino acids.');
  if (letters.length > 1000) problems.push('The sequence is longer than 1,000 letters.');
  if (allScored && simulate && start >= info.rows) problems.push('Start with fewer measured variants than the file has.');
  if (goalOn && goalText.trim() && !goal) problems.push('Review the goal before adding the protein, or clear it.');
  if (allScored && !simulate) problems.push('Every row has a score. Turn on "Simulate a lab" or blank the scores you have not measured.');
  const bad = badRows(csv, letters);
  if (bad) problems.push(`${bad} ${bad === 1 ? 'row has' : 'rows have'} a problem. Fix the marked cells.`);
  const ready = !!csv && !!name.trim() && problems.length === 0;

  async function read(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) { setError('That file is larger than 2 MB.'); return; }
    setError('');
    setCsv(await file.text());
    setFileName(file.name);
    if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
  }

  async function compile() {
    setGoalBusy(true);
    setError('');
    try { setGoal(await api<Goal>('/api/goals', { method: 'POST', body: JSON.stringify({ goal: goalText }) })); }
    catch (e) { setGoal(null); setError((e as Error).message); }
    finally { setGoalBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const made = await api<{ id: string }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name, sequence: typed, csv, hide_scores: allScored && simulate ? start : null, goal_id: goal?.id ?? null, goal_sha256: goal?.sha256 ?? null }),
      });
      try { localStorage.removeItem(DRAFT); } catch { /* storage unavailable */ }
      router.push(`/app/${made.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="w-enter" style={{ display: 'grid', gap: 'clamp(1.25rem, 2.5vw, 2rem)' }}>
      <div><h1>Add protein</h1><p className="w-sub" style={{ marginTop: '0.5rem', maxWidth: '60ch' }}>Your file stays on this computer. CERA looks for variants with higher scores, so the score must be a measure where more is better. Only goal text, if you review one, is sent to Google.</p></div>
      {restored && <p className="w-note" role="status">Restored your unfinished draft. <button className="w-sort" onClick={() => { try { localStorage.removeItem(DRAFT); } catch { /* storage unavailable */ } setName(''); setSequence(''); setGoalText(''); setCsv(''); setFileName(''); setGoal(null); setRestored(false); }}>Start over</button></p>}
      <div className="w-new">
        <form className="w-form" onSubmit={submit} noValidate>
          <section className="w-fs" style={{ ['--i' as string]: 0 }}>
            <div className="w-fs-head"><span>1</span><h2>Name</h2></div>
            <input className="w-input" aria-label="Protein name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="For example: Amylase round 1" />
          </section>

          <section className="w-fs" style={{ ['--i' as string]: 1 }}>
            <div className="w-fs-head"><span>2</span><h2>Variants</h2></div>
            <SheetGrid value={csv} onChange={setCsv} sequence={letters} />
            <label className="w-drop slim" data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); }}>
              <input type="file" accept=".csv,text/csv,text/plain" aria-label="Variants file" onChange={(e) => read(e.target.files?.[0])} />
              <UploadSimple size={20} aria-hidden="true" />
              <span>{fileName ? `Loaded ${fileName}. Choose another to replace it.` : 'Paste from a spreadsheet above, or drop a CSV file here.'}</span>
            </label>
            {csv && (
              <div className="w-chips" aria-live="polite">
                <span className="w-chip">{info.rows} variants</span>
                <span className={`w-chip ${info.scored >= MIN ? 'ok' : 'bad'}`}>{info.scored} with a score</span>
                <span className="w-chip">{info.blank} to pick from</span>
              </div>
            )}
            {allScored && (
              <div className="w-safer-note" style={{ display: 'grid', gap: '0.6rem' }}>
                <label className="w-check"><input type="checkbox" checked={simulate} onChange={(e) => setSimulate(e.target.checked)} />Simulate a lab</label>
                <span>Every row has a score, so CERA can play the lab: it shows only the first measured variants and reveals the rest when you ask.</span>
                {simulate && <label className="w-field"><span>Measured at the start</span><input className="w-input num" type="number" min={MIN} max={info.rows - 1} value={start} onChange={(e) => setStart(Number(e.target.value))} /></label>}
              </div>
            )}
          </section>

          <section className="w-fs" style={{ ['--i' as string]: 2 }}>
            <div className="w-fs-head"><span>3</span><h2>Starting sequence</h2></div>
            {info.embedded && !typed ? (
              <div className="w-chips"><span className="w-chip ok">Found in the file, {info.embedded.length} letters</span></div>
            ) : (
              <textarea className="w-input" aria-label="Starting sequence" aria-invalid={!!seqBad} value={sequence} onChange={(e) => setSequence(e.target.value)} placeholder="Paste the sequence, one letter per amino acid" spellCheck={false} />
            )}
            {typed && <p className="w-hint">{typed.length} letters</p>}
          </section>

          {goalOn && (
            <section className="w-fs" style={{ ['--i' as string]: 3 }}>
              <details>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Describe a goal (optional)</summary>
                <div className="w-field" style={{ marginTop: '0.9rem' }}>
                  <textarea className="w-input" aria-label="Goal" style={{ fontFamily: 'var(--f-text)', fontSize: '1rem' }} value={goalText} onChange={(e) => { setGoalText(e.target.value); setGoal(null); }} maxLength={1000} placeholder="For example: prefer variants with few changes and avoid risky guesses." />
                  <span className="w-hint">The text goes to Google Gemini and may be billed. It only changes conservative scoring. Change the text and you must review it again.</span>
                  <div className="w-actions"><button type="button" className="w-btn quiet small" onClick={compile} disabled={goalBusy || !goalText.trim()}>{goalBusy ? <><span className="spin" />Reading</> : 'Review goal'}</button></div>
                  {goal && <p className="w-safer-note">Conservative scoring will weigh doubt at {goal.specification.terms.uncertainty_penalty.weight}, distance from measured variants at {goal.specification.terms.distance_penalty.weight} and variety at {goal.specification.terms.diversity_bonus.weight}, and skip variants with more than {goal.specification.hard_constraints.max_mutations} changes.</p>}
                </div>
              </details>
            </section>
          )}

          {problems.length > 0 && <ul className="w-err" role="alert" style={{ margin: 0, listStyle: 'none', display: 'grid' }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          {error && <p className="w-err" role="alert">{error}</p>}
          <div className="w-actions"><button className="w-btn" disabled={!ready || busy}>{busy ? <><span className="spin" />Saving</> : 'Add protein'}</button>{!csv && <span className="w-hint">Add your variants to continue.</span>}</div>
        </form>

        <aside className="w-side-card" aria-label="File format">
          <h2 style={{ fontSize: '1.5rem' }}>What the file looks like</h2>
          <pre><span className="h">mutations,score</span>{'\nA12G,0.82\nL40V,0.41\nA12G:L40V,0.97\nK55R,'}<span className="blank">blank</span>{'\nD90E,'}<span className="blank">blank</span></pre>
          <ul>
            <li>A change is letter, position, letter. Positions count from 1.</li>
            <li>Join several changes with a colon.</li>
            <li>Higher scores are better.</li>
            <li>Blank scores are the variants CERA can pick from.</li>
            <li>The starting sequence can be the first line: <code># sequence: MKT...</code></li>
          </ul>
          <a href={`${API}/api/examples/ired/file`}>Download an example file</a>
        </aside>
      </div>
    </div>
  );
}
