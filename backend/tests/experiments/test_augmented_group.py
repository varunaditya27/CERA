import unittest

import numpy as np

from app.features.variant_vectors import build_vectors
from app.predictors.augmented_group import fit_augmented_group

D = 4


class AugmentedGroupTests(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(0)
        self.reference = 'AAAAAA'
        self.sequences = []
        for _ in range(60):
            s = list(self.reference)
            for i in rng.choice(6, size=2, replace=False):
                s[i] = 'CDEF'[rng.integers(4)]
            self.sequences.append(''.join(s))
        self.sequences = sorted(set(self.sequences))
        n = len(self.sequences)
        effect = {'C': 1.0, 'D': -1.0, 'E': 0.5, 'F': -0.5}
        self.y = np.array([sum(effect[b] for a, b in zip(self.reference, s) if a != b) for s in self.sequences])
        zero = self.y + rng.normal(0, 0.3, n)
        vectors = build_vectors(self.reference, self.sequences, zero, rng.normal(size=(n, D)), rng.normal(size=(n, D)))
        self.vectors = {str(i): v for i, v in enumerate(vectors)}
        self.scores = {str(i): float(v) for i, v in enumerate(self.y)}

    def test_vectors_have_fixed_layout(self):
        width = len(next(iter(self.vectors.values())))
        self.assertEqual(width, 1 + 2 * D + 6 * 4)

    def test_group_recovers_additive_effects(self):
        ids = sorted(self.vectors)
        fit, test = ids[:40], ids[40:]
        members, _, meta = fit_augmented_group(self.vectors, self.scores, fit, [], 0, [1, 2, 3, 4, 5], d=D)
        self.assertEqual(len(members), 5)
        self.assertAlmostEqual(sum(meta['blend_weights']), 1.0)
        x = np.asarray([self.vectors[i] for i in test], dtype=np.float64)
        prediction = np.mean([m.predict(x) for m in members], axis=0)
        truth = np.array([self.scores[i] for i in test])
        self.assertGreater(np.corrcoef(prediction, truth)[0, 1], 0.8)

    def test_rejects_overlap_and_bad_seeds(self):
        ids = sorted(self.vectors)
        with self.assertRaises(ValueError):
            fit_augmented_group(self.vectors, self.scores, ids[:20], ids[:1], 0, [1, 2, 3, 4, 5], d=D)
        with self.assertRaises(ValueError):
            fit_augmented_group(self.vectors, self.scores, ids[:20], [], 0, [1, 1, 2, 3, 4], d=D)


if __name__ == '__main__':
    unittest.main()
