'use client';
import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

type Dot = { x: number; y: number; value: number; tested: number };

// A smooth made-up landscape: the hidden score of the variant at (x, y), between 0 and 1.
const landscape = (x: number, y: number) =>
  0.5 +
  0.25 * Math.sin(x * 5.1 + 1.3) * Math.cos(y * 4.3) +
  0.25 * Math.exp(-((x - 0.78) ** 2 + (y - 0.3) ** 2) * 9);

export function VariantField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useGSAP(() => {
    const element = canvas.current!;
    const context = element.getContext('2d')!;
    const style = getComputedStyle(document.documentElement);
    const colour = (name: string) => style.getPropertyValue(name).trim();
    const [idle, tested, best] = [
      colour('--color-rule'),
      colour('--color-accent'),
      colour('--color-mark-dot'),
    ];
    let dots: Dot[] = [];
    let width = 0;
    let height = 0;
    let focus = { x: 0.62, y: 0.85 };
    let bestDot: Dot | null = null;
    let clock = 0;

    const layout = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = width * ratio;
      element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const step = 22;
      const random = gsap.utils.random;
      dots = [];
      for (let y = step / 2; y < height; y += step)
        for (let x = step / 2; x < width; x += step) {
          const px = x + random(-6, 6);
          const py = y + random(-6, 6);
          dots.push({ x: px, y: py, value: landscape(px / width, py / height), tested: -1 });
        }
    };

    const testBatch = () => {
      // On wide screens the text covers the left half, so the search stays on the right.
      const untested = dots.filter((d) => d.tested < 0 && (width < 900 || d.x > width * 0.55));
      untested.sort(
        (a, b) =>
          Math.hypot(a.x / width - focus.x, a.y / height - focus.y) -
          Math.hypot(b.x / width - focus.x, b.y / height - focus.y),
      );
      const batch = untested
        .slice(0, 40)
        .sort(() => Math.random() - 0.5)
        .slice(0, 10);
      for (const dot of batch) {
        dot.tested = clock;
        if (!bestDot || dot.value > bestDot.value) bestDot = dot;
      }
      if (bestDot)
        focus = {
          x: focus.x * 0.6 + (bestDot.x / width) * 0.4 + 0.03,
          y: focus.y * 0.6 + (bestDot.y / height) * 0.4 - 0.03,
        };
      if (dots.filter((d) => d.tested >= 0).length > dots.length * 0.15) {
        for (const dot of dots) dot.tested = -1;
        bestDot = null;
        focus = { x: 0.62, y: 0.85 };
      }
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      for (const dot of dots) {
        const age = dot.tested < 0 ? -1 : clock - dot.tested;
        context.globalAlpha = dot.tested < 0 ? 0.9 : 1;
        context.fillStyle = dot.tested < 0 ? idle : tested;
        context.beginPath();
        context.arc(dot.x, dot.y, dot.tested < 0 ? 2 : 2 + dot.value * 2.5, 0, Math.PI * 2);
        context.fill();
        if (age >= 0 && age < 1.2) {
          context.globalAlpha = 1 - age / 1.2;
          context.strokeStyle = tested;
          context.lineWidth = 1.5;
          context.beginPath();
          context.arc(dot.x, dot.y, 4 + age * 18, 0, Math.PI * 2);
          context.stroke();
        }
      }
      if (bestDot) {
        context.globalAlpha = 1;
        context.fillStyle = best;
        context.beginPath();
        context.arc(bestDot.x, bestDot.y, 7 + Math.sin(clock * 4) * 1.5, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    layout();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 6; i++) testBatch();
      clock = 10;
      draw();
      return;
    }
    let visible = true;
    let next = 0;
    const tick = (time: number) => {
      if (!visible) return;
      clock = time;
      if (time > next) {
        testBatch();
        next = time + 0.9;
      }
      draw();
    };
    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    observer.observe(element);
    const resize = () => layout();
    window.addEventListener('resize', resize);
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  });
  return <canvas ref={canvas} className="variant-field" aria-hidden="true" />;
}
