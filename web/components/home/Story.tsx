'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { scene } from '@/lib/scene';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const labels = ['Upload', 'Pick', 'Measure', 'Watch'];

export default function Story() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const beats = gsap.utils.toArray<HTMLElement>('.beat');
        const label = root.current!.querySelector('.rail-label')!;
        gsap.set(beats.slice(1), { autoAlpha: 0 });
        const tl = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: { trigger: root.current, start: 'top top', end: '+=360%', pin: true, scrub: 1, anticipatePin: 1,
            onUpdate: (self) => { label.textContent = labels[Math.min(3, Math.floor(self.progress * 4))]; } },
        });
        beats.forEach((beat, i) => {
          if (i === 0) return;
          tl.to(beats[i - 1], { autoAlpha: 0, yPercent: -10, duration: 0.3 }, i - 0.3);
          tl.fromTo(beat, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.4 }, i - 0.1);
        });
        tl.to('.rail-fill', { scaleY: 1, duration: 4 }, 0);
        tl.to(scene.tgt, { amp: 1.7, rough: 0.5, duration: 0.8 }, 0.9)
          .to(scene.tgt, { amp: 1.1, rough: 0, duration: 0.8 }, 1.9)
          .to(scene.tgt, { drift: 0.9, rough: 0.2, duration: 0.8 }, 2.9);
      });
      mm.add('(prefers-reduced-motion: reduce)', () => { root.current!.dataset.static = 'true'; });
    },
    { scope: root },
  );

  return (
    <section id="how" ref={root} className="story" data-tone="dark" aria-label="How CERA works">
      <div className="story-inner">
        <div className="beats">
          <article className="beat">
            <h2 className="display t-xl">Bring what you have.</h2>
            <p>One protein, a list of its variants, and the scores you have already measured. A spreadsheet is enough.</p>
          </article>
          <article className="beat">
            <h2 className="display t-xl">Get the next ten.</h2>
            <p>CERA learns from your scores and suggests ten variants to test. Each comes with a guess and a likely range.</p>
          </article>
          <article className="beat">
            <h2 className="display t-xl">Measure, then report back.</h2>
            <p>Run the tests in your lab and enter the results. CERA learns from them and suggests the next ten.</p>
          </article>
          <article className="beat">
            <h2 className="display t-xl">Know when to stop trusting it.</h2>
            <p>After every round, CERA checks its own guesses against your results. If they drift, it says so and tells you why.</p>
          </article>
        </div>
        <div className="rail" aria-hidden="true">
          <div className="rail-track"><div className="rail-fill" /></div>
          <div className="rail-label">Upload</div>
        </div>
      </div>
    </section>
  );
}
