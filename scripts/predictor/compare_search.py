"""Matched search comparison: current ridge predictor vs the augmented predictor, same starts and budget."""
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


def run(dataset, seed, augmented, repair):
    directory = Path(tempfile.mkdtemp()) / 'run'
    run_pilot(directory, seed=seed, reward_spec=SPEC, repair=repair, dataset=dataset, augmented=augmented,
              stop_on_failed_repairs=not repair or False)
    events = [json.loads(line) for line in (directory / 'run.jsonl').read_text().splitlines()]
    data, reference, loader = dataset_source(dataset)
    _, scores, train, data_hash, ref_hash = loader(data, reference, SPEC['hard_constraints']['max_mutations'])
    curve = evaluate(events, scores, set(train), data_hash, ref_hash)['curve']
    shutil.rmtree(directory.parent)
    top = np.sort(np.array(list(scores.values())))[::-1]
    return curve[-1]['best_observed'], curve[-1]['new_measurements'], float(top[0])


def main(dataset, seeds, repair):
    rows = []
    for seed in range(1, seeds + 1):
        old, new = run(dataset, seed, False, repair), run(dataset, seed, True, repair)
        rows.append((old[0], new[0], old[2]))
        print(dataset, seed, 'ridge', round(old[0], 3), 'augmented', round(new[0], 3), 'pool best', round(old[2], 3), flush=True)
    a = np.array(rows)
    print(dataset, 'mean best: ridge', a[:, 0].mean().round(3), 'augmented', a[:, 1].mean().round(3),
          'wins/ties/losses', int((a[:, 1] > a[:, 0]).sum()), int((a[:, 1] == a[:, 0]).sum()), int((a[:, 1] < a[:, 0]).sum()))


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]), len(sys.argv) > 3)
