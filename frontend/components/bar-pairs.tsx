'use client';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type Pair = { name: string; before: number; after: number };

export function BarPairs({ rows }: { rows: Pair[] }) {
  const root = useRef<HTMLUListElement>(null);
  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !root.current) return;
      gsap.from('.pair-fill', {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 1.3,
        ease: 'expo.out',
        stagger: 0.07,
        scrollTrigger: { trigger: root.current, start: 'top 80%', once: true },
      });
    },
    { scope: root },
  );
  return (
    <ul ref={root} className="pairs">
      {rows.map((row) => (
        <li key={row.name}>
          <span className="pair-name">{row.name}</span>
          <span className="pair-track t-before">
            <span className="pair-fill is-before" style={{ width: `${row.before * 100}%` }} />
          </span>
          <span className="pair-value v-before">{row.before.toFixed(2)}</span>
          <span className="pair-track t-after">
            <span className="pair-fill is-after" style={{ width: `${row.after * 100}%` }} />
          </span>
          <span className="pair-value v-after is-after">{row.after.toFixed(2)}</span>
        </li>
      ))}
    </ul>
  );
}
