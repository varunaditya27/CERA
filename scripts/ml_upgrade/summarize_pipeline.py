"""Summarise compare_pipeline output: mean best score, mean regret, and paired outcomes against one reference arm."""
import json
import sys
from collections import defaultdict

import numpy as np

rows = [json.loads(line) for line in open(sys.argv[1])]
reference = sys.argv[2]
by = defaultdict(dict)
for r in rows:
    by[(r['dataset'], r['seed'])][r['arm']] = r
arms = sorted({r['arm'] for r in rows})
datasets = sorted({r['dataset'] for r in rows})
print('mean best score / mean regret (lower regret is better)')
for d in datasets:
    print(d.ljust(14), '  '.join(f"{a}: {np.mean([v[a]['best'] for k, v in by.items() if k[0] == d and a in v]):.3f}/"
                                  f"{np.mean([v[a]['regret'] for k, v in by.items() if k[0] == d and a in v]):.3f}" for a in arms))
for a in arms:
    if a == reference:
        continue
    pairs = [(v[a]['best'], v[reference]['best'], v[a]['regret'] - v[reference]['regret']) for v in by.values() if a in v and reference in v]
    p = np.array(pairs)
    boot = [np.random.default_rng(i).choice(p[:, 2], len(p)).mean() for i in range(4000)]
    print(f'{a} vs {reference}: higher best in {int((p[:, 0] > p[:, 1] + 1e-9).sum())}, equal {int((abs(p[:, 0] - p[:, 1]) <= 1e-9).sum())}, '
          f'lower {int((p[:, 0] < p[:, 1] - 1e-9).sum())} of {len(p)}; regret change {p[:, 2].mean():+.3f} '
          f'(95% CI {np.percentile(boot, 2.5):+.3f} to {np.percentile(boot, 97.5):+.3f})')
