'use client';
import { useRef } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, DrawSVGPlugin);

const steps = [
  { x: 200, y: 52, label: 'Guess', note: 'models predict scores' },
  { x: 348, y: 200, label: 'Test', note: 'measure the top 10' },
  { x: 200, y: 348, label: 'Check', note: 'look for warning signs' },
  { x: 52, y: 200, label: 'Fix', note: 'adjust the scoring rule' },
];

export function LoopDiagram() {
  const root = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      const nodes = gsap.utils.toArray<SVGGElement>('.loop-node');
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const light = (index: number) =>
        nodes.forEach((node, n) => node.classList.toggle('is-active', n === index));
      gsap.from('.loop-ring', { drawSVG: 0, opacity: 0, duration: 1.2, ease: 'power2.out' });
      gsap.from(nodes, {
        scale: 0.6,
        autoAlpha: 0,
        transformOrigin: 'center',
        stagger: 0.15,
        duration: 0.6,
        ease: 'back.out(2)',
      });
      const tl = gsap.timeline({ repeat: -1, delay: 0.8 });
      steps.forEach((_, index) => {
        tl.call(() => light(index)).to('.loop-runner', {
          rotation: `+=90`,
          svgOrigin: '200 200',
          duration: 1.4,
          ease: 'power2.inOut',
        });
      });
    },
    { scope: root },
  );
  return (
    <svg
      ref={root}
      className="loop-diagram"
      viewBox="-60 -20 520 450"
      role="img"
      aria-label="One search round is a loop: guess scores, test the top ten, check for warning signs, then fix the scoring rule or keep it, and start again."
    >
      <circle className="loop-ring" cx="200" cy="200" r="148" />
      <g className="loop-runner">
        <circle cx="200" cy="52" r="9" />
      </g>
      {steps.map((step) => (
        <g className="loop-node" key={step.label} transform={`translate(${step.x} ${step.y})`}>
          <circle r="34" />
          <text className="loop-label" y="5">
            {step.label}
          </text>
          <text className="loop-note" y={step.y < 100 ? -46 : 58}>
            {step.note}
          </text>
        </g>
      ))}
      <text className="loop-centre" x="200" y="196">
        10 rounds
      </text>
      <text className="loop-centre-note" x="200" y="220">
        100 tests at most
      </text>
    </svg>
  );
}
