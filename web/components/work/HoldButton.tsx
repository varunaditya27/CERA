'use client';

import { useState } from 'react';

export default function HoldButton({ onConfirm, children }: { onConfirm: () => void; children: React.ReactNode }) {
  const [holding, setHolding] = useState(false);
  const stop = () => setHolding(false);
  return (
    <button
      type="button" className="w-hold" data-holding={holding}
      onPointerDown={() => setHolding(true)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); setHolding(true); } }}
      onKeyUp={stop} onBlur={stop}
      onAnimationEnd={() => { setHolding(false); onConfirm(); }}
    >
      {children}
    </button>
  );
}
