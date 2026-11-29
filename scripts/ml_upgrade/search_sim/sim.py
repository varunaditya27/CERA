"""Fast closed-loop search simulator on cached features.

Pool = every measured variant of a protein. Start with `START` random labelled variants, then for ROUNDS rounds
a strategy picks BATCH unmeasured variants, their scores are revealed and the strategy refits.
Reported: regret = (pool max - best found) / (pool max - pool median) after each round, and top-1% recall.
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

from app.features import biochemistry
from app.features.variant_vectors import MODEL, build_vectors
from scripts.predictor.benchmark import features
from scripts.predictor.datasets import NAMES, ROOT, load

START, BATCH, ROUNDS = 20, 10, 10
D, BIO = 1280, biochemistry.DIM
_cache = {}


def profile(name):
    with np.load(ROOT / f'output/variant_features/{name}_wtprofile_{MODEL.split("/")[-1]}.npz') as f:
        return f['logp']


def pool(name):
    """(vectors in the Gaussian process layout [zero-shot | site | mean | biochemistry | indicators], zero-shot, scores)."""
    if name not in _cache:
        ref, seqs, y = load(name)
        fb = features(name, MODEL.split('/')[-1])
        old = np.asarray(build_vectors(ref, seqs, fb['zero_shot'], fb['site'], fb['mean']), dtype=np.float32)
        bio = biochemistry.build(profile(name), ref, seqs).astype(np.float32)
        _cache[name] = (np.hstack([old[:, :1 + 2 * D], bio, old[:, 1 + 2 * D:]]), fb['zero_shot'], y)
    return _cache[name]


def zero_shot_start(vec, zs, rng, top=150):
    """Label-free first batch: best zero-shot scores, each next pick as different (mutation pattern) as possible."""
    ind = vec[:, 1 + 2 * D + BIO:]
    cand = list(np.argsort(-zs)[:top])
    chosen = [cand[int(rng.integers(10))]]
    while len(chosen) < START:
        dist = np.array([min(np.abs(ind[c] - ind[k]).sum() for k in chosen) for c in cand])
        dist[[cand.index(k) for k in chosen]] = -1
        chosen.append(cand[int(np.argmax(dist - 0.02 * np.arange(len(cand))))])
    return chosen


def simulate(args):
    name, strategy_name, seed = args
    from scripts.ml_upgrade.search_sim.strategies import STRATEGIES
    vec, zs, y = pool(name)
    rng = np.random.default_rng(1000 + seed)
    measured = zero_shot_start(vec, zs, rng) if os.environ.get('START_MODE') == 'zero_shot' else list(rng.choice(len(y), START, replace=False))
    strategy = STRATEGIES[strategy_name]
    top = set(np.argsort(-y)[:max(1, len(y) // 100)])
    scale = y.max() - np.median(y)
    curve = []
    for _ in range(ROUNDS):
        free = np.setdiff1d(np.arange(len(y)), measured)
        picks = strategy(vec, zs, y, np.array(measured), free, BATCH, rng)
        measured += list(picks)
        curve.append(((y.max() - y[measured].max()) / scale, len(top & set(measured)) / len(top)))
    return np.array(curve)


def run(names, strategies, seeds):
    jobs = [(n, s, k) for n in names for s in strategies for k in range(seeds)]
    with ProcessPoolExecutor(int(os.environ.get('WORKERS', 4))) as ex:
        results = list(ex.map(simulate, jobs, chunksize=1))
    table = {}
    for (n, s, k), c in zip(jobs, results):
        table.setdefault((n, s), []).append(c)
    return {k: np.mean(v, 0) for k, v in table.items()}, {k: np.array(v) for k, v in table.items()}


if __name__ == '__main__':
    strategies = sys.argv[1].split(',')
    seeds = int(sys.argv[2])
    names = sys.argv[3].split(',') if len(sys.argv) > 3 else NAMES
    mean, raw = run(names, strategies, seeds)
    print('final regret (lower is better) / top-1% recall after', ROUNDS * BATCH, 'measurements')
    for n in names:
        print(n.ljust(14), '  '.join(f'{s}: {mean[(n, s)][-1][0]:.3f}/{mean[(n, s)][-1][1]:.2f}' for s in strategies))
    reference = os.environ.get('REFERENCE', strategies[0])
    for s in strategies:
        if s == reference:
            continue
        diff = np.concatenate([raw[(n, s)][:, -1, 0] - raw[(n, reference)][:, -1, 0] for n in names])
        boot = [np.random.default_rng(i).choice(diff, len(diff)).mean() for i in range(2000)]
        print(f'{s} minus {reference}: mean regret {diff.mean():+.3f} (95% CI {np.percentile(boot, 2.5):+.3f} to '
              f'{np.percentile(boot, 97.5):+.3f}); better {int((diff < -1e-9).sum())}, tied {int((abs(diff) <= 1e-9).sum())}, worse {int((diff > 1e-9).sum())} of {len(diff)}')
    np.savez_compressed(os.environ['SAVE'], **{f'{n}|{s}': v for (n, s), v in raw.items()}) if os.environ.get('SAVE') else None
    print('mean'.ljust(14), '  '.join(f'{s}: {np.mean([mean[(n, s)][-1][0] for n in names]):.3f}/{np.mean([mean[(n, s)][-1][1] for n in names]):.2f}' for s in strategies))
