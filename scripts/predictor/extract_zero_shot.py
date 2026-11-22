"""Zero-shot scores from one more language model, saved beside the existing variant features."""
import sys

import numpy as np

from app.features.representations import sequence_id
from app.features.variant_features import load_masked_lm, zero_shot_scores
from scripts.predictor.datasets import NAMES, ROOT, load

OUT = ROOT / 'output/variant_features'


def main(model_name):
    tag = model_name.split('/')[-1]
    tokenizer, model = load_masked_lm(model_name)
    for name in NAMES:
        path = OUT / f'{name}_zs_{tag}.npz'
        if path.exists():
            continue
        reference, sequences, _ = load(name)
        score = zero_shot_scores(model, tokenizer, reference, sequences, 'cuda')
        np.savez_compressed(path, ids=np.array([sequence_id(s) for s in sequences]), model=model_name, zero_shot=score)
        print(name, tag, len(sequences), flush=True)


if __name__ == '__main__':
    main(sys.argv[1])
