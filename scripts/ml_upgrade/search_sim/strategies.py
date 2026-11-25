"""Candidate selection strategies. Signature: (vectors, zero_shot, y, measured, free, batch, rng) -> picked indices.
`vectors` use the Gaussian process layout [zero-shot | site (D) | mean (D) | biochemistry | indicators]; strategies see
y only at `measured` indices."""
import numpy as np
from scipy.stats import norm
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import RidgeCV

from app.features.biochemistry import DIM as BIO
from app.predictors.augmented_group import fit_augmented_group
from app.predictors.gp_group import fit_gp_group

D = 1280
_views = {}


def _top(score, free, batch):
    return free[np.argsort(-score[free])[:batch]]


def random_pick(vec, zs, y, measured, free, batch, rng):
    return rng.choice(free, batch, replace=False)


def zero_shot(vec, zs, y, measured, free, batch, rng):
    return _top(zs, free, batch)


def onehot_ridge(vec, zs, y, measured, free, batch, rng):
    x = vec[:, 1 + 2 * D + BIO:]
    return _top(RidgeCV(alphas=(.1, 1, 10, 100)).fit(x[measured], y[measured]).predict(x), free, batch)


def esm_rf(vec, zs, y, measured, free, batch, rng):
    x = vec[:, 1 + D:1 + 2 * D]
    m = RandomForestRegressor(100, n_jobs=1, random_state=int(rng.integers(1 << 30))).fit(x[measured], y[measured])
    return _top(m.predict(x), free, batch)


def _view(vec):
    """Per-pool helpers cached by identity: id -> row dictionary for the Gaussian process, earlier layout for ridge."""
    if id(vec) not in _views:
        _views.clear()
        old = np.hstack([vec[:, :1 + 2 * D], vec[:, 1 + 2 * D + BIO:]])
        _views[id(vec)] = (vec, {str(i): vec[i] for i in range(len(vec))}, old)
    return _views[id(vec)]


def _aug(vec, y, measured, seed):
    _, _, old = _view(vec)
    ids = [str(i) for i in measured]
    members, _, _ = fit_augmented_group({str(i): old[i] for i in measured}, {str(i): y[i] for i in measured}, ids, [], 0,
                                        [seed + k for k in range(1, 6)])
    return np.array([m.predict(old) for m in members])


def aug_greedy(vec, zs, y, measured, free, batch, rng):
    return _top(_aug(vec, y, measured, int(rng.integers(1 << 20))).mean(0), free, batch)


def aug_ucb(vec, zs, y, measured, free, batch, rng):
    p = _aug(vec, y, measured, int(rng.integers(1 << 20)))
    return _top(p.mean(0) + p.std(0), free, batch)


def _gp(vec, y, measured, free):
    _, rows, _ = _view(vec)
    ids = [str(i) for i in measured]
    members, _, _ = fit_gp_group(rows, {i: y[int(i)] for i in ids}, ids, [], 0, [1, 2, 3, 4, 5])
    return members[0].posterior.predict(vec[free])


def gp_ucb(vec, zs, y, measured, free, batch, rng, kappa=1.0):
    mean, std = _gp(vec, y, measured, free)
    return free[np.argsort(-(mean + kappa * std))[:batch]]


def gp_greedy(vec, zs, y, measured, free, batch, rng):
    return gp_ucb(vec, zs, y, measured, free, batch, rng, kappa=0.0)


def gp_ei(vec, zs, y, measured, free, batch, rng):
    mean, std = _gp(vec, y, measured, free)
    z = (mean - y[measured].max()) / std
    return free[np.argsort(-(std * (z * norm.cdf(z) + norm.pdf(z))))[:batch]]


STRATEGIES = {'random': random_pick, 'zeroshot': zero_shot, 'onehot': onehot_ridge, 'esm_rf': esm_rf,
              'aug': aug_greedy, 'aug_ucb': aug_ucb, 'gp_greedy': gp_greedy, 'gp_ucb': gp_ucb, 'gp_ei': gp_ei}
