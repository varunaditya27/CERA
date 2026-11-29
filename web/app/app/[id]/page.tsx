'use client';

import { Suspense, ViewTransition, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { ChatCircleText, Compass, Trash, FolderSimpleDashed, ArrowsClockwise, Pulse, SquaresFour, WifiSlash } from '@phosphor-icons/react';
import { useToast } from '@/components/work/Toast';
import { useProject } from '@/components/work/project/useProject';
import Overview from '@/components/work/project/Overview';
import Rounds from '@/components/work/project/Rounds';
import Diagnostics from '@/components/work/project/Diagnostics';
import Explorer from '@/components/work/project/Explorer';
import Ask from '@/components/work/Ask';
import HoldButton from '@/components/work/HoldButton';

const STAGES = ['Reading sequences', 'Fitting the model', 'Choosing the first ten'];
const VIEWS = [['overview', 'Overview', <SquaresFour key="o" size={18} aria-hidden="true" />], ['rounds', 'Rounds', <ArrowsClockwise key="r" size={18} aria-hidden="true" />], ['diagnostics', 'Diagnostics', <Pulse key="d" size={18} aria-hidden="true" />], ['explorer', 'Explorer', <Compass key="e" size={18} aria-hidden="true" />]] as const;

function Project() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const toast = useToast();
  const { project, points, problem, busy, burst, load, act } = useProject(id);
  const [hot, setHot] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const open = () => setAsking(true);
    window.addEventListener('cera:ask', open);
    return () => window.removeEventListener('cera:ask', open);
  }, []);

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
      toast('Protein deleted');
      router.push('/app');
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  if (problem === 'missing') return <div className="w-empty"><FolderSimpleDashed size={44} aria-hidden="true" /><h1>Protein not found</h1><p>It may have been deleted.</p><Link className="w-btn" href="/app">Back to proteins</Link></div>;
  if (problem === 'offline' && !project) return <div className="w-empty"><WifiSlash size={44} aria-hidden="true" /><h1>Cannot reach the backend</h1><p>Start it with <code>make up</code>, then try again.</p><button className="w-btn" onClick={load}>Try again</button></div>;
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
        <div className="w-err" role="alert"><span><b>This protein could not be prepared.</b><br />{project.error}</span></div>
        <div className="w-actions"><HoldButton onConfirm={remove}><Trash size={16} aria-hidden="true" />Hold to delete</HoldButton><Link className="w-btn quiet" href="/app">Back to proteins</Link></div>
      </div>
    );
  }

  return (
    <div className="w-stack w-enter">
      <header className="w-head">
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <ViewTransition name={`protein-${id}`} default="none"><h1 style={{ width: 'fit-content' }}>{project.name}</h1></ViewTransition>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span className={`w-chip ${project.simulate ? 'warn' : ''}`}>{project.simulate ? 'Simulated lab' : 'Your data'}</span>
            <span className="w-chip">{project.sequence.length} letters</span>
            {project.goal && <span className="w-chip">Goal set</span>}
          </div>
        </div>
        <div className="w-actions">
          <button className="w-btn quiet small" onClick={() => setAsking(true)}><ChatCircleText size={16} aria-hidden="true" />Ask</button>
          <HoldButton onConfirm={remove}><Trash size={16} aria-hidden="true" />Hold to delete</HoldButton>
        </div>
      </header>

      <nav className="w-tabs" aria-label="Project views">
        {VIEWS.map(([v, label, icon]) => (
          <button key={v} aria-current={view === v ? 'page' : undefined} onClick={() => go({ view: v === 'overview' ? null : v })}>{icon}{label}{v === 'rounds' ? <span className="w-count">{project.rounds}</span> : null}</button>
        ))}
      </nav>

      {view === 'overview' && <Overview project={project} burst={burst} go={(v) => go({ view: v })} />}
      {view === 'rounds' && <Rounds project={project} busy={busy} act={act} hot={hot ?? sel} onHot={setHot} onSelect={select} focus={sel} />}
      {view === 'diagnostics' && <Diagnostics project={project} />}
      {view === 'explorer' && <Explorer project={project} points={points} sel={sel} onSelect={select} mode={mode} setMode={(m) => go({ mode: m === '2d' ? null : m })} hot={hot} onShow={(k) => go({ view: 'rounds', v: k })} />}

      <Ask project={project} open={asking} onClose={() => setAsking(false)} onSelect={(k) => { select(k); setAsking(false); }} />
    </div>
  );
}

export default function ProjectPage() {
  return <Suspense fallback={<div className="w-skel" aria-busy="true" />}><Project /></Suspense>;
}
