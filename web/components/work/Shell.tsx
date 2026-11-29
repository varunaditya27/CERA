'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Mark from '@/components/Brand';
import { API } from '@/lib/api';

const items = [
  { href: '/app', label: 'Projects', on: (p: string) => p === '/app' || (p.startsWith('/app/') && p !== '/app/new') },
  { href: '/app/new', label: 'New project', on: (p: string) => p === '/app/new' },
  { href: '/evidence', label: 'Evidence report', on: () => false },
  { href: '/', label: 'Home', on: () => false },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [up, setUp] = useState<boolean | null>(null);
  const check = useCallback(() => { fetch(`${API}/api/health`).then((r) => setUp(r.ok)).catch(() => setUp(false)); }, []);
  useEffect(() => { check(); const t = setInterval(check, 8000); return () => clearInterval(t); }, [check]);

  return (
    <div className="w-shell">
      <header className="w-top">
        <Link href="/" className="brand" aria-label="CERA home"><Mark size={26} />CERA</Link>
        <nav aria-label="App">
          {items.map((i) => <Link key={i.href} href={i.href} aria-current={i.on(path) ? 'page' : undefined}>{i.label}</Link>)}
        </nav>
        <span className="w-health" data-up={up === false ? 'false' : 'true'} title="This app runs on your computer"><i />{up === false ? 'Backend offline' : 'Backend online'}</span>
      </header>
      {up === false && (
        <div className="w-offline" role="alert">
          The backend is not answering. Start it with <code>make up</code>.
          <button className="w-btn quiet small" onClick={check}>Check again</button>
        </div>
      )}
      <main id="main" className="w-main">{children}</main>
    </div>
  );
}
