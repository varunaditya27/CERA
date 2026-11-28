'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, plain, type Goal } from '@/lib/api';
import { smooth } from '@/lib/lenis';
import ScenePreset from '@/components/ScenePreset';
import Count from '@/components/Count';
import Band from '@/components/Band';
import Guide from '@/components/Guide';
import Term from '@/components/Term';

const examples = [
  'Find the amylase variant with the highest activity while staying close to known sequences.',
  'Be bold: chase the best variant and accept unfamiliar picks.',
  'Prefer a varied set of picks over one narrow family.',
];

const dials: Record<string, string> = {
  uncertainty_penalty: 'Higher: avoid picks the model is unsure about.',
  distance_penalty: 'Higher: stay close to variants already measured.',
  diversity_bonus: 'Higher: prefer a varied set of picks.',
};

function Recipe({ goal }: { goal: Goal }) {
  const s = goal.specification;
  return (
    <div className="stack enter">
      <p className="soft">You asked: “{goal.input_goal}”</p>
      <div>
        {Object.entries(s.terms).map(([k, t]) => (
          <div className="term" key={k}>
            <div className="term-top"><b>{plain.terms[k] ?? k}</b><span className="num"><Count to={t.weight} decimals={2} /></span></div>
            <div className="track" style={{ ['--w' as string]: t.weight / t.allowed_range[1] }}><i /><em /></div>
            <span className="soft">{dials[k]} Can be set from {t.allowed_range[0]} to {t.allowed_range[1]}.</span>
          </div>
        ))}
      </div>
      <div className="facts">
        <div className="fact"><b>{s.hard_constraints.max_mutations}</b><span>changes allowed per variant</span></div>
        <div className="fact"><b>{s.budget.rounds}</b><span>rounds</span></div>
        <div className="fact"><b>{s.budget.batch_size}</b><span>picks per round</span></div>
        <div className="fact"><b>{s.abstain_after_failed_repairs}</b><span>failed <Term k="repair">fixes</Term> before it stops</span></div>
      </div>
      <p className="hash">Written by {goal.source === 'gemini' ? goal.model : goal.source}</p>
      <div className="btn-row"><Link className="btn" href={`/search?goal=${goal.id}&sha=${goal.sha256}`} data-magnetic>Run it in Search <span className="arrow">→</span></Link></div>
    </div>
  );
}

export default function GoalPage() {
  const [text, setText] = useState('');
  const [saved, setSaved] = useState<Goal[]>([]);
  const [current, setCurrent] = useState<Goal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api<Goal[]>('/api/goals').then((g) => { setSaved(g); setCurrent(g[0] ?? null); }).catch(() => {}); }, []);

  async function compile() {
    setBusy(true); setError('');
    try {
      const g = await api<Goal>('/api/goals', { method: 'POST', body: JSON.stringify({ goal: text.trim() }) });
      setCurrent(g); setSaved((s) => [g, ...s]);
      setTimeout(() => { const el = document.getElementById('recipe'); if (el) (smooth.lenis ? smooth.lenis.scrollTo(el, { offset: -80 }) : el.scrollIntoView({ behavior: 'smooth' })); }, 150);
    } catch (e) {
      const m = (e as Error).message;
      setError(m.startsWith('Gemini could not') ? `${m} It is often a busy moment on Google’s side. Try again.` : m);
    } finally { setBusy(false); }
  }

  return (
    <>
      <ScenePreset name="goal" />
      <section className="stage page-head" data-tone="dark">
        <h1 className="display t-hero" data-split>Say what you want.</h1>
        <div className="row"><p className="lead" data-rise data-delay="0.5">Describe your goal in a sentence. Google’s Gemini AI turns it into a recipe of three dials the search can follow, each with a safe limit.</p></div>
      </section>

      <Band title="Write your goal">
        <Guide steps={[['Write a goal', 'Or tap an example to start.'], ['Compile it', 'Gemini turns the sentence into numbers.'], ['Read the recipe', 'It appears in the next section.']]} />
        <div className="panel dark stack">
          <div className="writer-wrap">
            <label className="label soft" htmlFor="goal">Your goal</label>
            <textarea id="goal" className="writer" placeholder="Find the variant with the highest activity…" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
          </div>
          <div className="cluster">{examples.map((ex) => <button key={ex} className="chip" onClick={() => setText(ex)}>{ex.length > 46 ? ex.slice(0, 44) + '…' : ex}</button>)}</div>
          {error && <p className="err" role="alert">{error}</p>}
          <div className="between">
            <p className="soft" style={{ maxWidth: '44ch' }}>Your sentence is sent to Google Gemini and may bill. The search can only aim to maximise fitness.</p>
            <button className="btn" onClick={compile} disabled={busy || !text.trim()}>{busy ? <>Compiling <i className="pulse" /></> : <>Compile the goal <span className="arrow">→</span></>}</button>
          </div>
        </div>
      </Band>

      <Band id="recipe" tone="sage" title="The recipe" intro="Three dials the search follows, each with a safe limit.">
        <div className="panel stack">
          {busy && <div className="skeleton" style={{ height: 320 }} />}
          {!busy && current && <Recipe key={current.id} goal={current} />}
          {!busy && !current && <p className="soft">Compile a goal and its recipe appears here.</p>}
          {saved.length > 1 && (
            <div className="stack-s"><p className="label">Earlier goals</p>
              <div className="cluster">{saved.map((g, i) => <button key={g.id} className="chip" aria-pressed={current?.id === g.id} onClick={() => setCurrent(g)}>{i + 1}. {g.input_goal.slice(0, 28)}…</button>)}</div></div>
          )}
        </div>
      </Band>
    </>
  );
}
