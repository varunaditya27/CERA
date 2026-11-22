'use client';
import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';

const read = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
const subscribe = (notify: () => void) => {
  const watcher = new MutationObserver(notify);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => watcher.disconnect();
};

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => 'dark');
  const next = theme === 'light' ? 'dark' : 'light';
  const flip = () => {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('cera-theme', next);
    } catch {}
  };
  return (
    <button type="button" className="theme-toggle" onClick={flip} aria-label={`Switch to ${next} theme`}>
      {theme === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
    </button>
  );
}
