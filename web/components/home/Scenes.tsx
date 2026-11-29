'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { presets, setScene } from '@/lib/scene';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/* Each section names a landscape preset in data-scene; the terrain camera glides to it as the section crosses the middle of the screen. */
export default function Scenes({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    gsap.utils.toArray<HTMLElement>('[data-scene]', root.current!).forEach((el) => {
      ScrollTrigger.create({
        trigger: el, start: 'top 55%', end: 'bottom 55%',
        onToggle: (self) => { if (self.isActive) setScene(presets[el.dataset.scene as keyof typeof presets]); },
      });
    });
  }, { scope: root });
  return <div ref={root}>{children}</div>;
}
