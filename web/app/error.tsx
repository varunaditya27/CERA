'use client';

import { ArrowClockwise } from '@phosphor-icons/react';
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="stage page-head" data-tone="dark" style={{ minHeight: '100svh' }}>
      <h1 className="display t-hero">Something broke.</h1>
      <div className="btn-row"><button className="btn" onClick={reset}>Try again <ArrowClockwise className="arrow" weight="bold" size={18} aria-hidden="true" /></button></div>
    </main>
  );
}
