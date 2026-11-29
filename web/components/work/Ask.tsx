'use client';

import { useEffect, useRef, useState } from 'react';
import { ChatCircleText, PaperPlaneRight, X } from '@phosphor-icons/react';
import type { Project } from '@/lib/api';
import { answer, suggestions, type Answer } from '@/lib/ask';

type Turn = { q: string; a: Answer };

export default function Ask({ project, open, onClose, onSelect }: { project: Project; open: boolean; onClose: () => void; onSelect: (key: string) => void }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [turns]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  const ask = (q: string) => {
    if (!q.trim()) return;
    setTurns((t) => [...t, { q, a: answer(project, q) }]);
    setText('');
  };

  return (
    <aside className="w-ask" data-open={open} aria-label="Ask about this protein" aria-hidden={!open} inert={!open}>
      <header><h2><ChatCircleText size={20} weight="duotone" aria-hidden="true" /> Ask</h2><button className="w-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></header>
      <div className="w-ask-body" aria-live="polite">
        <p className="w-hint">Answers come from this protein&apos;s recorded numbers. Nothing leaves your computer. Click a variant name to open it.</p>
        {turns.length === 0 && <div className="w-chips">{suggestions.map((s) => <button key={s} className="w-chip" onClick={() => ask(s)}>{s}</button>)}</div>}
        {turns.map((t, i) => (
          <div key={i} className="w-turn">
            <p className="w-q">{t.q}</p>
            <p className="w-a">{t.a.map((p, j) => (typeof p === 'string' ? <span key={j}>{p}</span> : <button key={j} className="w-cite" onClick={() => onSelect(p.key)}>{p.key}</button>))}</p>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input ref={input} className="w-input" aria-label="Your question" placeholder="Ask about a variant or the verdict" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="w-btn" aria-label="Send"><PaperPlaneRight size={18} weight="fill" /></button>
      </form>
    </aside>
  );
}
