"""Matched search comparison: fixed reward vs evidence-weighted repair vs the earlier menu repair that never stops."""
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

SPEC = json.loads((ROOT / 'configs/reward_spec_example.json').read_text())
ARMS = {'fixed': {}, 'adaptive': {'repair': True, 'adaptive_weights': True},
        'menu_never_stops': {'repair': True, 'stop_on_failed_repairs': False}}


def best(dataset, seed, options):
    directory = Path(tempfile.mkdtemp()) / 'run'
    run_pilot(directory, seed=seed, reward_spec=SPEC, dataset=dataset, augmented=True, **options)
    events = [json.loads(line) for line in (directory / 'run.jsonl').read_text().splitlines()]
    data, reference, loader = dataset_source(dataset)
    _, scores, train, data_hash, ref_hash = loader(data, reference, SPEC['hard_constraints']['max_mutations'])
    value = evaluate(events, scores, set(train), data_hash, ref_hash)['curve'][-1]['best_observed']
    shutil.rmtree(directory.parent)
    return value


if __name__ == '__main__':
    dataset, seeds = sys.argv[1], int(sys.argv[2])
    table = {name: np.array([best(dataset, s, o) for s in range(1, seeds + 1)]) for name, o in ARMS.items()}
    fixed = table['fixed']
    print(dataset, {n: round(float(v.mean()), 3) for n, v in table.items()},
          'adaptive higher/equal/lower vs fixed', int((table['adaptive'] > fixed + 1e-12).sum()),
          int((abs(table['adaptive'] - fixed) <= 1e-12).sum()), int((table['adaptive'] < fixed - 1e-12).sum()), 'of', seeds, flush=True)
