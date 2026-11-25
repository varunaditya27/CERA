"""Paired comparison of one strategy against every other, from a saved raw .npz of simulate() curves."""
import sys

import numpy as np

path, new = sys.argv[1], sys.argv[2]
raw = np.load(path)
names = sorted({k.split('|')[0] for k in raw.files})
strategies = sorted({k.split('|')[1] for k in raw.files})
for s in strategies:
    if s == new:
        continue
    for metric, label, sign in ((0, 'regret', -1), (1, 'top-1% recall', 1)):
        diff = np.concatenate([raw[f'{n}|{new}'][:, -1, metric] - raw[f'{n}|{s}'][:, -1, metric] for n in names]) * sign
        boot = [np.random.default_rng(i).choice(diff, len(diff)).mean() for i in range(4000)]
        print(f'{new} vs {s:10s} {label:14s} gain {diff.mean():+.3f} (95% CI {np.percentile(boot, 2.5):+.3f} to '
              f'{np.percentile(boot, 97.5):+.3f}); better {int((diff > 1e-9).sum())}, tied {int((abs(diff) <= 1e-9).sum())}, '
              f'worse {int((diff < -1e-9).sum())} of {len(diff)}')
