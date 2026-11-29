"""Matched search comparison of acquisition rules with the augmented predictor (no reward specification)."""
import json
import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np

from app.datasets.registry import dataset_source
from app.experiments.evaluation import evaluate
from app.experiments.prediction_pilot import run_pilot


def best(dataset, seed, acquisition):
    directory = Path(tempfile.mkdtemp()) / 'run'
    run_pilot(directory, seed=seed, dataset=dataset, augmented=True, acquisition=acquisition)
    events = [json.loads(line) for line in (directory / 'run.jsonl').read_text().splitlines()]
    data, reference, loader = dataset_source(dataset)
    _, scores, train, data_hash, ref_hash = loader(data, reference, 4)
    value = evaluate(events, scores, set(train), data_hash, ref_hash)['curve'][-1]['best_observed']
    shutil.rmtree(directory.parent)
    return value


if __name__ == '__main__':
    dataset, seeds = sys.argv[1], int(sys.argv[2])
    rows = np.array([[best(dataset, s, a) for a in (None, 'ei', 'ucb')] for s in range(1, seeds + 1)])
    print(dataset, 'mean best: greedy', rows[:, 0].mean().round(3), 'ei', rows[:, 1].mean().round(3), 'ucb', rows[:, 2].mean().round(3),
          'ei>=greedy', int((rows[:, 1] >= rows[:, 0]).sum()), 'ucb>=greedy', int((rows[:, 2] >= rows[:, 0]).sum()), 'of', seeds, flush=True)
