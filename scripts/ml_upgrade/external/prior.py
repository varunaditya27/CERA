"""H4: a fitness prior learned from other proteins' measurements, validated by leaving one protein out.

Features must mean the same thing in every protein: the zero-shot score, the 21 biochemistry features, which
amino acids were removed and added, and the mutation's relative position. Target: the variant's rank within its
own assay (normal scores), since assays use different units. Model: gradient-boosted trees.
Usage: python -m scripts.ml_upgrade.external.prior [dev,dev2]   (leave-one-protein-out report)
"""
import json
import sys

import numpy as np
from scipy.stats import norm, rankdata, spearmanr
from sklearn.ensemble import HistGradientBoostingRegressor

from app.features.biochemistry import DIM as BIO
from scripts.ml_upgrade.external.evaluate import D, proteins
from scripts.ml_upgrade.external.ideas import variants
from scripts.ml_upgrade.wt_profiles import AA

PER_PROTEIN = 2000


def table(name, vec, zs):
    reference, sequences = variants(name)
    n, length = len(sequences), len(reference)
    kinds = np.zeros((n, 41), np.float32)
    for k, s in enumerate(sequences):
        for i, (a, b) in enumerate(zip(reference, s)):
            if a != b:
                kinds[k, AA.index(a)] += 1
                kinds[k, 20 + AA.index(b)] += 1
                kinds[k, 40] += i / length
    kinds[:, 40] /= np.maximum(kinds[:, :20].sum(1), 1)
    return np.c_[zs, vec[:, 1 + 2 * D:1 + 2 * D + BIO], kinds]


def load_all(which):
    data = {}
    for name, vec, zs, y in proteins(which):
        data[name] = (table(name, vec, zs), y)
    return data


def normal_scores(y):
    return norm.ppf((rankdata(y) - 0.5) / len(y))


def fit(data, names, seed=0):
    rng = np.random.default_rng(seed)
    x, t = [], []
    for name in names:
        features, y = data[name]
        pick = rng.choice(len(y), min(PER_PROTEIN, len(y)), replace=False)
        x.append(features[pick])
        t.append(normal_scores(y)[pick])
    return HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, max_leaf_nodes=15, l2_regularization=1.0,
                                         random_state=seed).fit(np.vstack(x), np.concatenate(t))


if __name__ == '__main__':
    data = load_all(sys.argv[1].split(',') if len(sys.argv) > 1 else ['dev', 'dev2'])
    rows = {}
    for held in data:
        model = fit(data, [n for n in data if n != held])
        features, y = data[held]
        rows[held] = (spearmanr(features[:, 0], y).statistic, spearmanr(model.predict(features), y).statistic)
        print(f'{held:45s} zero-shot {rows[held][0]:+.3f}  prior {rows[held][1]:+.3f}', flush=True)
    a = np.array(list(rows.values()))
    print('mean', a.mean(0).round(3), 'prior better in', int((a[:, 1] > a[:, 0]).sum()), 'of', len(a))
