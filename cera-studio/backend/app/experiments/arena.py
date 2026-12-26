import json
import uuid
import tempfile
import os
from pathlib import Path
from typing import Literal

import numpy as np
from pydantic import BaseModel, Field
from scipy.linalg import cho_factor, cho_solve, solve_triangular
from scipy.spatial.distance import cdist


STRATEGIES = ("random","zero_shot","greedy","ucb","conservative","rf_ucb")
class Config(BaseModel):
    dataset: str = "amylase"
    strategy: Literal["random","zero_shot","greedy","ucb","conservative","rf_ucb"] = "greedy"
    seed: int = Field(0, ge=0, le=2**32-1)
    initial_size: int = Field(8, ge=2, le=128)
    rounds: int = Field(3, ge=1, le=20)
    batch_size: int = Field(4, ge=1, le=16)
    max_mutations: int = Field(4, ge=0, le=32)
    beta: float = Field(1, ge=0, le=10)
    uncertainty_penalty: float = Field(.5, ge=0, le=1)
    distance_penalty: float = Field(.3, ge=0, le=1)
    diversity_bonus: float = Field(.1, ge=0, le=1)

def unit(v):
    return (v-v.min()) / max(float(np.ptp(v)), 1e-12)

def posterior(train, y, pool):
    width = max(float(np.median(cdist(train, train, "sqeuclidean"))), 1e-8)
    kernel = np.exp(-cdist(train, train, "sqeuclidean") / width)
    kernel.flat[::len(y)+1] += .01
    cross = np.exp(-cdist(pool, train, "sqeuclidean") / width)
    factor = cho_factor(kernel, lower=True)
    mean = y.mean() + cross @ cho_solve(factor, y-y.mean())
    basis = solve_triangular(factor[0], cross.T, lower=True)
    std = max(y.std(), 1e-8) * np.sqrt(np.maximum(.01, 1.01-(basis*basis).sum(axis=0)))
    return mean, std

def forest(train, labels, candidates, rng):
    from sklearn.ensemble import RandomForestRegressor
    rf = RandomForestRegressor(n_estimators=32, random_state=int(rng.integers(2**31)))
    rf.fit(train, labels)
    trees = np.array([t.predict(candidates) for t in rf.estimators_])
    mean, std = trees.mean(axis=0), trees.std(axis=0)
    return mean, std

def select(cfg, rng, ids, x, seen, labels, pool, zero, *, gp=posterior, distance=cdist, rf=forest):
    # Only revealed labels cross this boundary.
    train, candidates = x[seen], x[pool]
    if cfg.strategy == "rf_ucb":
        mean, std = rf(train, labels, candidates, rng)
    else:
        mean, std = gp(train, labels, candidates)
    if cfg.strategy == "random":
        rank = rng.random(len(pool))
    elif cfg.strategy == "zero_shot":
        if zero is None:
            raise ValueError("No per-variant zero-shot scores in this cache")
        rank = zero[pool]
    elif cfg.strategy == "conservative":
        rank = (unit(mean) - cfg.uncertainty_penalty * unit(std)
                - cfg.distance_penalty * unit(distance(candidates, train).min(axis=1)))
    elif cfg.strategy in ("ucb","rf_ucb"):
        rank = mean + cfg.beta * std
    else:
        rank = mean
    chosen = []
    diversity = np.zeros(len(pool))
    for _ in range(cfg.batch_size):
        priority = rank + diversity
        priority[chosen] = -np.inf
        i = np.lexsort((ids[pool], -priority))[0]
        chosen.append(i)
        if cfg.strategy == "conservative":
            distances = distance(candidates, candidates[chosen]).min(axis=1)
            diversity = cfg.diversity_bonus * unit(distances)
    return [{"variant_id":str(ids[pool[i]]), "predicted_mean":float(mean[i]),
             "predicted_std":float(std[i])} for i in chosen], pool[chosen]

def replay(cfg, ids, x, y, mutations, zero, fingerprints, **models):
    eligible = np.arange(len(ids)) if mutations is None else np.flatnonzero(mutations <= cfg.max_mutations)
    eligible = eligible[np.argsort(ids[eligible])]
    if len(eligible) < cfg.initial_size + cfg.rounds * cfg.batch_size:
        raise ValueError("Budget exceeds eligible measured variants")
    init, strategy = np.random.SeedSequence(cfg.seed).spawn(2)
    rng = np.random.default_rng(strategy.spawn(len(STRATEGIES))[STRATEGIES.index(cfg.strategy)])
    seen = np.random.default_rng(init).choice(eligible, cfg.initial_size, replace=False)
    result = dict(config=cfg.model_dump(), fingerprints=fingerprints,
                  initial_pool=ids[seen].tolist(), initial_best=float(y[seen].max()), rounds=[],
                  within_1std_rate_definition="Observed batch frequency, not a coverage guarantee.")
    hits = 0
    for n in range(cfg.rounds):
        pool = np.setdiff1d(eligible, seen)
        predictions, picks = select(cfg, rng, ids, x, seen, y[seen], pool, zero, **models)
        record = dict(round=n+1, picks=predictions)
        result["rounds"].append(record)  # Freeze selections and predictions before reveal.
        revealed = y[picks]
        for entry, score in zip(predictions, revealed):
            entry["revealed_score"] = float(score)
            entry["top10pct_hit"] = bool(score >= np.quantile(y[eligible], .9))
        seen = np.concatenate((seen, picks))
        best = float(y[seen].max())
        hits += int((revealed >= np.quantile(y[eligible], .9)).sum())
        record.update(batch_best=float(revealed.max()), best_so_far=best,
                      cumulative_new_measurements=len(seen)-cfg.initial_size,
                      cumulative_top10pct_hits=hits, simple_regret=float(y[eligible].max())-best,
                      within_1std_rate=float(np.mean([abs(e["revealed_score"]-e["predicted_mean"])
                                                     <= e["predicted_std"] for e in predictions])))
    result["initial_regret"] = float(y[eligible].max()) - result["initial_best"]
    return result

def save(directory: Path, result, run_id=None):
    from re import fullmatch
    run_id = run_id or uuid.uuid4().hex
    if not fullmatch("[0-9a-f]{32}",run_id):
        raise ValueError("Invalid run ID")
    payload = json.dumps(dict(result, run_id=run_id), allow_nan=False, indent=2)
    directory.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as f:
        tmp = Path(f.name)
    try:
        tmp.write_text(payload, encoding="utf-8")
        os.link(tmp, directory / (run_id+".json"))
    finally:
        tmp.unlink(missing_ok=True)
    return run_id
