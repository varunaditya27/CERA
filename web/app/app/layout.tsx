import Link from 'next/link';
import type { Metadata } from 'next';
import WorkNav from '@/components/work/WorkNav';

export const metadata: Metadata = { title: 'CERA app' };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-shell">
      <header className="w-top">
        <Link href="/" className="wordmark" aria-label="CERA home">CERA</Link>
        <WorkNav />
        <Link href="/app/new" className="w-btn small">New project</Link>
      </header>
      <main className="w-main">{children}</main>
    </div>
  );
}
