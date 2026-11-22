'use client';
import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { goTo, presetFor } from '../lib/scene-store';

const Landscape = dynamic(() => import('./landscape').then((m) => m.Landscape), { ssr: false });

export function SceneCanvas() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== '/') goTo(presetFor(pathname));
  }, [pathname]);
  return (
    <>
      <div className="scene-fixed" aria-hidden="true">
        <Landscape />
      </div>
      <div className="scene-veil" data-home={pathname === '/' ? 'true' : undefined} aria-hidden="true" />
    </>
  );
}
