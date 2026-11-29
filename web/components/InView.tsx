'use client';

import { useEffect, useRef, useState } from 'react';

export default function InView({ className = '', children, as: Tag = 'div' }: { className?: string; children: React.ReactNode; as?: 'div' | 'article' }) {
  const ref = useRef<HTMLDivElement>(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setGo(true); return; }
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setGo(true); watch.disconnect(); } }, { threshold: 0.3 });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <Tag ref={ref as never} className={`${className}${go ? ' go' : ''}`}>{children}</Tag>;
}
