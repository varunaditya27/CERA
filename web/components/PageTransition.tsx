'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import Mark from '@/components/Brand';

export default function PageTransition() {
  const router = useRouter();
  const path = usePathname();
  const curtain = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const busy = useRef(false);
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = curtain.current;
    if (!el || reduced()) { busy.current = false; return; }
    gsap.set(el, { display: 'grid', yPercent: 0 });
    gsap.to(el, { yPercent: -100, duration: 0.9, delay: 0.12, ease: 'power4.inOut', onComplete: () => { gsap.set(el, { display: 'none' }); busy.current = false; } });
  }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname || (url.pathname.startsWith('/app') && location.pathname.startsWith('/app')) || reduced()) return;
      e.preventDefault();
      if (busy.current || !curtain.current) return;
      busy.current = true;
      const el = curtain.current;
      gsap.set(el, { display: 'grid', yPercent: 100 });
      gsap.to(el, { yPercent: 0, duration: 0.55, ease: 'power3.in', onComplete: () => router.push(url.pathname + url.search + url.hash) });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);

  return <div ref={curtain} className="curtain" aria-hidden="true"><Mark /></div>;
}
