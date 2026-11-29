'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { smooth } from '@/lib/lenis';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/* Each panel pins while the next one slides over it and the outgoing panel recedes. One wheel notch or key press glides to the next panel. */
export default function Stack({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference) and (min-width: 900px)', () => {
      const panels = gsap.utils.toArray<HTMLElement>('.panel', root.current!);
      panels.forEach((panel, i) => {
        if (i === panels.length - 1) return;
        ScrollTrigger.create({ trigger: panel, start: 'top top', end: 'bottom top', pin: true, pinSpacing: false });
        gsap.to(Array.from(panel.children), {
          scale: 0.92, opacity: 0.2, yPercent: -3, ease: 'none', transformOrigin: '50% 100%',
          scrollTrigger: { trigger: panels[i + 1], start: 'top bottom', end: 'top top', scrub: true },
        });
      });
      let moving = false;
      const last = panels.length - 1;
      const go = (to: number) => {
        const lenis = smooth.lenis;
        if (!lenis) return;
        moving = true;
        lenis.scrollTo(to * window.innerHeight, { duration: 1.25, easing: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)), lock: true, onComplete: () => { moving = false; } });
      };
      const step = (dir: 1 | -1, e: Event) => {
        const y = window.scrollY, vh = window.innerHeight;
        if ((dir === 1 && y >= last * vh - 2) || (dir === -1 && y > last * vh + 2)) return;
        e.preventDefault();
        if (moving) return;
        go(Math.max(0, Math.min(last, Math.round(y / vh) + dir)));
      };
      const onWheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) > 4) step(e.deltaY > 0 ? 1 : -1, e); };
      const onKey = (e: KeyboardEvent) => {
        if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]')) return;
        if (['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey) step(1, e);
        else if (['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)) step(-1, e);
      };
      window.addEventListener('wheel', onWheel, { passive: false });
      window.addEventListener('keydown', onKey);
      return () => { window.removeEventListener('wheel', onWheel); window.removeEventListener('keydown', onKey); };
    });
    return () => mm.revert();
  }, { scope: root });
  return <div ref={root}>{children}</div>;
}
