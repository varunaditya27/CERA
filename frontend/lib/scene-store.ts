import gsap from 'gsap';

// One landscape lives behind the whole app. Pages and scroll stories write to this object; the scene reads it.
export type SceneState = {
  reveal: number;
  belief: number;
  probes: number;
  mistake: number;
  warn: number;
  cam: number;
  dim: number;
};

export const scene: SceneState = { reveal: 0, belief: 0, probes: 0, mistake: 0, warn: 0, cam: 0, dim: 1 };

const listeners = new Set<() => void>();
export const onSceneChange = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const notifyScene = () => listeners.forEach((l) => l());

// Where the camera sits and what the scene shows on each page.
export const presets: Record<string, Partial<SceneState>> = {
  home: { belief: 0, probes: 0, mistake: 0, warn: 0, cam: 0, dim: 1 },
  lab: { belief: 1, probes: 0, mistake: 0.12, warn: 0, cam: 0.36, dim: 0.62 },
  predict: { belief: 1, probes: 14, mistake: 0.12, warn: 0, cam: 0.2, dim: 0.6 },
  goals: { belief: 1, probes: 0, mistake: 0.5, warn: 0.5, cam: 0.12, dim: 0.58 },
  findings: { belief: 0.6, probes: 100, mistake: 0.12, warn: 0, cam: 0.98, dim: 0.58 },
  proteins: { belief: 0, probes: 0, mistake: 0, warn: 0, cam: 0.72, dim: 0.62 },
  how: { belief: 1, probes: 40, mistake: 0.4, warn: 0.25, cam: 0.52, dim: 0.58 },
  quiet: { belief: 0, probes: 0, mistake: 0, warn: 0, cam: 0.9, dim: 0.5 },
};

export function presetFor(pathname: string) {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/experiments')) return 'lab';
  if (pathname.startsWith('/predict')) return 'predict';
  if (pathname.startsWith('/goals')) return 'goals';
  if (pathname.startsWith('/results')) return 'findings';
  if (pathname.startsWith('/datasets')) return 'proteins';
  if (pathname.startsWith('/workflow')) return 'how';
  return 'quiet';
}

const calm = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function goTo(name: string) {
  const target = presets[name] ?? presets.quiet;
  gsap.to(scene, {
    ...target,
    duration: calm() ? 0 : 2.0,
    ease: 'power3.inOut',
    overwrite: 'auto',
    onUpdate: notifyScene,
    onComplete: notifyScene,
  });
}

// The Lab page calls this while a search runs, so the scene drops the tests as they happen.
export function runProbes(from: number, to: number, seconds: number) {
  gsap.fromTo(
    scene,
    { probes: from },
    {
      probes: to,
      duration: calm() ? 0 : seconds,
      ease: 'power1.inOut',
      overwrite: 'auto',
      onUpdate: notifyScene,
    },
  );
}
