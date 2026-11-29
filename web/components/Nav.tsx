'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Mark from '@/components/Brand';
import { API } from '@/lib/api';

const links = [
  { href: '/', label: 'Product', on: (p: string) => p === '/' },
  { href: '/app', label: 'Projects', on: (p: string) => p === '/app' || (p.startsWith('/app/') && p !== '/app/new') },
  { href: '/app/new', label: 'New project', on: (p: string) => p === '/app/new' },
  { href: '/evidence', label: 'Evidence', on: (p: string) => p === '/evidence' },
];

export default function Nav() {
  const path = usePathname();
  const inApp = path.startsWith('/app');
  const [up, setUp] = useState<boolean | null>(null);
  const check = useCallback(() => { fetch(`${API}/api/health`).then((r) => setUp(r.ok)).catch(() => setUp(false)); }, []);

  useEffect(() => {
    if (!inApp) return;
    document.documentElement.dataset.nav = 'dark';
    check();
    const timer = setInterval(check, 8000);
    return () => clearInterval(timer);
  }, [inApp, check]);

  useEffect(() => {
    const bar = document.documentElement;
    const on = () => bar.style.setProperty('--read', String(window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)));
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [path]);

  return (
    <header className="nav" data-app={inApp}>
      <Link href="/" className="brand" aria-label="CERA home"><Mark size={26} /><span>CERA</span></Link>
      <nav aria-label="Primary">
        {links.map((l) => <Link key={l.href} href={l.href} aria-current={l.on(path) ? 'page' : undefined}>{l.label}</Link>)}
      </nav>
      {inApp && <span className="nav-health" data-up={up === false ? 'false' : 'true'} title="CERA runs on this computer"><i />{up === false ? 'Backend offline' : 'Backend online'}</span>}
      <span className="nav-read" aria-hidden="true" />
    </header>
  );
}
