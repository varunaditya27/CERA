'use client';

import { Suspense, useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { Contours, Drift, Interval, Locate, Rings } from '@/components/work/Icons';
import { useToast } from '@/components/work/Toast';
import { useProject } from '@/components/work/project/useProject';
import Overview from '@/components/work/project/Overview';
import Rounds from '@/components/work/project/Rounds';
import Diagnostics from '@/components/work/project/Diagnostics';
import Explorer from '@/components/work/project/Explorer';

const STAGES = ['Reading sequences', 'Fitting the model', 'Choosing the first ten'];
const VIEWS = [['overview', 'Overview', <Contours key="o" />], ['rounds', 'Rounds', <Interval key="r" />], ['diagnostics', 'Diagnostics', <Drift key="d" />], ['explorer', 'Explorer', <Locate key="e" />]] as const;

function Project() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const toast = useToast();
  const dialog = useRef<HTMLDialogElement>(null);
  const { project, points, problem, busy, burst, load, act } = useProject(id);
  const [hot, setHot] = useState<string | null>(null);

  const view = VIEWS.find(([v]) => v === params.get('view'))?.[0] ?? 'overview';
  const sel = params.get('v');
  const mode = params.get('mode') === '3d' ? '3d' : '2d';
  const go = useCallback((changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(changes).forEach(([k, v]) => (v === null ? next.delete(k) : next.set(k, v)));
    router.replace(`${path}?${next.toString()}`, { scroll: false });
  }, [params, path, router]);
  const select = useCallback((key: string | null) => go({ v: key, ...(key ? { view: 'explorer' } : {}) }), [go]);

  async function remove() {
    try {
      await api(`/api/projects/${id}`, { method: 'DELETE' });
      try { Object.keys(localStorage).filter((k) => k.startsWith(`cera-drafts-${id}`)).forEach((k) => localStorage.removeItem(k)); } catch { /* storage unavailable */ }
      toast('Project deleted');
      router.push('/app');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  if (problem === 'missing') return <div className="w-empty"><Rings /><h1>Project not found</h1><p>It may have been deleted.</p><Link className="w-btn" href="/app">Back to projects</Link></div>;
  if (problem === 'offline' && !project) return <div className="w-empty"><Rings color="#b43e37" /><h1>Cannot reach the backend</h1><p>Start it with <code>make up</code>, then try again.</p><button className="w-btn" onClick={load}>Try again</button></div>;
  if (!project) return <div style={{ display: 'grid', gap: '1rem' }} aria-busy="true"><div className="w-skel" style={{ minHeight: '4rem' }} /><div className="w-skel" style={{ minHeight: '5rem' }} /><div className="w-skel" style={{ minHeight: '20rem' }} /></div>;

  if (project.status === 'preparing') {
    const at = Math.max(0, STAGES.indexOf(project.stage ?? ''));
    return (
      <div className="w-wait" role="status">
        <div className="w-orbit" aria-hidden="true"><i /><i /><i /><b /></div>
        <h1>Reading {project.variants} variants</h1>
        <p className="w-sub">A protein language model describes each one on the GPU.</p>
        <ol className="w-stage-list">{STAGES.map((s, i) => <li key={s} data-s={i < at ? 'done' : i === at ? 'now' : 'todo'}>{s}</li>)}</ol>
      </div>
    );
  }
  if (project.status === 'failed') {
    return (
      <div className="w-enter" style={{ display: 'grid', gap: '1.25rem', maxWidth: '40rem' }}>
        <h1>{project.name}</h1>
        <div className="w-err" role="alert"><span><b>This project could not be prepared.</b><br />{project.error}</span></div>
        <div className="w-actions"><button className="w-btn danger" onClick={remove}>Delete project</button><Link className="w-btn quiet" href="/app">Back to projects</Link></div>
      </div>
    );
  }

  return (
    <div className="w-stack w-enter">
      <header className="w-head">
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <p className="w-crumb"><Link href="/app">Projects</Link> / {project.name}</p>
          <h1>{project.name}</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className={`w-chip ${project.simulate ? 'warn' : ''}`}>{project.simulate ? 'Simulated lab' : 'Your data'}</span>
            <span className="w-chip">{project.sequence.length} letters</span>
            {project.goal && <span className="w-chip">Goal set</span>}
          </div>
        </div>
        <button className="w-btn danger small" onClick={() => dialog.current?.showModal()}>Delete</button>
      </header>

      <nav className="w-tabs" aria-label="Project views">
        {VIEWS.map(([v, label, icon]) => (
          <button key={v} aria-current={view === v ? 'page' : undefined} onClick={() => go({ view: v === 'overview' ? null : v })}>{icon}{label}{v === 'rounds' ? <span className="w-count">{project.rounds}</span> : null}</button>
        ))}
      </nav>

      {view === 'overview' && <Overview project={project} burst={burst} go={(v) => go({ view: v })} />}
      {view === 'rounds' && <Rounds project={project} busy={busy} act={act} hot={hot ?? sel} onHot={setHot} onSelect={select} />}
      {view === 'diagnostics' && <Diagnostics project={project} />}
      {view === 'explorer' && <Explorer project={project} points={points} sel={sel} onSelect={select} mode={mode} setMode={(m) => go({ mode: m === '2d' ? null : m })} hot={hot} />}

      <dialog ref={dialog} className="w-dialog" aria-labelledby="del-title">
        <h2 id="del-title">Delete this project?</h2>
        <p>This removes {project.name} and its results from this computer. It cannot be undone.</p>
        <form method="dialog" className="w-actions"><button className="w-btn danger" value="delete" onClick={remove}>Delete</button><button className="w-btn quiet" value="cancel">Cancel</button></form>
      </dialog>
    </div>
  );
}

export default function ProjectPage() {
  return <Suspense fallback={<div className="w-skel" aria-busy="true" />}><Project /></Suspense>;
}
