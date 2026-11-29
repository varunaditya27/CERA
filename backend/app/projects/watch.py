"""Judge whether the model's guesses matched what was measured. Estimates from few results, not guarantees."""
import numpy as np
from scipy.stats import spearmanr

MIN_RESULTS = 5
MIN_RANK = 0.2
TRUSTED_COVERAGE = 0.75
DRIFTING_COVERAGE = 0.5

LABELS = {'waiting': 'Not enough results yet', 'trusted': 'Trusted', 'drifting': 'Drifting', 'unreliable': "Don't rely on it"}


def assess(results):
    """results: dicts with score, mean, lower, upper (what the model said before the score was known)."""
    n = len(results)
    if n < MIN_RESULTS:
        return {'n': n, 'status': 'waiting', 'label': LABELS['waiting'],
                'reason': f'Add {MIN_RESULTS - n} more result{"" if MIN_RESULTS - n == 1 else "s"} to check the guesses.'}
    score = np.array([r['score'] for r in results], dtype=float)
    mean = np.array([r['mean'] for r in results], dtype=float)
    inside = np.array([r['lower'] <= r['score'] <= r['upper'] for r in results])
    coverage = float(inside.mean())
    spread = float(score.std()) or 1.0
    bias = float((score - mean).mean())
    rank = float(spearmanr(mean, score).statistic) if np.ptp(mean) > 0 and np.ptp(score) > 0 else None
    if coverage >= TRUSTED_COVERAGE and (rank is None or rank >= MIN_RANK):
        status = 'trusted'
    elif coverage >= DRIFTING_COVERAGE or coverage >= TRUSTED_COVERAGE:
        status = 'drifting'
    else:
        status = 'unreliable'
    missed = n - int(inside.sum())
    parts = [f'{int(inside.sum())} of {n} results fell inside the predicted range.']
    if missed and abs(bias) > 0.25 * spread:
        parts.append('Guesses ran too high on average.' if bias < 0 else 'Guesses ran too low on average.')
    if rank is not None and rank < MIN_RANK:
        parts.append('The order of the guesses did not match the order of the results.')
    return {'n': n, 'status': status, 'label': LABELS[status], 'reason': ' '.join(parts),
            'coverage': coverage, 'bias': bias, 'rank': rank}
