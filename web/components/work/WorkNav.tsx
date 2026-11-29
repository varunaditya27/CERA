'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function WorkNav() {
  const path = usePathname();
  return (
    <nav aria-label="App">
      <Link href="/app" aria-current={path === '/app' ? 'page' : undefined}>Projects</Link>
      <Link href="/evidence">Evidence</Link>
      <Link href="/">Home</Link>
    </nav>
  );
}
