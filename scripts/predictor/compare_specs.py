"""Matched search comparison of reward weight settings with the augmented predictor (fixed reward, no repair)."""
import copy
import json
import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np

from app.datasets.registry import dataset_source
from app.experiments.evaluation import evaluate
from app.experiments.prediction_pilot import run_pilot
from scripts.predictor.datasets import ROOT

BASE = json.loads((ROOT / 'configs/reward_spec_example.json').read_text())
SPECS = {'default': (0.5, 0.3, 0.1), 'explore': (0.0, 0.0, 0.1), 'diverse': (0.5, 0.3, 0.5), 'greedy': (0.0, 0.0, 0.0),
         'bold_diverse': (0.0, 0.0, 0.5)}


def best(dataset, seed, weights):
    spec = copy.deepcopy(BASE)
    for name, value in zip(('uncertainty_penalty', 'distance_penalty', 'diversity_bonus'), weights):
        spec['terms'][name]['weight'] = value
    directory = Path(tempfile.mkdtemp()) / 'run'
    run_pilot(directory, seed=seed, reward_spec=spec, dataset=dataset, augmented=True)
    events = [json.loads(line) for line in (directory / 'run.jsonl').read_text().splitlines()]
    data, reference, loader = dataset_source(dataset)
    _, scores, train, data_hash, ref_hash = loader(data, reference, spec['hard_constraints']['max_mutations'])
    value = evaluate(events, scores, set(train), data_hash, ref_hash)['curve'][-1]['best_observed']
    shutil.rmtree(directory.parent)
    return value


if __name__ == '__main__':
    dataset, seeds = sys.argv[1], int(sys.argv[2])
    table = {name: np.array([best(dataset, s, w) for s in range(1, seeds + 1)]) for name, w in SPECS.items()}
    print(dataset, {name: round(float(v.mean()), 3) for name, v in table.items()},
          {name: int((v >= table['default']).sum()) for name, v in table.items()}, 'of', seeds, flush=True)
