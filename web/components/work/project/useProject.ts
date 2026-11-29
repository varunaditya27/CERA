'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type Point, type Project } from '@/lib/api';
import { fmt } from '@/lib/format';
import { useToast } from '@/components/work/Toast';

export function useProject(id: string) {
  const toast = useToast();
  const [project, setProject] = useState<Project | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [problem, setProblem] = useState<'missing' | 'offline' | null>(null);
  const [busy, setBusy] = useState('');
  const [burst, setBurst] = useState(false);
  const sequence = useRef(0);
  const working = useRef(false);

  const load = useCallback(async () => {
    const mine = ++sequence.current;
    try {
      const p = await api<Project>(`/api/projects/${id}`);
      const pts = p.status === 'ready' ? await api<Point[]>(`/api/projects/${id}/landscape`) : [];
      if (mine !== sequence.current) return;
      setProject(p);
      setPoints(pts);
      setProblem(null);
    } catch (e) {
      if (mine === sequence.current) setProblem((e as Error).message.includes('Unknown project') ? 'missing' : 'offline');
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (project?.status !== 'preparing') return;
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, [project?.status, load]);

  const act = useCallback(async (name: string, path: string, body?: unknown, done?: string) => {
    if (working.current) return false;
    working.current = true;
    setBusy(name);
    try {
      const before = project?.best ?? null;
      const next = await api<Project>(`/api/projects/${id}/${path}`, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });
      sequence.current++;
      setProject(next);
      setPoints(await api<Point[]>(`/api/projects/${id}/landscape`));
      if (before !== null && next.best !== null && next.best > before) {
        toast(`New best score: ${fmt(next.best)}`, 'best');
        setBurst(true);
        setTimeout(() => setBurst(false), 4000);
      } else if (done) toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message, 'error');
      return false;
    } finally {
      working.current = false;
      setBusy('');
    }
  }, [id, project?.best, toast]);

  return { project, points, problem, busy, burst, load, act };
}
