'use client';
import { useRef, type ElementType, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';
import Lenis from 'lenis';

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function SmoothScroll() {
  useGSAP(() => {
    if (calm()) return;
    const lenis = new Lenis({ anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  });
  return null;
}

// Content is rendered visible on the server; these only animate from a hidden state on the client.
export function Reveal({
  as: Tag = 'div',
  className,
  children,
  stagger = 0.08,
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
  stagger?: number;
}) {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (calm() || !root.current) return;
      const items = root.current.querySelectorAll('[data-reveal]');
      gsap.from(items.length ? items : root.current, {
        y: 32,
        autoAlpha: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger,
        scrollTrigger: { trigger: root.current, start: 'top 85%', once: true },
      });
    },
    { scope: root },
  );
  return (
    <Tag ref={root} className={className}>
      {children}
    </Tag>
  );
}

export function SplitHeading({ children, className }: { children: string; className?: string }) {
  const root = useRef<HTMLHeadingElement>(null);
  useGSAP(
    () => {
      if (calm() || !root.current) return;
      const split = SplitText.create(root.current, { type: 'words', mask: 'words' });
      gsap.from(split.words, { yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.1 });
      return () => split.revert();
    },
    { scope: root },
  );
  return (
    <h1 ref={root} className={className}>
      {children}
    </h1>
  );
}

export function CountUp({
  value,
  decimals = 0,
  suffix = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
}) {
  const root = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      if (calm() || !root.current) return;
      const element = root.current;
      const state = { n: 0 };
      element.textContent = (0).toFixed(decimals) + suffix;
      gsap.to(state, {
        n: value,
        duration: 1.6,
        ease: 'power2.out',
        scrollTrigger: { trigger: element, start: 'top 90%', once: true },
        onUpdate: () => {
          element.textContent = state.n.toFixed(decimals) + suffix;
        },
      });
    },
    { scope: root },
  );
  return (
    <span ref={root}>
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function PageFade({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (calm() || !root.current) return;
      gsap.from(root.current, { autoAlpha: 0, y: 12, duration: 0.5, ease: 'power2.out' });
    },
    { scope: root },
  );
  return <div ref={root}>{children}</div>;
}

export function ScrubWords({
  children,
  className,
  id,
}: {
  children: string;
  className?: string;
  id?: string;
}) {
  const root = useRef<HTMLHeadingElement>(null);
  useGSAP(
    () => {
      if (calm() || !root.current) return;
      const split = SplitText.create(root.current, { type: 'words' });
      gsap.fromTo(
        split.words,
        { opacity: 0.18 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top 85%', end: 'bottom 45%', scrub: true },
        },
      );
      return () => split.revert();
    },
    { scope: root },
  );
  return (
    <h2 ref={root} id={id} className={className}>
      {children}
    </h2>
  );
}

export function Parallax({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (calm() || !root.current) return;
      gsap.to(root.current, {
        yPercent: -18,
        autoAlpha: 0.2,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top 15%', end: 'bottom top', scrub: true },
      });
    },
    { scope: root },
  );
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
