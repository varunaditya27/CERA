import type { Metadata } from 'next';
import Shell from '@/components/work/Shell';
import { Toasts } from '@/components/work/Toast';

export const metadata: Metadata = { title: 'CERA app' };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Toasts>
      <a className="skip" href="#main">Skip to content</a>
      <Shell>{children}</Shell>
    </Toasts>
  );
}
