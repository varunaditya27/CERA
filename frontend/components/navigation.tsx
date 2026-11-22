'use client';
import { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const links = [
  { href: '/workflow', label: 'How it works' },
  { href: '/results', label: 'Findings' },
  { href: '/datasets', label: 'Proteins' },
];
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Navigation() {
  const pathname = usePathname();
  const root = useRef<HTMLElement>(null);
  const current = (href: string) => pathname.startsWith(href);

  const { contextSafe } = useGSAP({ scope: root });

  const moveTo = contextSafe((target: HTMLElement | null, instant = false) => {
    const pill = root.current?.querySelector<HTMLElement>('.nav-pill');
    const nav = root.current?.querySelector<HTMLElement>('nav');
    if (!pill || !nav) return;
    if (!target || target.classList.contains('nav-cta')) {
      gsap.to(pill, { autoAlpha: 0, duration: 0.2 });
      return;
    }
    const box = target.getBoundingClientRect();
    const frame = nav.getBoundingClientRect();
    gsap.to(pill, {
      x: box.left - frame.left + nav.scrollLeft,
      width: box.width,
      autoAlpha: 1,
      duration: instant || calm() ? 0 : 0.45,
      ease: 'power3.out',
    });
  });
  const active = () => root.current?.querySelector<HTMLElement>('nav [aria-current="page"]') ?? null;
  const settle = () => moveTo(active());

  useGSAP(
    () => {
      const bar = root.current!;
      ScrollTrigger.create({
        start: 48,
        end: 'max',
        onToggle: (self) => bar.toggleAttribute('data-condensed', self.isActive),
      });
      if (!calm()) gsap.from('.nav-bar', { y: -32, autoAlpha: 0, duration: 0.9, ease: 'expo.out' });
    },
    { scope: root },
  );
  useGSAP(() => moveTo(active(), true), { scope: root, dependencies: [pathname] });

  return (
    <header ref={root} className="site-header">
      <div className="nav-bar">
        <Link className="brand" href="/" aria-label="CERA home">
          <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="14" />
            <path d="M13 48 26 33 34 40 51 17" />
            <circle cx="34" cy="40" r="6" />
          </svg>
          <span>CERA</span>
        </Link>
        <nav aria-label="Main" onMouseLeave={settle} onBlur={settle}>
          <span className="nav-pill" aria-hidden="true" />
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={href === '/datasets' ? 'nav-optional' : undefined}
              aria-current={current(href) ? 'page' : undefined}
              onMouseEnter={(e) => moveTo(e.currentTarget)}
              onFocus={(e) => moveTo(e.currentTarget)}
            >
              {label}
            </Link>
          ))}
          <Link
            className="nav-cta"
            href="/experiments"
            aria-current={current('/experiments') ? 'page' : undefined}
            onMouseEnter={(e) => moveTo(e.currentTarget)}
          >
            Try it live
          </Link>
        </nav>
      </div>
    </header>
  );
}
