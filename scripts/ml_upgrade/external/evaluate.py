"""Held-out accuracy of every predictor on the development proteins and on the untouched test assays.

Per protein, per label count N and per seed: fit on N random labelled variants, predict up to TEST others.
Metrics: Spearman rank correlation, and recall@10% (share of the truly best 10% that the predictor puts in its own
top 10%). Averaged over seeds per protein; the summary averages proteins and gives a 95% bootstrap interval over
proteins. A new idea is one more entry in PREDICTORS.
Resumable: finished proteins are appended to <result>.partial as they complete; rerunning the same command skips
them, and the final file is written (and the partial file removed) only when every protein is done.
Usage: python -m scripts.ml_upgrade.external.evaluate <new result .json> [dev|dev2|test, comma separated]
"""
import json
import os
import sys

import numpy as np
from scipy.stats import spearmanr

from app.features.biochemistry import DIM as BIO
from app.predictors.augmented_group import fit_augmented_group
from app.predictors.gp_group import fit_gp_group
from scripts.ml_upgrade.eval_predictors import ridge
from scripts.ml_upgrade.external.extract import FEATURES
from scripts.ml_upgrade.external.select_assays import OUT as ASSAYS
from scripts.ml_upgrade.search_sim.sim import D, pool
from scripts.predictor.datasets import NAMES

SIZES, SEEDS, TEST = (24, 96, 192), range(5), 4000


def recall(pred, y, share=0.1):
    k = max(1, int(len(y) * share))
    return len(set(np.argsort(-pred)[:k]) & set(np.argsort(-y)[:k])) / k


def predict_all(name, vec, zs, y, tr, te):
    rows = {str(i): vec[i] for i in range(len(vec))}
    old = np.hstack([vec[:, :1 + 2 * D], vec[:, 1 + 2 * D + BIO:]])
    bio = np.c_[vec[:, 1 + 2 * D:1 + 2 * D + BIO], zs]
    scores, ids = {str(i): y[i] for i in tr}, [str(i) for i in tr]
    members, *_ = fit_augmented_group({i: old[int(i)] for i in ids}, scores, ids, [], 0, [1, 2, 3, 4, 5])
    gp, *_ = fit_gp_group(rows, scores, ids, [], 0, [1, 2, 3, 4, 5])
    return {'zero_shot': zs[te],
            'mean_embedding_ridge': ridge(vec[:, 1 + D:1 + 2 * D], y[tr], tr, te),
            'augmented': np.mean([m.predict(old[te]) for m in members], 0),
            'biochemistry_ridge': ridge(bio, y[tr], tr, te),
            'gaussian_process': gp[2].predict(vec[te])}


def proteins(which):
    if 'dev' in which:
        for name in NAMES:
            vec, zs, y = pool(name)
            yield name, vec, zs, y
    for group, file in (('test', ASSAYS), ('dev2', ASSAYS.with_name('dev2_assays.json'))):
        if group not in which:
            continue
        for name in json.load(file.open())['assays']:
            with np.load(FEATURES / f'{name}.npz') as f:
                yield name, f['vec'], f['zero_shot'], f['y']


def main(out, which, predict=predict_all):
    partial = f'{out}.partial'
    if os.path.exists(out):
        raise FileExistsError(out)
    results = {}
    if os.path.exists(partial):
        results = {k: v for line in open(partial) for k, v in json.loads(line).items()}
    for name, vec, zs, y in proteins(which):
        if name in results:
            continue
        cell = {}
        for n in SIZES:
            runs = []
            for seed in SEEDS:
                o = np.random.default_rng(seed).permutation(len(y))
                tr, te = o[:n], o[n:n + TEST]
                runs.append({k: (spearmanr(p, y[te]).statistic, recall(p, y[te])) for k, p in predict(name, vec, zs, y, tr, te).items()})
            cell[n] = {k: np.nanmean([r[k] for r in runs], 0).tolist() for k in runs[0]}
        results[name] = cell
        with open(partial, 'a') as f:
            f.write(json.dumps({name: cell}) + '\n')
        print(name, {n: {k: round(v[0], 2) for k, v in c.items()} for n, c in cell.items()}, flush=True)
    with open(out, 'x') as f:
        json.dump(results, f)
    os.remove(partial)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2].split(',') if len(sys.argv) > 2 else ['dev', 'test'])
