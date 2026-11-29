"""Features for the untouched test assays, in the same layout as the development proteins (see search_sim.sim.pool).

Each assay is subsampled to at most CAP variants (seed 0), then gets the 650M language-model zero-shot score,
changed-position and whole-sequence embeddings, and the reference's per-position profile. Scores are saved next
to the features only so the evaluation can read them in one file; nothing here uses them.
Output: ~/data/proteingym_v1.3/features/<assay>.npz. Resumable: a file is written under a temporary name and renamed,
and on start every existing file must load or it is deleted and redone.
Usage: python -m scripts.ml_upgrade.external.extract [assay,...] [cap]
"""
import gc
import json
import os
import sys
import time

import numpy as np
import pandas as pd
import torch
from transformers import AutoTokenizer, EsmForMaskedLM

from app.features import biochemistry
from app.features.variant_features import extract
from app.features.variant_vectors import MODEL, build_vectors
from scripts.ml_upgrade.external.select_assays import DMS, OUT as ASSAYS
from scripts.ml_upgrade.wt_profiles import AA

FEATURES = DMS.parent / 'features'
CAP = 5000


def profile(reference):
    tok = AutoTokenizer.from_pretrained(MODEL)
    model = EsmForMaskedLM.from_pretrained(MODEL, dtype=torch.bfloat16).cuda().eval()
    cols = torch.tensor(tok.convert_tokens_to_ids(list(AA))).cuda()
    ids = tok(reference, return_tensors='pt')['input_ids'].cuda()
    with torch.no_grad():
        logits = model(input_ids=ids).logits[0].float()
    return torch.log_softmax(logits, -1)[1:-1][:, cols].cpu().numpy()  # model freed on return; caller empties the cache


def done(path):
    try:
        with np.load(path) as f:
            return {'vec', 'zero_shot', 'y'} <= set(f.files) and f['y'].shape[0] == f['vec'].shape[0]
    except Exception:
        return False


def main(names, cap=CAP):
    FEATURES.mkdir(exist_ok=True)
    data = pd.read_pickle(DMS)
    for name in names:
        path = FEATURES / f'{name}.npz'
        if done(path):
            continue
        path.unlink(missing_ok=True)
        start = time.time()
        g = data[data.DMS_id == name]
        g = g.iloc[np.random.default_rng(0).permutation(len(g))[:cap]]
        reference, sequences = g.target_seq.iloc[0], g.mutated_sequence.tolist()
        f = extract(MODEL, reference, sequences)
        gc.collect()
        torch.cuda.empty_cache()
        logp = profile(reference)
        bio = biochemistry.build(logp, reference, sequences).astype(np.float32)
        old = np.asarray(build_vectors(reference, sequences, f['zero_shot'], f['site'], f['mean']), dtype=np.float32)
        cut = 1 + 2 * f['site'].shape[1]
        vec = np.hstack([old[:, :cut], bio, old[:, cut:]])
        with open(f'{path}.tmp', 'wb') as out:
            np.savez(out, vec=vec, zero_shot=f['zero_shot'], y=g.DMS_score.to_numpy(np.float32))
        os.replace(f'{path}.tmp', path)
        print(name, len(sequences), len(reference), f'{time.time() - start:.0f}s', flush=True)
        gc.collect()
        torch.cuda.empty_cache()


if __name__ == '__main__':
    main(sys.argv[1].split(',') if len(sys.argv) > 1 else json.load(ASSAYS.open())['assays'],
         int(sys.argv[2]) if len(sys.argv) > 2 else CAP)
