export type SceneState = { amp: number; drift: number; rough: number; camY: number; camZ: number; look: number; tilt: number };

const base: SceneState = { amp: 1, drift: 0, rough: 0, camY: 7, camZ: 15, look: -4, tilt: 0 };

export const scene = { cur: { ...base }, tgt: { ...base } };

export const presets = {
  home: { amp: 1.35, camY: 7, camZ: 15, look: -5, drift: 0, rough: 0 },
  predict: { amp: 0.9, camY: 10, camZ: 13, look: -3, drift: 0, rough: 0 },
  search: { amp: 1.1, camY: 6.6, camZ: 13, look: -6, drift: 0, rough: 0 },
  goal: { amp: 0.75, camY: 8, camZ: 17, look: -2, drift: 0, rough: 0 },
  evidence: { amp: 1.2, camY: 6.4, camZ: 12, look: -7, drift: 0, rough: 0 },
} satisfies Record<string, Partial<SceneState>>;

export function setScene(next: Partial<SceneState>) {
  Object.assign(scene.tgt, next);
}
