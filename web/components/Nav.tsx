'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  { href: '/predict', label: 'Predict' },
  { href: '/search', label: 'Search' },
  { href: '/goal', label: 'Goal' },
  { href: '/evidence', label: 'Evidence' },
];

export default function Nav() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 48);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className="nav" data-scrolled={scrolled ? 'true' : 'false'}>
      <Link href="/" className="wordmark" aria-label="C.E.R.A. home">C.E.R.A.</Link>
      <nav aria-label="Primary">
        {links.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined}>
            <span>{l.label}</span>
          </Link>
        ))}
      </nav>
      <Link href="/predict" className="btn btn-small nav-cta" data-magnetic>Live demo</Link>
    </header>
  );
}
