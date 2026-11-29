'use client';

import { ViewTransition, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type Summary } from '@/lib/api';
import Pill from '@/components/work/Pill';
import { FolderSimpleDashed } from '@phosphor-icons/react';
import { useToast } from '@/components/work/Toast';
import { fmt } from '@/lib/format';

type Example = { id: string; name: string };
const look: Record<string, { cls: string; color: string; text: string }> = {
  ired: { cls: 'ex-a', color: '#0f5e4f', text: 'An enzyme. Scores range from about -5 to 5.' },
  'hydro-P0A9X9': { cls: 'ex-b', color: '#1d5fa8', text: 'Changes in a protein\'s hydrophobic core.' },
  amylase: { cls: 'ex-c', color: '#8f4a00', text: 'An enzyme that breaks down starch.' },
};

export default function Projects() {
  const router = useRouter();
  const toast = useToast();
  const [projects, setProjects] = useState<Summary[] | null>(null);
  const [examples, setExamples] = useState<Example[]>([]);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState('');

  const load = useCallback(() => {
    setError('');
    api<Summary[]>('/api/projects').then(setProjects).catch((e: Error) => { setError(e.message); setProjects([]); });
    api<Example[]>('/api/examples').then(setExamples).catch((e: Error) => setError(`Examples could not be loaded. ${e.message}`));
  }, []);
  useEffect(load, [load]);

  async function open(id: string) {
    setStarting(id);
    try {
      const made = await api<{ id: string }>('/api/projects/example', { method: 'POST', body: JSON.stringify({ dataset: id }) });
      router.push(`/app/${made.id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
      setStarting('');
    }
  }

  return (
    <div className="w-enter" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 'clamp(1.25rem, 2.5vw, 2rem)' }}>
      <div className="w-head" style={{ ['--i' as string]: 0 }}>
        <div><h1>Proteins</h1></div>
        <Link className="w-btn" href="/new">Add protein</Link>
      </div>

      {error && <div className="w-err" role="alert"><span>{error} <button className="w-btn quiet small" onClick={load}>Try again</button></span></div>}

      <section aria-labelledby="ex" style={{ ['--i' as string]: 1 }}>
        <h2 id="ex">Try an example</h2>
        <p className="w-hint" style={{ margin: '0.3rem 0 0.8rem' }}>Each has 400 variants. 40 are measured to start and the other 360 stay hidden until you ask for them.</p>
        <ul className="w-rowlist">
          {examples.length === 0 && !error && [0, 1, 2].map((i) => <li key={i}><div className="w-skel" style={{ minHeight: '2.5rem', width: '100%' }} /></li>)}
          {examples.map((e) => (
            <li key={e.id}>
              <div><b>{e.name}</b><span className="w-hint">{look[e.id]?.text}</span></div>
              <button className="w-btn small" onClick={() => open(e.id)} disabled={!!starting} aria-busy={starting === e.id}>{starting === e.id ? <><span className="spin" />Opening</> : 'Open example'}</button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="mine" style={{ ['--i' as string]: 2 }}>
        <h2 id="mine" style={{ marginBottom: '0.8rem' }}>Your proteins</h2>
        {projects === null ? (
          <div className="w-skel" />
        ) : projects.length === 0 && !error ? (
          <div className="w-empty">
            <FolderSimpleDashed size={44} aria-hidden="true" />
            <h3>No proteins yet</h3>
            <p>Open an example above, or upload a spreadsheet of your own variants.</p>
            <Link className="w-btn" href="/new">Upload a file</Link>
          </div>
        ) : (
          <div className="w-table-wrap" tabIndex={0} role="region" aria-label="Projects">
            <table className="w-table w-projects">
              <thead><tr><th>Protein</th><th>Observed</th><th>Measured</th><th className="r">Best</th><th className="r">Rounds</th></tr></thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td><ViewTransition name={`protein-${p.id}`} default="none"><Link href={`/app/${p.id}`} className="w-rowlink">{p.name}</Link></ViewTransition></td>
                    <td><Pill project={p} /></td>
                    <td><div className="w-meter" aria-hidden="true"><i style={{ width: `${(p.measured / p.variants) * 100}%` }} /></div><span className="w-hint">{p.measured} of {p.variants}</span></td>
                    <td className="r">{p.best !== null ? fmt(p.best) : '–'}</td>
                    <td className="r">{p.rounds}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
