import type { Status, Summary } from '@/lib/api';

export default function Pill({ project }: { project: Summary }) {
  if (project.status === 'preparing') return <span className="pill waiting">Reading sequences</span>;
  if (project.status === 'failed') return <span className="pill unreliable">Failed</span>;
  const w = project.watch;
  const status: Status = w?.status ?? 'waiting';
  return <span className={`pill ${status}`}>{w ? w.label : 'No results yet'}</span>;
}
