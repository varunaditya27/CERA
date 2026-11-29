'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { usePathname } from 'next/navigation';
import Mark from '@/components/Brand';

const links = [
  { href: '/app', label: 'Proteins', on: (p: string) => p === '/app' || p.startsWith('/app/') },
  { href: '/new', label: 'Add protein', on: (p: string) => p === '/new' },
  { href: '/evidence', label: 'Evidence', on: (p: string) => p === '/evidence' },
];

export default function Nav() {
  const path = usePathname();
  const inApp = path.startsWith('/app') || path === '/new';

  useEffect(() => {
    if (!inApp) return;
    document.documentElement.dataset.nav = 'dark';
  }, [inApp]);

  useEffect(() => {
    const bar = document.documentElement;
    const on = () => bar.style.setProperty('--read', String(window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)));
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [path]);

  return (
    <header className="nav" data-app={inApp}>
      <div className="nav-bar">
        <Link href="/" className="brand" aria-label="CERA home"><Mark /></Link>
        <nav aria-label="Primary">
          {links.map((l) => <Link key={l.href} href={l.href} aria-current={l.on(path) ? 'page' : undefined}>{l.label}</Link>)}
        </nav>
        <button className="nav-search" onClick={() => window.dispatchEvent(new Event('cera:palette'))} aria-label="Search (Ctrl K)"><MagnifyingGlass size={16} aria-hidden="true" /><kbd>Ctrl K</kbd></button>
        <span className="nav-read" aria-hidden="true" />
      </div>
    </header>
  );
}
