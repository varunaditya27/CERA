"""Bootstrap group of two ridge models on protein-language-model features, after Hsu et al. (2022).

A candidate vector is laid out as [zero-shot score | mutated-site embedding (d) | mean embedding (d) | mutation
indicators]. Model A ridge-fits the indicators plus the score and site embedding; model B ridge-fits the mean
embedding; model C is a straight-line fit on the zero-shot score alone. A group member blends A, B and C with
weights chosen from out-of-fold predictions, each refit on a bootstrap resample with settings chosen by
cross-validation on all fitting examples.
"""
import itertools

import numpy as np
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.model_selection import KFold

ALPHAS_A = (0.01, 0.1, 1.0, 10.0, 100.0, 1000.0)
ALPHAS_B = (1.0, 10.0, 100.0, 1000.0, 10000.0)
SCALES = (0.0, 1.0, 3.0, 10.0, 30.0)
WEIGHTS = [(a / 10, b / 10, (10 - a - b) / 10) for a, b in itertools.product(range(11), repeat=2) if a + b <= 10]


def pack(zero_shot, site, mean, indicators):
    return np.concatenate([[zero_shot], site, mean, indicators]).astype(np.float32)


class _Layout:
    def __init__(self, d):
        self.d = d

    def blocks(self, x):
        d = self.d
        return x[:, :1 + d], x[:, 1 + d:1 + 2 * d], x[:, 1 + 2 * d:]


class AugmentedMember:
    def __init__(self, layout, stats, scale, weights, models):
        self.layout, self.stats, self.scale, self.weights, self.models = layout, stats, scale, weights, models

    def predict(self, x):
        a, b, c = self.models
        parts = (a.predict(_design_a(self.layout, self.stats, x, self.scale)),
                 b.predict(_design_b(self.layout, self.stats, x)), c.predict(x[:, :1]))
        return sum(w * p for w, p in zip(self.weights, parts))


def _stats(layout, x):
    extra, mean, _ = layout.blocks(x)
    weights = np.r_[1.0, np.full(layout.d, 1 / np.sqrt(layout.d))]
    return {'e_mu': extra.mean(0), 'e_sd': extra.std(0) + 1e-9, 'e_w': weights,
            'm_mu': mean.mean(0), 'm_sd': mean.std(0) + 1e-9}


def _design_a(layout, stats, x, scale):
    extra, _, indicators = layout.blocks(x)
    return np.hstack([indicators, scale * (extra - stats['e_mu']) / stats['e_sd'] * stats['e_w']])


def _design_b(layout, stats, x):
    return (layout.blocks(x)[1] - stats['m_mu']) / stats['m_sd']


def _cv_error(design, y, folds, alpha):
    return np.mean([np.mean((Ridge(alpha=alpha).fit(design[a], y[a]).predict(design[b]) - y[b]) ** 2)
                    for a, b in folds])


def fit_augmented_group(vectors, scores, fitting_ids, reserved_ids, cv_seed, member_seeds, d=1280):
    ids = sorted(fitting_ids)
    if (len(ids) < 10 or len(ids) != len(set(ids)) or set(ids) & set(reserved_ids)
            or len(member_seeds) != 5 or len(set(member_seeds)) != 5):
        raise ValueError('Invalid fitting, reserved or member identifiers')
    x = np.asarray([vectors[i] for i in ids], dtype=np.float64)
    y = np.asarray([scores[i] for i in ids], dtype=np.float64)
    if x.ndim != 2 or not np.isfinite(x).all() or not np.isfinite(y).all():
        raise ValueError('Invalid fitting data')
    layout = _Layout(d)
    stats = _stats(layout, x)
    folds = list(KFold(5, shuffle=True, random_state=cv_seed).split(y))
    best_a = min(((_cv_error(_design_a(layout, stats, x, s), y, folds, a), s, a)
                  for s in SCALES for a in ALPHAS_A))
    design_b = _design_b(layout, stats, x)
    best_b = min((_cv_error(design_b, y, folds, a), a) for a in ALPHAS_B)
    _, scale, alpha_a = best_a
    alpha_b = best_b[1]
    design_a = _design_a(layout, stats, x, scale)
    designs = (design_a, design_b, x[:, :1])
    makers = (lambda: Ridge(alpha=alpha_a), lambda: Ridge(alpha=alpha_b), LinearRegression)
    oof = np.zeros((3, len(ids)))
    for train, test in folds:
        for k, (design, make) in enumerate(zip(designs, makers)):
            oof[k, test] = make().fit(design[train], y[train]).predict(design[test])
    weights = min(WEIGHTS, key=lambda w: np.mean((np.dot(w, oof) - y) ** 2))
    members = []
    for seed in member_seeds:
        index = np.random.default_rng(seed).integers(0, len(ids), size=len(ids))
        members.append(AugmentedMember(layout, stats, scale, weights,
                                       [make().fit(design[index], y[index]) for design, make in zip(designs, makers)]))
    return members, alpha_a, {'scale': scale, 'alpha_indicators': alpha_a, 'alpha_mean_embedding': alpha_b,
                              'blend_weights': list(weights)}
