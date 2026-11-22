'use client';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type StepText = { title: string; body: string[] };

export function ScrollSteps({ steps }: { steps: StepText[] }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const marks = gsap.utils.toArray<HTMLElement>('.rail li');
      const light = (index: number) => marks.forEach((m, n) => m.classList.toggle('is-active', n === index));
      light(0);
      gsap.utils.toArray<HTMLElement>('.step-panel').forEach((panel, index) => {
        ScrollTrigger.create({
          trigger: panel,
          start: 'top 55%',
          end: 'bottom 55%',
          onToggle: (self) => self.isActive && light(index),
        });
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
          gsap.from(panel.children, {
            y: 40,
            autoAlpha: 0,
            stagger: 0.08,
            duration: 0.8,
            ease: 'power3.out',
            scrollTrigger: { trigger: panel, start: 'top 80%', once: true },
          });
      });
    },
    { scope: root },
  );
  return (
    <div ref={root} className="scroll-steps">
      <ol className="rail" aria-hidden="true">
        {steps.map((step, index) => (
          <li key={step.title}>
            <span>{index + 1}</span>
            {step.title}
          </li>
        ))}
      </ol>
      <div>
        {steps.map((step, index) => (
          <section key={step.title} className="step-panel" aria-labelledby={`step-${index}`}>
            <p className="step-number">{index + 1}</p>
            <h2 id={`step-${index}`}>{step.title}</h2>
            {step.body.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
