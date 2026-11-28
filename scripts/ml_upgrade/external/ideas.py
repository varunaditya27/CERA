"""Candidate improvements to the Gaussian process, compared on identical label draws.

H6: extra columns in the mutation-indicator block, so the model shares what it learns across variants that touch
the same position (pos) or change to the same amino acid (aa). The indicator kernel is linear on binary columns,
which is why the extra columns are binary.
Usage: python -m scripts.ml_upgrade.external.ideas <new result .json> [dev|dev2|test, comma separated]
"""
import json
import sys
from functools import lru_cache

import numpy as np
import pandas as pd

from app.predictors.gp_group import fit_gp_group
from scripts.ml_upgrade.external.evaluate import main
from scripts.ml_upgrade.external.extract import CAP
from scripts.ml_upgrade.external.select_assays import OUT
from scripts.ml_upgrade.external.select_assays import DMS
from scripts.predictor.datasets import load
from scripts.ml_upgrade.wt_profiles import AA


@lru_cache(None)
def variants(name):
    """(reference, sequences) in the order the saved features use."""
    try:
        reference, sequences, _ = load(name)
        return reference, list(sequences)
    except ValueError:
        g = _data()[lambda d: d.DMS_id == name]
        g = g.iloc[np.random.default_rng(0).permutation(len(g))[:PRETRAIN_CAP if name in _pretrain() else CAP]]
        return g.target_seq.iloc[0], g.mutated_sequence.tolist()


PRETRAIN_CAP = 2000


@lru_cache(None)
def _pretrain():
    return set(json.load(OUT.with_name('pretrain_assays.json').open())['assays'])


@lru_cache(None)
def _data():
    return pd.read_pickle(DMS)


@lru_cache(None)
def extra(name, kind):
    reference, sequences = variants(name)
    length = len(reference)
    x = np.zeros((len(sequences), length + 20), np.float32)
    for n, s in enumerate(sequences):
        for i, (a, b) in enumerate(zip(reference, s)):
            if a != b:
                x[n, i] = 1
                x[n, length + AA.index(b)] = 1
    return {'pos': x[:, :length], 'aa': x[:, length:], 'pos+aa': x}[kind]


def gp(vec, y, tr, te, columns=None):
    x = vec if columns is None else np.hstack([vec, columns])
    rows = {str(i): x[i] for i in range(len(x))}
    scores, ids = {str(i): y[i] for i in tr}, [str(i) for i in tr]
    members, *_ = fit_gp_group(rows, scores, ids, [], 0, [1, 2, 3, 4, 5])
    return members[2].predict(x[te])


def predict(name, vec, zs, y, tr, te):
    return {'gaussian_process': gp(vec, y, tr, te),
            'gp+pos': gp(vec, y, tr, te, extra(name, 'pos')),
            'gp+aa': gp(vec, y, tr, te, extra(name, 'aa')),
            'gp+pos+aa': gp(vec, y, tr, te, extra(name, 'pos+aa'))}


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2].split(',') if len(sys.argv) > 2 else ['dev'], predict)
