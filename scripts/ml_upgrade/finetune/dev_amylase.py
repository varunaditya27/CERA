"""Development sweep on amylase only (the project's development protein): layers, steps, learning rate."""
import itertools
import sys

import numpy as np
from scipy.stats import spearmanr

from scripts.ml_upgrade.finetune.marginal_ranking import Marginal, fit
from scripts.predictor.datasets import load


def main():
    name = sys.argv[1] if len(sys.argv) > 1 else 'amylase'
    ref, seqs, y = load(name)
    m = Marginal(ref, seqs)
    for n, (layers, lr, steps) in itertools.product((24, 96), [(2, 2e-5, 40), (4, 2e-5, 40), (4, 5e-5, 40), (8, 2e-5, 40), (4, 2e-5, 100)]):
        r = []
        for seed in range(3):
            order = np.random.default_rng(seed).permutation(len(seqs)); tr, te = order[:n], order[n:]
            s = fit(m, tr, y[tr], layers, lr, steps, seed)
            r.append(spearmanr(s[te], y[te]).statistic)
        print(name, n, layers, lr, steps, round(float(np.mean(r)), 3), flush=True)


if __name__ == '__main__':
    main()
