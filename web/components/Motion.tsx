'use client';

import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import { smooth } from '@/lib/lenis';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

export default function Motion() {
  const path = usePathname();

  useGSAP(
    () => {
      smooth.lenis?.scrollTo(0, { immediate: true });
      const root = document.documentElement;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const fine = window.matchMedia('(pointer: fine)').matches;
      const all = <T extends HTMLElement>(s: string) => gsap.utils.toArray<T>(s);

      const tones = all('[data-tone]');
      root.dataset.nav = tones[0]?.dataset.tone ?? 'dark';
      tones.forEach((el) =>
        ScrollTrigger.create({
          trigger: el, start: 'top 56px', end: 'bottom 56px',
          onToggle: (self) => { if (self.isActive) root.dataset.nav = el.dataset.tone ?? 'dark'; },
        }),
      );

      if (reduce) return;

      all('[data-split]').forEach((el) => {
        SplitText.create(el, {
          type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'split-line',
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 108, duration: 1.15, ease: 'power4.out', stagger: 0.1,
              delay: Number(el.dataset.delay ?? 0),
              scrollTrigger: { trigger: el, start: 'top 90%', once: true },
            }),
        });
      });

      all('[data-rise]').forEach((el) =>
        gsap.from(el, {
          y: 40, autoAlpha: 0, duration: 1, ease: 'power3.out', delay: Number(el.dataset.delay ?? 0),
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        }),
      );

      all('[data-rise-group]').forEach((el) =>
        gsap.from(el.children, {
          y: 36, autoAlpha: 0, duration: 0.95, ease: 'power3.out', stagger: 0.085,
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        }),
      );

      all('[data-clip]').forEach((el) =>
        gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, {
          clipPath: 'inset(0 0 0% 0)', duration: 1.2, ease: 'power4.inOut',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        }),
      );

      all('[data-parallax]').forEach((el) =>
        gsap.fromTo(el, { yPercent: -Number(el.dataset.parallax) }, {
          yPercent: Number(el.dataset.parallax), ease: 'none',
          scrollTrigger: { trigger: el.parentElement ?? el, start: 'top bottom', end: 'bottom top', scrub: 1 },
        }),
      );

      if (fine) {
        all('[data-magnetic]').forEach((el) => {
          const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
          const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
          el.addEventListener('pointermove', (e) => {
            const r = el.getBoundingClientRect();
            x((e.clientX - r.left - r.width / 2) * 0.22);
            y((e.clientY - r.top - r.height / 2) * 0.3);
          });
          el.addEventListener('pointerleave', () => { x(0); y(0); });
        });
      }

      document.fonts?.ready.then(() => ScrollTrigger.refresh());
    },
    { dependencies: [path], revertOnUpdate: true },
  );

  return null;
}
