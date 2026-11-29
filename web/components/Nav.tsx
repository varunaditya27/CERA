'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const links = [
  { href: '/#how', label: 'How it works' },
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
      <Link href="/" className="wordmark" aria-label="CERA home">CERA</Link>
      <nav aria-label="Primary">
        {links.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined}>
            <span>{l.label}</span>
          </Link>
        ))}
      </nav>
      <Link href="/app" className="btn btn-small nav-cta" data-magnetic>Open the app</Link>
    </header>
  );
}
