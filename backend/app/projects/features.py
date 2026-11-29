"""Turn a starting sequence and its variants into candidate vectors for the Gaussian process, plus a 2-D map."""
import numpy as np

from app.features.biochemistry import AA, build
from app.features.variant_features import embeddings, load_masked_lm, zero_shot_scores
from app.features.variant_vectors import MODEL, build_vectors

_loaded = {}


def model_embed(reference, sequences):
    """Language-model features on the GPU. A missing GPU is an error, never a silent slow path."""
    import torch
    if not torch.cuda.is_available():
        raise RuntimeError('A GPU is required to read new sequences.')
    if 'lm' not in _loaded:
        _loaded['lm'] = load_masked_lm(MODEL, 'cuda')
    tokenizer, lm = _loaded['lm']
    zero = zero_shot_scores(lm, tokenizer, reference, sequences, 'cuda')
    mean, site = embeddings(lm.base_model, tokenizer, reference, sequences, 'cuda')
    inputs = tokenizer(reference, return_tensors='pt').to('cuda')
    with torch.inference_mode():
        logits = lm(**inputs).logits[0, 1:-1].float()
    columns = [tokenizer.convert_tokens_to_ids(a) for a in AA]
    logp = torch.log_softmax(logits, dim=-1)[:, columns].cpu().numpy()
    return zero, site, mean, logp


def encode(reference, keys, sequences, embed=model_embed):
    """Return ({key: vector}, coords [n, 2] in [-1, 1], d); vector = [zero-shot | site | mean | biochemistry | indicators]."""
    zero, site, mean, logp = embed(reference, sequences)
    d = site.shape[1]
    base = build_vectors(reference, sequences, zero, site, mean)
    bio = build(logp, reference, sequences).astype(np.float32)
    packed = [np.concatenate([v[:1 + 2 * d], b, v[1 + 2 * d:]]) for v, b in zip(base, bio)]
    if not np.isfinite(np.asarray(packed)).all():
        raise ValueError('Non-finite features')
    return dict(zip(keys, packed)), _map(np.hstack([site, mean])), d


def _map(block):
    block = (block - block.mean(0)) / (block.std(0) + 1e-6)
    if len(block) < 3:
        return np.zeros((len(block), 2))
    _, _, vt = np.linalg.svd(block, full_matrices=False)
    coords = block @ vt[:2].T
    return coords / (np.abs(coords).max(0) + 1e-9)
