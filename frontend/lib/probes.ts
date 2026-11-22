// Illustrative landscape shared by the 3D scene and the readout; it is not a dataset.
export const PEAKS: [number, number, number, number][] = [
  [-9, -4, 4.2, 3.4],
  [7, -9, 3.6, 2.6],
  [3, 6, 5.0, 4.4],
  [-14, 9, 3.2, 2.2],
  [14, 7, 3.0, 2.0],
  [-2, -16, 3.8, 2.4],
];
export const BELIEF_SHIFT = [3.2, -2.4];

// The same height function is written in GLSL below so probes can sit exactly on the measured surface.
const rugged = (x: number, z: number) =>
  0.42 * Math.sin(x * 1.7 + Math.sin(z * 2.3)) * Math.sin(z * 1.9 + Math.sin(x * 1.3)) +
  0.22 * Math.sin(x * 3.1 + z * 1.2) * Math.sin(z * 2.7 - x * 0.8);
const peaks = (x: number, z: number) => {
  let h = 0;
  PEAKS.forEach(([px, pz, s, a]) => (h += a * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (2 * s * s))));
  return h;
};
const truth = (x: number, z: number) => peaks(x, z) + rugged(x, z) * (0.35 + 0.1 * Math.min(1, peaks(x, z)));

export function makeProbes() {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: { x: number; z: number; y: number }[] = [];
  const goal = [3, 6];
  for (let round = 0; round < 10; round++) {
    for (let k = 0; k < 10; k++) {
      const spread = 1 - round / 11;
      const x = goal[0] + (rand() - 0.5) * 2 * (4 + 22 * spread) * (0.5 + rand() * 0.7);
      const z = goal[1] + (rand() - 0.5) * 2 * (4 + 22 * spread) * (0.5 + rand() * 0.7);
      out.push({ x, z, y: truth(x, z) });
    }
  }
  return out;
}
