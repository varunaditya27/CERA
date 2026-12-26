"""Posterior over an observed set of binary Morgan fingerprints."""
import numpy as np
from scipy.linalg import cho_factor, cho_solve, solve_triangular

from ..experiments.arena import forest


def tanimoto(x, y):
    # Convert before the dot product: uint8 intersections can overflow.
    a, b = np.asarray(x, dtype=np.float32), np.asarray(y, dtype=np.float32)
    intersection = a @ b.T
    union = a.sum(axis=1)[:,None] + b.sum(axis=1) - intersection
    return np.divide(intersection, union, out=np.ones_like(union), where=union>0).astype(float)


def distance(x, y):
    return 1-tanimoto(x,y)


def posterior(train, labels, candidates):
    gram = tanimoto(train,train)
    centre = labels.mean()
    scale = labels.std() or 1.0
    y = (labels-centre)/scale
    best = np.inf
    for noise in (.0001,.001,.01,.1,.5):
        factor = cho_factor(gram + np.eye(len(y))*(noise+1e-8), lower=True)
        alpha = cho_solve(factor,y)
        loss = .5*y.dot(alpha) + np.log(np.diag(factor[0])).sum()
        if loss < best:
            best, chosen, weights = loss, factor, alpha
    cross = tanimoto(train,candidates)
    proj = solve_triangular(chosen[0],cross,lower=True)
    return centre+scale*(weights @ cross), scale*np.sqrt(np.maximum(0.,1-(proj*proj).sum(axis=0)))


MODELS = dict(gp=posterior, distance=distance, rf=forest)
