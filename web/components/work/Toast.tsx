'use client';

import { createContext, useCallback, useContext, useState } from 'react';

type Kind = 'ok' | 'best' | 'error';
type Item = { id: number; text: string; kind: Kind };
const Ctx = createContext<(text: string, kind?: Kind) => void>(() => {});
let next = 0;

export const useToast = () => useContext(Ctx);

export function Toasts({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const push = useCallback((text: string, kind: Kind = 'ok') => {
    const id = next++;
    setItems((list) => [...list, { id, text, kind }]);
    setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 5500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="w-toasts" role="status" aria-live="polite">
        {items.map((i) => <div key={i.id} className="w-toast" data-kind={i.kind}>{i.text}</div>)}
      </div>
    </Ctx.Provider>
  );
}
