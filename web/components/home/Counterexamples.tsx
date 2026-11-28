'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const W = 520, H = 400, PAD = 36;
const r1 = (n: number) => Math.round(n * 10) / 10;
const sx = (v: number) => r1(PAD + v * (W - PAD * 2));
const sy = (v: number) => r1(H - PAD - v * (H - PAD * 2));
const seeded = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return Math.round((x - Math.floor(x)) * 1e4) / 1e4; };

const points = Array.from({ length: 46 }, (_, i) => {
  const p = 0.06 + seeded(i) * 0.9;
  return { p, m: Math.min(1, Math.max(0, p + (seeded(i + 90) - 0.5) * 0.15)), bad: false };
});
const misses = [0.78, 0.84, 0.9, 0.7, 0.93, 0.87].map((p, i) => ({ p, m: p - 0.3 - seeded(i + 7) * 0.2, bad: true }));
const all = [...points, ...misses];

export default function Counterexamples() {
  const ref = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: 'top 80%', once: true } });
      tl.from('.band', { opacity: 0, duration: 1.2, ease: 'power2.out' })
        .from('.pt-ok', { scale: 0, transformOrigin: '50% 50%', duration: 0.6, ease: 'back.out(2)', stagger: { each: 0.018, from: 'start' } }, 0.2)
        .from('.pt-bad', { scale: 0, transformOrigin: '50% 50%', duration: 0.9, ease: 'elastic.out(1, 0.5)', stagger: 0.14 }, '+=0.2')
        .to('.halo', { attr: { r: 26 }, opacity: 0, duration: 1.4, ease: 'power2.out', stagger: 0.14, repeat: -1, repeatDelay: 1.6 }, '<');
    },
    { scope: ref },
  );

  return (
    <figure className="figure" data-rise>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Measured score against predicted score. Most variants fall inside the model's range. Six fall far below it.">
        <polygon className="band" fill="var(--mint)" opacity="0.18" points={`${sx(0)},${sy(0.1)} ${sx(1)},${sy(1.1)} ${sx(1)},${sy(0.9)} ${sx(0)},${sy(-0.1)}`} />
        <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="var(--mint)" strokeOpacity="0.5" strokeDasharray="4 6" />
        {all.map((d, i) => (
          <g key={i}>
            {d.bad && <circle className="halo" cx={sx(d.p)} cy={sy(d.m)} r="8" fill="none" stroke="var(--coral-soft)" strokeWidth="2" />}
            <circle className={d.bad ? 'pt-bad' : 'pt-ok'} cx={sx(d.p)} cy={sy(d.m)} r={d.bad ? 7 : 4.5} fill={d.bad ? 'var(--coral)' : 'var(--chart)'} />
          </g>
        ))}
        <text x={W - PAD} y={H - 8} textAnchor="end" fill="var(--muted-dark)" fontSize="13">what the model predicted</text>
        <text x={14} y={PAD - 12} fill="var(--muted-dark)" fontSize="13">what was measured</text>
      </svg>
      <figcaption>Green: the real result landed inside the model’s guessed range. Coral: it landed far below the guess.</figcaption>
    </figure>
  );
}
