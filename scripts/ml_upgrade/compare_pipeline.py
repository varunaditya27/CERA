"""Matched comparison in the real search loop: same starts, same 100-measurement budget, every arm.

Arms (all use the repository's search loop, scoring each run from its own record):
  ridge_greedy      earlier ridge predictor, pick the highest predicted score        (traditional baseline)
  augmented_reward  language-model predictor + the fixed reward rule                (previous CERA default)
  augmented_ucb     language-model predictor + mean-plus-spread picking
  gp_reward         Gaussian process predictor + the fixed reward rule
  gp_ucb            Gaussian process predictor + mean-plus-spread picking           (new)
Results are appended to a .jsonl file (one line per run) so an interrupted job keeps what it finished.
Usage: python -m scripts.ml_upgrade.compare_pipeline <new output .jsonl> <seeds> [dataset,...]
"""
import json
import shutil
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

from scripts.predictor.datasets import ROOT

SPEC = json.loads((ROOT / 'configs/reward_spec_example.json').read_text())
ARMS = {
    'ridge_greedy': dict(),
    'augmented_reward': dict(augmented=True, reward_spec=SPEC),
    'augmented_ucb': dict(augmented=True, acquisition='ucb'),
    'gp_reward': dict(augmented=True, gp=True, reward_spec=SPEC),
    'gp_ucb': dict(augmented=True, gp=True, acquisition='ucb'),
}
DATASETS = ['amylase', 'ired', 'hydro-P06241', 'hydro-P01053', 'hydro-P0A9X9']


def run(job):
    from app.datasets.registry import dataset_source
    from app.experiments.evaluation import evaluate
    from app.experiments.prediction_pilot import run_pilot
    dataset, arm, seed = job
    directory = Path(tempfile.mkdtemp()) / 'run'
    try:
        run_pilot(directory, seed=seed, dataset=dataset, **ARMS[arm])
        events = [json.loads(line) for line in (directory / 'run.jsonl').read_text().splitlines()]
        data, reference, loader = dataset_source(dataset)
        _, scores, train, data_hash, ref_hash = loader(data, reference, SPEC['hard_constraints']['max_mutations'])
        curve = evaluate(events, scores, set(train), data_hash, ref_hash)['curve']
        values = np.array(list(scores.values()))
        best = curve[-1]['best_observed']
        regret = float((values.max() - best) / (values.max() - np.median(values)))
        return {'dataset': dataset, 'arm': arm, 'seed': seed, 'best': best, 'regret': regret,
                'measurements': curve[-1]['new_measurements']}
    finally:
        shutil.rmtree(directory.parent, ignore_errors=True)


def main(output, seeds, datasets):
    output = Path(output)
    if output.exists():
        raise SystemExit('Output path already exists')
    jobs = [(d, a, s) for s in range(1, seeds + 1) for d in datasets for a in ARMS]
    with ProcessPoolExecutor(3) as pool, output.open('a') as file:
        for row in pool.map(run, jobs, chunksize=1):
            file.write(json.dumps(row) + '\n')
            file.flush()


if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]), sys.argv[3].split(',') if len(sys.argv) > 3 else DATASETS)
