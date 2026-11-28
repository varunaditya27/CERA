'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export default function Count({ to, decimals = 0, suffix = '', prefix = '' }: { to: number; decimals?: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const format = (v: number) => prefix + v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const state = { v: 0 };
      el.textContent = format(0);
      gsap.to(state, {
        v: to, duration: 1.8, ease: 'power3.out',
        onUpdate: () => { el.textContent = format(state.v); },
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
      });
    },
    { dependencies: [to], scope: ref, revertOnUpdate: true },
  );

  return <span ref={ref} className="num">{format(to)}</span>;
}
