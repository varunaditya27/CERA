'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Mark from '@/components/Brand';

const links = [['how', 'How it works'], ['pick', 'Pick'], ['watch', 'Watch'], ['proof', 'Results'], ['data', 'Your data']] as const;

export default function Nav() {
  const path = usePathname();
  const [active, setActive] = useState('');
  useEffect(() => {
    if (path !== '/') { setActive(''); return; }
    const seen = new Map<string, boolean>();
    const watch = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
      setActive(links.map(([id]) => id).find((id) => seen.get(id)) ?? '');
    }, { rootMargin: '-45% 0px -45% 0px' });
    links.forEach(([id]) => { const el = document.getElementById(id); if (el) watch.observe(el); });
    return () => watch.disconnect();
  }, [path]);
  return (
    <header className="nav">
      <Link href="/" className="brand" aria-label="CERA home"><Mark size={28} />CERA</Link>
      <nav aria-label="Primary">
        {links.map(([id, label]) => <Link key={id} href={`/#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</Link>)}
        <Link href="/evidence" aria-current={path === '/evidence' ? 'page' : undefined}>Evidence report</Link>
      </nav>
      <Link href="/app" className="btn btn-small nav-cta">Open the app</Link>
    </header>
  );
}
