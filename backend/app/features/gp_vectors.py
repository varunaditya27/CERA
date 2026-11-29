"""Candidate vectors for the Gaussian process predictor: [zero-shot | site (d) | mean (d) | biochemistry | indicators].

Built from the score-free variant features and the reference's per-position language-model profile
(`scripts/ml_upgrade/wt_profiles.py`); neither file contains scores.
"""
import hashlib

import numpy as np

from app.datasets.registry import dataset_source
from app.features.biochemistry import AA, build
from app.features.variant_vectors import DIM as D, MODEL, load_variant_vectors, ROOT


def profile_path(dataset):
    return ROOT / 'output/variant_features' / f'{dataset}_wtprofile_{MODEL.split("/")[-1]}.npz'


def load_gp_vectors(dataset):
    """Return ({sequence id: vector}, sha256 over the feature and profile files)."""
    vectors, features_hash = load_variant_vectors(dataset)
    data, reference_path, loader = dataset_source(dataset)
    sequences, *_ = loader(data, reference_path, 10**6)
    reference = ''.join(reference_path.read_text(encoding='utf-8').splitlines()[1:])
    path = profile_path(dataset)
    with np.load(path, allow_pickle=False) as profile:
        logp, letters = profile['logp'], ''.join(profile['residues'])
    if logp.shape != (len(reference), 20) or letters != AA or not np.isfinite(logp).all():
        raise ValueError('Reference profile does not match the dataset')
    biochemistry = build(logp, reference, list(sequences.values()))
    packed = {i: np.concatenate([v[:1 + 2 * D], b.astype(np.float32), v[1 + 2 * D:]])
              for (i, v), b in zip(vectors.items(), biochemistry)}
    return packed, hashlib.sha256((features_hash + hashlib.sha256(path.read_bytes()).hexdigest()).encode()).hexdigest()

