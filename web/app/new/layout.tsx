import type { Metadata } from 'next';
import Shell from '@/components/work/Shell';
import { Toasts } from '@/components/work/Toast';

export const metadata: Metadata = { title: 'Add protein' };

export default function NewLayout({ children }: { children: React.ReactNode }) {
  return <Toasts><Shell>{children}</Shell></Toasts>;
}
