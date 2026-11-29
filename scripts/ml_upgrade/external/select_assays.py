"""Choose the untouched test assays from ProteinGym, once, before any model sees them.

Eligible: at least 1000 variants, reference at most 1000 residues (the language model's limit is 1022 tokens),
not GFP, and no shared sequence with a development protein. A draw with a fixed seed picks N assays and writes
them to test_assays.json. The file must not already exist.
Usage: python -m scripts.ml_upgrade.external.select_assays [N]
A second, disjoint set for tuning ideas: python -m scripts.ml_upgrade.external.select_dev2
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

from scripts.predictor.datasets import NAMES, load

DMS = Path.home() / 'data/proteingym_v1.3/dms.pkl'
OUT = Path(__file__).with_name('test_assays.json')
SEED, MIN_VARIANTS, MAX_LENGTH, K = 0, 1000, 1000, 8


def kmers(sequence):
    return {sequence[i:i + K] for i in range(len(sequence) - K + 1)}


def main(n, seed=SEED, out=OUT, exclude=()):
    data = pd.read_pickle(DMS)
    dev = [kmers(load(name)[0]) for name in NAMES]
    rows = []
    for dms_id, g in data.groupby('DMS_id', sort=True):
        reference = g.target_seq.iloc[0]
        shared = max(len(kmers(reference) & d) / max(1, len(d)) for d in dev)
        if len(g) >= MIN_VARIANTS and len(reference) <= MAX_LENGTH and shared < 0.05 and not dms_id.startswith('GFP_') and dms_id not in exclude:
            rows.append(dms_id)
    chosen = sorted(np.random.default_rng(seed).choice(rows, min(n, len(rows)), replace=False).tolist())
    with out.open('x') as f:
        json.dump({'seed': seed, 'eligible': len(rows), 'assays': chosen}, f, indent=1)
    print(len(rows), 'eligible;', n, 'chosen:', *chosen, sep='\n')


if __name__ == '__main__':
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 40)
