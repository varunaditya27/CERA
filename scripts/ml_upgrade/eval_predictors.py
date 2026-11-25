"""Held-out rank correlation (Spearman) of the candidate predictors, fitted on N random labelled variants.

Compared: the earlier ridge on a mean embedding, the augmented ridge blend (previous default), ridge on the
biochemistry features, the Gaussian process (new), and the zero-shot score alone.
Usage: python -m scripts.ml_upgrade.eval_predictors [dataset,...]
"""
import sys

import numpy as np
from scipy.stats import spearmanr
from sklearn.linear_model import RidgeCV

from app.features.biochemistry import DIM as BIO
from app.predictors.augmented_group import fit_augmented_group
from app.predictors.gp_group import fit_gp_group
from scripts.ml_upgrade.search_sim.sim import D, pool
from scripts.predictor.datasets import NAMES

SIZES, SEEDS, TEST = (24, 96, 192), range(6), 4000


def ridge(x, y, tr, te):
    mu, sd = x[tr].mean(0), x[tr].std(0) + 1e-9
    z = (x - mu) / sd
    return RidgeCV(alphas=(.1, 1, 10, 100, 1000)).fit(z[tr], y).predict(z[te])


def main(names):
    for name in names:
        vec, zs, yall = pool(name)
        rows = {str(i): vec[i] for i in range(len(vec))}
        old = np.hstack([vec[:, :1 + 2 * D], vec[:, 1 + 2 * D + BIO:]])
        bio = np.c_[vec[:, 1 + 2 * D:1 + 2 * D + BIO], zs]
        for n in SIZES:
            acc = {k: [] for k in ('mean_embedding_ridge', 'augmented', 'biochemistry_ridge', 'gaussian_process', 'zero_shot')}
            for seed in SEEDS:
                o = np.random.default_rng(seed).permutation(len(yall))
                tr, te = o[:n], o[n:n + TEST]
                ids = [str(i) for i in tr]
                scores = {str(i): yall[i] for i in tr}
                members, *_ = fit_augmented_group({str(i): old[i] for i in tr}, scores, ids, [], 0, [1, 2, 3, 4, 5])
                gp, *_ = fit_gp_group(rows, scores, ids, [], 0, [1, 2, 3, 4, 5])
                pred = {'mean_embedding_ridge': ridge(vec[:, 1 + D:1 + 2 * D], yall[tr], tr, te),
                        'augmented': np.mean([m.predict(old[te]) for m in members], 0),
                        'biochemistry_ridge': ridge(bio, yall[tr], tr, te),
                        'gaussian_process': gp[2].predict(vec[te]), 'zero_shot': zs[te]}
                for k, v in pred.items():
                    acc[k].append(spearmanr(v, yall[te]).statistic)
            print(name, n, {k: round(float(np.nanmean(v)), 2) for k, v in acc.items()}, flush=True)


if __name__ == '__main__':
    main(sys.argv[1].split(',') if len(sys.argv) > 1 else NAMES)
