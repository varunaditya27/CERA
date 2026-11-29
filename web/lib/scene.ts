export type SceneState = { amp: number; drift: number; rough: number; camY: number; camZ: number; look: number; tilt: number };

const base: SceneState = { amp: 1, drift: 0, rough: 0, camY: 7, camZ: 15, look: -4, tilt: 0 };

export const scene = { cur: { ...base }, tgt: { ...base } };

export const presets = {
  home: { amp: 1.35, camY: 7, camZ: 15, look: -5, drift: 0, rough: 0, tilt: 0 },
  how: { amp: 1, camY: 9, camZ: 14, look: -4, drift: 0, rough: 0, tilt: 0 },
  pick: { amp: 1.6, camY: 5.5, camZ: 12, look: -6, drift: 0, rough: 0, tilt: 0 },
  watch: { amp: 1.3, camY: 7, camZ: 13, look: -5, drift: 1, rough: 0.5, tilt: 0 },
  proof: { amp: 2, camY: 4.5, camZ: 11, look: -7, drift: 0, rough: 0, tilt: 0 },
  data: { amp: 0.8, camY: 10, camZ: 16, look: -3, drift: 0, rough: 0, tilt: 0 },
  cta: { amp: 1.5, camY: 6, camZ: 14, look: -6, drift: 0, rough: 0, tilt: 0 },
  evidence: { amp: 1.2, camY: 6.4, camZ: 12, look: -7, drift: 0, rough: 0, tilt: 0 },
} satisfies Record<string, Partial<SceneState>>;

export function setScene(next: Partial<SceneState>) {
  Object.assign(scene.tgt, next);
}
