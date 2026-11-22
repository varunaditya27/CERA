"""Load score-free language-model features for a dataset and pack them into candidate vectors."""
import hashlib

import numpy as np

from app.datasets.amylase import ROOT
from app.datasets.registry import dataset_source
from app.features.representations import sequence_id
from app.predictors.augmented_group import pack

MODEL = 'facebook/esm2_t33_650M_UR50D'
DIM = 1280


def cache_path(dataset):
    return ROOT / 'output/variant_features' / f'{dataset}_{MODEL.split("/")[-1]}.npz'


def load_variant_vectors(dataset):
    """Return ({sequence id: vector}, sha256 of the feature file); raises if the file does not match the data."""
    data, reference_path, loader = dataset_source(dataset)
    sequences, *_ = loader(data, reference_path, 10**6)
    reference = ''.join(reference_path.read_text(encoding='utf-8').splitlines()[1:])
    path = cache_path(dataset)
    with np.load(path, allow_pickle=False) as archive:
        ids, model = archive['ids'].tolist(), str(archive['model'])
        zero, site, mean = archive['zero_shot'], archive['site'], archive['mean']
    expected = [sequence_id(s) for s in sequences.values()]
    if ids != expected or model != MODEL or site.shape[1] != DIM or not all(np.isfinite(a).all() for a in (zero, site, mean)):
        raise ValueError('Variant feature file does not match the dataset or model')
    return dict(zip(ids, build_vectors(reference, list(sequences.values()), zero, site, mean))), \
        hashlib.sha256(path.read_bytes()).hexdigest()


def build_vectors(reference, sequences, zero, site, mean):
    mutated = [[(i, b) for i, (a, b) in enumerate(zip(reference, s)) if a != b] for s in sequences]
    columns = {key: n for n, key in enumerate(sorted({key for row in mutated for key in row}))}
    vectors = []
    for n, row in enumerate(mutated):
        indicators = np.zeros(len(columns), np.float32)
        indicators[[columns[key] for key in row]] = 1
        vectors.append(pack(zero[n], site[n], mean[n], indicators))
    return vectors
