"""Compute and save variant features for the benchmark proteins (no scores stored)."""
import sys
import time

import numpy as np

from app.features.representations import sequence_id

from app.features.variant_features import extract
from scripts.predictor.datasets import NAMES, ROOT, load

OUT = ROOT / 'output/variant_features'


def main(model_name):
    OUT.mkdir(parents=True, exist_ok=True)
    tag = model_name.split('/')[-1]
    for name in NAMES:
        path = OUT / f'{name}_{tag}.npz'
        if path.exists():
            continue
        reference, sequences, _ = load(name)
        start = time.time()
        features = extract(model_name, reference, sequences)
        np.savez_compressed(path, ids=np.array([sequence_id(x) for x in sequences]),
                            model=model_name, **features)
        print(name, tag, len(sequences), f'{time.time() - start:.0f}s', flush=True)


if __name__ == '__main__':
    main(sys.argv[1])
