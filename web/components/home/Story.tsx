'use client';

import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { scene } from '@/lib/scene';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const labels = ['Guess', 'Drift', 'Warn', 'Fix'];
const checks = ['Stays inside the allowed range', 'Moves the flagged variants out of the batch', 'Keeps the prediction ranges honest', 'Keeps the earlier ranking'];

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
          scrollTrigger: { trigger: root.current, start: 'top top', end: '+=420%', pin: true, scrub: 1, anticipatePin: 1,
            onUpdate: (self) => { label.textContent = labels[Math.min(3, Math.floor(self.progress * 4))]; } },
        });
        beats.forEach((beat, i) => {
          if (i === 0) return;
          tl.to(beats[i - 1], { autoAlpha: 0, yPercent: -10, duration: 0.3 }, i - 0.3);
          tl.fromTo(beat, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: 0.4 }, i - 0.1);
        });
        tl.to('.rail-fill', { scaleY: 1, duration: 4 }, 0);
        tl.to(scene.tgt, { drift: 1, rough: 0.2, duration: 0.7 }, 0.7)
          .to(scene.tgt, { rough: 0.9, amp: 1.7, duration: 0.8 }, 1.7)
          .to(scene.tgt, { drift: 0.12, rough: 0, amp: 1.2, duration: 0.8 }, 2.9)
          .to(beats[3].querySelectorAll('li'), { autoAlpha: 1, x: 0, duration: 0.2, stagger: 0.12 }, 3.1);
        gsap.set(beats[3].querySelectorAll('li'), { autoAlpha: 0, x: -24 });
      });
      mm.add('(prefers-reduced-motion: reduce)', () => { root.current!.dataset.static = 'true'; });
    },
    { scope: root },
  );

  return (
    <section ref={root} className="story" data-tone="dark" aria-label="How C.E.R.A. works">
      <div className="story-inner">
        <div className="beats">
          <article className="beat">
            <h2 className="display t-xl">A model guesses.</h2>
            <p>Testing a protein in a lab is slow and costly. So the model guesses which changes will work best, and the search tests only those.</p>
          </article>
          <article className="beat">
            <h2 className="display t-xl">Then the guesses drift.</h2>
            <p>In unfamiliar territory the model is often wrong, but the score that ranks the picks does not know it. It keeps pointing at hills that are not there.</p>
          </article>
          <article className="beat">
            <h2 className="display t-xl">Every miss is a warning.</h2>
            <p>Whenever a real result lands far outside the guess, C.E.R.A. notices, then proposes one small change to how picks are scored.</p>
          </article>
          <article className="beat">
            <h2 className="display t-xl">A fix must pass four checks.</h2>
            <ul className="beat-checks">{checks.map((c) => <li key={c}>{c}</li>)}</ul>
            <p>Fail one and the fix is thrown out. If nothing passes, the search stops instead of guessing on.</p>
          </article>
        </div>
        <div className="rail" aria-hidden="true">
          <div className="rail-track"><div className="rail-fill" /></div>
          <div className="rail-label">Guess</div>
        </div>
      </div>
    </section>
  );
}
