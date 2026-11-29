"""Held-out prediction benchmark: fit on N random labelled variants, score on all the rest."""
import json

import numpy as np
from scipy.stats import spearmanr
from sklearn.linear_model import RidgeCV

from app.features.variant_vectors import MODEL, build_vectors
from app.predictors.augmented_group import fit_augmented_group
from scripts.predictor.datasets import NAMES, ROOT, load

SIZES = (24, 48, 96, 192)
SEEDS = range(8)
OUT = ROOT / 'output/variant_features'
SMALL = 'esm2_t6_8M_UR50D'


def features(name, tag):
    with np.load(OUT / f'{name}_{tag}.npz') as f:
        return {k: f[k] for k in f.files}


def top_gain(pred, y, k=20):
    best = np.sort(y)[-k:].mean()
    return (y[np.argsort(-pred)[:k]].mean() - y.mean()) / (best - y.mean())


def main():
    results = {}
    for name in NAMES:
        reference, seqs, y_all = load(name)
        f8, fb = features(name, SMALL), features(name, MODEL.split('/')[-1])
        vectors = np.asarray(build_vectors(reference, seqs, fb['zero_shot'], fb['site'], fb['mean']), dtype=np.float64)
        table = {
            'baseline_ridge_mean8M': lambda tr, te, y: RidgeCV(alphas=(.1, 1, 10, 100)).fit(f8['mean'][tr], y).predict(f8['mean'][te]),
            'zero_shot_650M': lambda tr, te, y: fb['zero_shot'][te],
            'new_group': lambda tr, te, y: _group(vectors, tr, te, y),
        }
        for n in SIZES:
            for label, fit in table.items():
                rho, gain = [], []
                for seed in SEEDS:
                    order = np.random.default_rng(seed).permutation(len(seqs))
                    tr, te = order[:n], order[n:]
                    pred = fit(tr, te, y_all[tr])
                    rho.append(spearmanr(pred, y_all[te]).statistic)
                    gain.append(top_gain(pred, y_all[te]))
                results[f'{name}|{n}|{label}'] = (float(np.nanmean(rho)), float(np.mean(gain)))
            print(name, n, {k.split('|')[2]: round(v[0], 2) for k, v in results.items() if k.startswith(f'{name}|{n}|')}, flush=True)
    json.dump(results, open(OUT / 'benchmark_final.json', 'w'), indent=1)


def _group(vectors, tr, te, y):
    ids = [str(i) for i in tr]
    models, _, _ = fit_augmented_group({str(i): vectors[i] for i in tr}, dict(zip(ids, y)), ids, [], 0, [1, 2, 3, 4, 5])
    return np.mean([m.predict(vectors[te]) for m in models], axis=0)


if __name__ == '__main__':
    main()
