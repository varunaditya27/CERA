'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type Summary } from '@/lib/api';
import Pill from '@/components/work/Pill';
import { fmt } from '@/lib/format';

type Example = { id: string; name: string };

export default function Projects() {
  const router = useRouter();
  const [projects, setProjects] = useState<Summary[] | null>(null);
  const [examples, setExamples] = useState<Example[]>([]);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState('');

  useEffect(() => {
    api<Summary[]>('/api/projects').then(setProjects).catch((e: Error) => { setError(e.message); setProjects([]); });
    api<Example[]>('/api/examples').then(setExamples).catch(() => {});
  }, []);

  async function open(id: string) {
    setStarting(id);
    setError('');
    try {
      const made = await api<{ id: string }>('/api/projects/example', { method: 'POST', body: JSON.stringify({ dataset: id }) });
      router.push(`/app/${made.id}`);
    } catch (e) {
      setError((e as Error).message);
      setStarting('');
    }
  }

  return (
    <>
      <div className="w-head"><h1>Projects</h1></div>
      {error && <p className="w-err" role="alert">{error}</p>}

      <section aria-labelledby="ex" className="w-card">
        <h2 id="ex">Start with an example</h2>
        <p className="w-sub">Each example has 400 variants and starts with 40 measured. The rest are hidden until you ask for them.</p>
        <div className="w-grid">
          {examples.map((e) => (
            <button key={e.id} className="w-tile" style={{ background: '#fff' }} onClick={() => open(e.id)} disabled={!!starting}>
              <b>{e.name}</b>
              <small>{starting === e.id ? 'Opening…' : 'Open example'}</small>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="mine">
        <h2 id="mine" style={{ marginBottom: '1rem' }}>Your projects</h2>
        {projects === null ? <div className="w-skel" /> : (
          <div className="w-grid">
            {projects.map((p) => (
              <Link key={p.id} href={`/app/${p.id}`} className="w-tile">
                <Pill project={p} />
                <b>{p.name}</b>
                <small>{p.measured} of {p.variants} measured{p.best !== null ? `, best ${fmt(p.best)}` : ''}. {p.rounds} {p.rounds === 1 ? 'round' : 'rounds'}.</small>
              </Link>
            ))}
            <Link href="/app/new" className="w-tile new">+ New project</Link>
          </div>
        )}
      </section>
    </>
  );
}
