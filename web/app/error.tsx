'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="stage page-head" data-tone="dark" style={{ minHeight: '100svh' }}>
      <h1 className="display t-hero">Something broke.</h1>
      <div className="btn-row"><button className="btn" onClick={reset}>Try again <span className="arrow">↻</span></button></div>
    </main>
  );
}
