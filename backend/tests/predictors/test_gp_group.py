import unittest

import numpy as np
from Bio.Data.IUPACData import protein_weights

from app.features.biochemistry import BASE, DIM, build, conservation
from app.predictors.gp_group import fit_gp_group
from app.predictors.predictor_group import predict_group

D = 8


def vectors(n, seed=0):
    rng = np.random.default_rng(seed)
    site, mean = rng.normal(size=(n, D)), rng.normal(size=(n, D))
    bio, ind = rng.normal(size=(n, DIM)), (rng.random((n, 12)) < 0.2).astype(float)
    truth = site[:, 0] + 0.5 * bio[:, 4] + ind[:, 0]
    zs = truth + rng.normal(scale=0.5, size=n)
    x = np.hstack([zs[:, None], site, mean, bio, ind]).astype(np.float32)
    return {str(i): x[i] for i in range(n)}, {str(i): float(truth[i]) for i in range(n)}


class GpGroupTest(unittest.TestCase):
    def test_group_mean_and_spread_are_posterior_mean_and_deviation(self):
        vecs, y = vectors(120)
        fit = sorted(vecs)[:40]
        members, noise, info = fit_gp_group(vecs, y, fit, [], 0, [1, 2, 3, 4, 5], d=D)
        rest = sorted(vecs)[40:]
        mean, spread = predict_group(members, vecs, rest)
        self.assertEqual(len(members), 5)
        self.assertTrue((spread > 0).all())
        self.assertGreater(np.corrcoef(mean, [y[i] for i in rest])[0, 1], 0.7)
        self.assertEqual(len(info['kernel_scales']), 5)

    def test_uncertainty_is_larger_far_from_the_labelled_variants(self):
        vecs, y = vectors(60)
        fit = sorted(vecs)[:30]
        members, _, _ = fit_gp_group(vecs, y, fit, [], 0, [1, 2, 3, 4, 5], d=D)
        near, far = np.stack([vecs[fit[0]]]), np.stack([vecs[fit[0]] * 5 + 3])
        self.assertLess(predict_group(members, {'a': near[0]}, ['a'])[1][0], predict_group(members, {'b': far[0]}, ['b'])[1][0])

    def test_invalid_inputs_are_rejected(self):
        vecs, y = vectors(30)
        ids = sorted(vecs)[:20]
        with self.assertRaises(ValueError):
            fit_gp_group(vecs, y, ids[:5], [], 0, [1, 2, 3, 4, 5], d=D)
        with self.assertRaises(ValueError):
            fit_gp_group(vecs, y, ids, ids[:1], 0, [1, 2, 3, 4, 5], d=D)
        with self.assertRaises(ValueError):
            fit_gp_group(vecs, y, ids, [], 0, [1, 1, 2, 3, 4], d=D)


class BiochemistryTest(unittest.TestCase):
    def test_single_mutation_features(self):
        logp = np.log(np.full((3, 20), 0.05))
        rows = build(logp, 'AAA', ['AAA', 'AGA'])
        self.assertTrue((rows[0] == 0).all())
        got = dict(zip(BASE, rows[1][:len(BASE)]))
        self.assertEqual((got['to_gly'], got['to_pro'], got['lm_logratio']), (1, 0, 0))
        self.assertAlmostEqual(got['d_mass'], (protein_weights['G'] - protein_weights['A']) / 50)
        self.assertEqual(rows[1][-1], 1)
        self.assertTrue(np.allclose(rows[1][len(BASE):-1], 0, atol=1e-9))

    def test_uniform_profile_is_unconserved_and_peaked_is_conserved(self):
        flat = np.log(np.full((1, 20), 0.05))
        peaked = np.log(np.r_[0.99, np.full(19, 0.01 / 19)])[None]
        self.assertAlmostEqual(conservation(flat)[0], 0.0, places=6)
        self.assertGreater(conservation(peaked)[0], 0.8)


if __name__ == '__main__':
    unittest.main()
