'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { ArrowRight, ChatCircleText, Compass, House, MagnifyingGlass, Plus, Pulse, SquaresFour, ArrowsClockwise, Flask, Stack } from '@phosphor-icons/react';
import { api, type Summary } from '@/lib/api';

const views = [['Overview', null, SquaresFour], ['Rounds', 'rounds', ArrowsClockwise], ['Diagnostics', 'diagnostics', Pulse], ['Explorer', 'explorer', Compass]] as const;

export default function CommandPalette() {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [proteins, setProteins] = useState<Summary[]>([]);
  const onProtein = /^\/app\/[^/]+$/.test(path);

  useEffect(() => {
    const toggle = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); } };
    const show = () => setOpen(true);
    window.addEventListener('keydown', toggle);
    window.addEventListener('cera:palette', show);
    return () => { window.removeEventListener('keydown', toggle); window.removeEventListener('cera:palette', show); };
  }, []);
  useEffect(() => { if (open) api<Summary[]>('/api/projects').then(setProteins).catch(() => setProteins([])); }, [open]);

  const run = useCallback((fn: () => void) => { setOpen(false); fn(); }, []);
  const item = (icon: React.ReactNode, label: string, fn: () => void, value = label) => (
    <Command.Item value={value} onSelect={() => run(fn)}>{icon}<span>{label}</span><ArrowRight size={14} className="cmd-go" aria-hidden="true" /></Command.Item>
  );

  return (
    <Command.Dialog open={open} onOpenChange={setOpen} label="Search CERA" className="cmd" overlayClassName="cmd-overlay" contentClassName="cmd-box">
      <div className="cmd-input"><MagnifyingGlass size={18} aria-hidden="true" /><Command.Input placeholder="Search proteins, pages and actions" /></div>
      <Command.List>
        <Command.Empty>Nothing matches.</Command.Empty>
        {onProtein && (
          <Command.Group heading="This protein">
            {item(<ChatCircleText size={18} aria-hidden="true" />, 'Ask about this protein', () => window.dispatchEvent(new Event('cera:ask')))}
            {views.map(([label, view, Icon]) => item(<Icon size={18} aria-hidden="true" />, `Go to ${label}`, () => router.replace(view ? `${path}?view=${view}` : path)))}
          </Command.Group>
        )}
        <Command.Group heading="Go to">
          {item(<House size={18} aria-hidden="true" />, 'Home', () => router.push('/'))}
          {item(<Stack size={18} aria-hidden="true" />, 'Proteins', () => router.push('/app'))}
          {item(<Plus size={18} aria-hidden="true" />, 'Add protein', () => router.push('/new'))}
          {item(<Flask size={18} aria-hidden="true" />, 'Evidence', () => router.push('/evidence'))}
        </Command.Group>
        {proteins.length > 0 && (
          <Command.Group heading="Your proteins">
            {proteins.map((p) => item(<Stack size={18} aria-hidden="true" />, p.name, () => router.push(`/app/${p.id}`), `protein ${p.name} ${p.id}`))}
          </Command.Group>
        )}
      </Command.List>
    </Command.Dialog>
  );
}
