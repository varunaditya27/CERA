'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, API, type Goal } from '@/lib/api';

function countRows(text: string) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).slice(1);
  return { rows: lines.length, scored: lines.filter((l) => (l.split(',')[1] ?? '').trim() !== '').length };
}

export default function NewProject() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [sequence, setSequence] = useState('');
  const [csv, setCsv] = useState('');
  const [hide, setHide] = useState(false);
  const [start, setStart] = useState(40);
  const [goalOn, setGoalOn] = useState(false);
  const [goalText, setGoalText] = useState('');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [goalBusy, setGoalBusy] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ goal: boolean }>('/api/features').then((f) => setGoalOn(f.goal)).catch(() => {});
  }, []);

  const counts = useMemo(() => countRows(csv), [csv]);
  const allScored = counts.rows > 0 && counts.rows === counts.scored;

  async function readFile(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
  }

  async function compile() {
    setGoalBusy(true);
    setError('');
    try {
      setGoal(await api<Goal>('/api/goals', { method: 'POST', body: JSON.stringify({ goal: goalText }) }));
    } catch (e) {
      setGoal(null);
      setError((e as Error).message);
    } finally {
      setGoalBusy(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const made = await api<{ id: string }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name, sequence, csv, hide_scores: hide && allScored ? start : null,
          goal_id: goal?.id ?? null, goal_sha256: goal?.sha256 ?? null,
        }),
      });
      router.push(`/app/${made.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="w-head"><h1>New project</h1></div>
      <form className="w-form" onSubmit={submit}>
        <label className="w-field"><span>Name</span>
          <input className="w-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
        </label>

        <div className="w-field">
          <label htmlFor="file">Variants file (CSV)</label>
          <input id="file" className="w-input" type="file" accept=".csv,text/csv,text/plain" aria-describedby="file-hint" onChange={(e) => readFile(e.target.files?.[0])} />
          <span id="file-hint" className="w-hint">Two columns: <code>mutations</code> and <code>score</code>. Leave the score blank for variants you have not measured. Changes look like <code>A12G</code>, joined with a colon: <code>A12G:L40V</code>. At least 10 rows need a score. <a className="inline" href={`${API}/api/examples/ired/file`}>Download an example file</a>; it also shows how to carry the starting sequence in the file.</span>
        </div>

        <label className="w-field"><span>Starting sequence</span>
          <textarea className="w-input" value={sequence} onChange={(e) => setSequence(e.target.value)} placeholder="Paste the sequence, or leave empty if the file has a # sequence: line" spellCheck={false} />
        </label>

        {csv && <p className="w-note">{counts.rows} variants read, {counts.scored} with a score.</p>}

        {allScored && (
          <div className="w-card white">
            <label className="w-check"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /><span>Simulate a lab: hide most scores</span></label>
            <p className="w-hint">Every row has a score, so CERA can pretend to be the lab. It shows you only the first {start} and reveals the rest when you ask.</p>
            {hide && <label className="w-field"><span>Measured at the start</span><input className="w-input num" type="number" min={10} max={Math.max(10, counts.rows - 1)} value={start} onChange={(e) => setStart(Number(e.target.value))} /></label>}
          </div>
        )}

        {goalOn && (
          <details className="w-details">
            <summary>Describe a goal (optional)</summary>
            <div className="w-field">
              <textarea className="w-input" style={{ fontFamily: 'var(--f-text)', fontSize: '1rem' }} value={goalText} onChange={(e) => setGoalText(e.target.value)} maxLength={1000} placeholder="For example: prefer variants with few changes, and avoid risky guesses." />
              <span className="w-hint">Your text is sent to Google Gemini. It only adjusts safer scoring. Review the result before you use it.</span>
              <div className="w-actions"><button type="button" className="w-btn quiet small" onClick={compile} disabled={goalBusy || !goalText.trim()}>{goalBusy ? 'Reading your goal…' : 'Review goal'}</button></div>
              {goal && (
                <p className="w-note">Safer scoring will weigh doubt at {goal.specification.terms.uncertainty_penalty.weight}, distance from measured variants at {goal.specification.terms.distance_penalty.weight} and variety at {goal.specification.terms.diversity_bonus.weight}. It will skip variants with more than {goal.specification.hard_constraints.max_mutations} changes.</p>
              )}
            </div>
          </details>
        )}

        {error && <p className="w-err" role="alert">{error}</p>}
        <div className="w-actions"><button className="w-btn" disabled={busy || !csv || !name.trim()}>{busy ? 'Saving…' : 'Create project'}</button></div>
      </form>
    </>
  );
}
