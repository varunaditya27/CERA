"""Built-in example projects made from the benchmark datasets."""
import random

from app.datasets.registry import dataset_source

EXAMPLES = {
    'ired': 'Imine reductase',
    'hydro-P0A9X9': 'Hydrophobic core P0A9X9',
    'amylase': 'Alpha amylase',
}
SIZE = 400
STARTING = 40


def example_upload(dataset):
    """Return (name, starting sequence, csv text with every score) for a built-in dataset."""
    if dataset not in EXAMPLES:
        raise ValueError('Unknown example')
    data, reference_path, loader = dataset_source(dataset)
    sequences, scores, *_ = loader(data, reference_path, 4)
    reference = ''.join(reference_path.read_text(encoding='utf-8').splitlines()[1:])
    ids = random.Random(0).sample(sorted(sequences), SIZE)
    rows = ['mutations,score']
    for i in ids:
        changes = ':'.join(f'{a}{n}{b}' for n, (a, b) in enumerate(zip(reference, sequences[i]), start=1) if a != b)
        rows.append(f'{changes or "WT"},{scores[i]:.6g}')
    return EXAMPLES[dataset], reference, '\n'.join(rows) + '\n'
