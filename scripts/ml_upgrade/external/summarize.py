"""Summarise evaluate.py results: mean over proteins with a 95% bootstrap interval over proteins.

Prints, per label count, each predictor's Spearman and recall@10%, and its paired gain over REFERENCE.
Usage: python -m scripts.ml_upgrade.external.summarize <result .json> [reference predictor]
"""
import json
import sys

import numpy as np


def interval(values, rng=np.random.default_rng(0), draws=4000):
    means = np.array([values[rng.integers(len(values), size=len(values))].mean() for _ in range(draws)])
    return values.mean(), *np.percentile(means, [2.5, 97.5])


def main(path, reference='gaussian_process'):
    results = json.load(open(path))
    sizes = next(iter(results.values())).keys()
    predictors = next(iter(next(iter(results.values())).values())).keys()
    for n in sizes:
        print(f'--- {n} labels, {len(results)} proteins')
        for k in predictors:
            row = []
            for metric, name in ((0, 'spearman'), (1, 'recall10')):
                v = np.array([r[n][k][metric] for r in results.values()])
                gain = v - np.array([r[n][reference][metric] for r in results.values()])
                row.append(f'{name} {interval(v)[0]:.3f} [{interval(v)[1]:.3f},{interval(v)[2]:.3f}]'
                           f'  vs ref {interval(gain)[0]:+.3f} [{interval(gain)[1]:+.3f},{interval(gain)[2]:+.3f}]')
            print(f'{k:22s}', *row, sep='  ')


if __name__ == '__main__':
    main(*sys.argv[1:])
