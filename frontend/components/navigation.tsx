'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { siteGroups } from '../lib/site-map';
import { ThemeToggle } from './theme-toggle';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Navigation() {
  const pathname = usePathname();
  const root = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<string | null>(null);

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

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      root.current?.querySelector<HTMLButtonElement>(`[aria-controls="menu-${open}"]`)?.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <header ref={root} className="site-header" data-open={open ? 'true' : undefined}>
      <div className="nav-bar">
        <Link className="brand" href="/" aria-label="CERA home" onClick={() => setOpen(null)}>
          <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
            <ellipse cx="32" cy="32" rx="28" ry="20" transform="rotate(-24 32 32)" />
            <ellipse cx="32" cy="32" rx="18" ry="12" transform="rotate(-24 32 32)" />
            <ellipse cx="32" cy="32" rx="8" ry="5" transform="rotate(-24 32 32)" />
            <circle className="brand-peak" cx="35" cy="29" r="3.6" />
          </svg>
          <span className="brand-word">CERA</span>
        </Link>
        <nav aria-label="Main">
          {siteGroups.map((group) => {
            const active = group.items.some((item) => pathname.startsWith(item.href));
            return (
              <button
                key={group.id}
                type="button"
                className="nav-item"
                aria-expanded={open === group.id}
                aria-controls={`menu-${group.id}`}
                data-active={active || undefined}
                onClick={() => setOpen(open === group.id ? null : group.id)}
              >
                {group.label} <ChevronDown size={14} aria-hidden="true" />
              </button>
            );
          })}
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          <Link
            className="nav-cta"
            href="/experiments"
            aria-current={pathname.startsWith('/experiments') ? 'page' : undefined}
            onClick={() => setOpen(null)}
          >
            Run a search <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
      {siteGroups.map((group) => (
        <div
          key={group.id}
          id={`menu-${group.id}`}
          className="mega"
          data-open={open === group.id}
          inert={open !== group.id}
        >
          <div className="mega-inner">
            <p className="mega-pitch">{group.pitch}</p>
            <ul>
              {group.items.map((item, i) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={pathname.startsWith(item.href) ? 'page' : undefined}
                    onClick={() => setOpen(null)}
                  >
                    <span className="mega-index">{String(i + 1).padStart(2, '0')}</span>
                    <strong>{item.label}</strong>
                    <span className="mega-note">{item.note}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="scrim"
        tabIndex={-1}
        aria-hidden="true"
        data-open={open ? 'true' : undefined}
        onClick={() => setOpen(null)}
      />
    </header>
  );
}
