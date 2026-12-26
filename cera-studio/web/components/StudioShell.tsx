'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';

export default function StudioShell() {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('#main h1', { y: 8, opacity: 0, duration: 0.35, clearProps: 'all' });
    });
    return () => media.revert();
  }, [path]);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const scroll = new Lenis({ lerp: 0.09 });
      const tick = (seconds: number) => scroll.raf(seconds * 1000);
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); scroll.destroy(); };
    });
    const toggle = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setOpen(value => !value);
      }
    };
    const show = () => setOpen(true);
    window.addEventListener('keydown', toggle);
    window.addEventListener('studio-commands', show);
    return () => {
      media.revert();
      window.removeEventListener('keydown', toggle);
      window.removeEventListener('studio-commands', show);
    };
  }, []);
  return <Command.Dialog open={open} onOpenChange={setOpen} label="Search CERA Studio" overlayClassName="cmd-overlay">
    <Command.Input placeholder="Find a workspace…" aria-label="Find a workspace" />
    <Command.List><Command.Empty>No matching workspace.</Command.Empty>
      {[['Overview','/'], ['Algorithm Arena','/arena'], ['3D & Heatmap','/proteins'], ['Residue heatmap','/proteins?view=heatmap'], ['Folded structure','/proteins?view=structure'], ['Molecules','/molecules'],['ESOL','/molecules/esol'],['FreeSolv','/molecules/freesolv'],['Lipophilicity','/molecules/lipophilicity']].map(([label, url]) =>
        <Command.Item key={url} onSelect={() => {setOpen(false); router.push(url);}}>{label}</Command.Item>)}
    </Command.List>
  </Command.Dialog>;
}
