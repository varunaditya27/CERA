'use client';
import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { notifyScene, scene } from '../lib/scene-store';

gsap.registerPlugin(ScrollTrigger);

// On the home page the camera follows the page scroll and the scene fades back behind the content.
export function ScrollCam() {
  useEffect(() => {
    Object.assign(scene, { belief: 1, mistake: 0.12, warn: 0 });
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) {
      Object.assign(scene, { probes: 100, cam: 0.5, dim: 0.6 });
      notifyScene();
      return;
    }
    const trigger = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        scene.cam = self.progress;
        scene.probes = 100 * Math.min(1, self.progress * 3);
        scene.dim = 0.8 - 0.3 * Math.min(1, self.scroll() / (window.innerHeight * 0.6));
        notifyScene();
      },
    });
    return () => trigger.kill();
  }, []);
  return null;
}
