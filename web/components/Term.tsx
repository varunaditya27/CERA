'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { glossary, type TermKey } from '@/lib/glossary';

export default function Term({ k, children }: { k: TermKey; children?: React.ReactNode }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const [dark, setDark] = useState(false);
  const [label, text] = glossary[k];
  const show = hover || focus || pinned;

  useEffect(() => setMounted(true), []);

  const place = () => {
    const el = button.current!;
    const r = el.getBoundingClientRect();
    const w = Math.min(300, window.innerWidth * 0.8);
    const left = Math.min(Math.max(r.left, 16), window.innerWidth - w - 16);
    setPos(r.bottom + 140 > window.innerHeight ? { left, bottom: window.innerHeight - r.top } : { left, top: r.bottom });
    setDark(!!el.closest('.stage, .panel.dark, .sheet.dark, .band.dark, .takeaway'));
  };

  return (
    <>
      <button ref={button} type="button" className="gloss" aria-describedby={id} aria-expanded={show}
        onMouseEnter={() => { place(); setHover(true); }} onMouseLeave={() => setHover(false)}
        onFocus={() => { place(); setFocus(true); }} onBlur={() => { setFocus(false); setPinned(false); }}
        onClick={() => { place(); setPinned((p) => !p); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { setPinned(false); setHover(false); setFocus(false); } }}>
        {children ?? label}
      </button>
      {mounted && createPortal(
        <span role="tooltip" id={id} className="tip" data-show={show} data-on={dark ? 'dark' : 'light'} style={pos}
          onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>{text}</span>,
        document.body,
      )}
    </>
  );
}
