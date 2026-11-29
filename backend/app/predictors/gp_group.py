"""Gaussian process predictor group.

Prior mean: a straight line in the language-model zero-shot score. Covariance: a sum of five kernels over the
candidate vector (see `app.features.gp_vectors`): linear and Gaussian on the changed-position embedding, Gaussian on
the whole-sequence embedding, linear on the mutation indicators, linear on the biochemistry features. The kernel
scales and the noise are fitted by marginal likelihood on the labelled variants. The five "members" the rest of the
pipeline expects are the posterior mean shifted by fixed multiples of the posterior standard deviation, so the group
mean is the posterior mean and the group spread (population standard deviation) is the posterior standard deviation.
"""
import numpy as np
import torch
from scipy.linalg import cho_factor, cho_solve
from scipy.optimize import minimize

from app.features.biochemistry import DIM as BIO

DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'
OFFSETS = np.sqrt(2) * np.array([-1.0, -0.5, 0.0, 0.5, 1.0])
STARTS = (np.log([1, 1, 1, 1, 1, .3]), np.log([.1, .3, .3, 1, .3, .1]), np.log([3, .1, .1, .1, 1, 1]))
_pool_stats = {}


def _tensor(a):
    return torch.as_tensor(np.ascontiguousarray(a), dtype=torch.float32, device=DEVICE)


class _Blocks:
    """Standardised blocks of candidate vectors; statistics come from every candidate (no scores involved)."""

    def __init__(self, stats, d):
        self.stats, self.d = stats, d

    def __call__(self, x):
        d = self.d
        site, mean, bio, ind = x[:, 1:1 + d], x[:, 1 + d:1 + 2 * d], x[:, 1 + 2 * d:1 + 2 * d + BIO], x[:, 1 + 2 * d + BIO:]
        (m1, s1), (m2, s2), (m3, s3) = self.stats
        return {'zs': x[:, 0], 'site': _tensor((site - m1) / s1 / np.sqrt(d)), 'mean': _tensor((mean - m2) / s2 / np.sqrt(d)),
                'bio': _tensor((bio - m3) / s3 / np.sqrt(BIO)), 'ind': _tensor(ind)}


def _kernels(a, b):
    def rbf(key):
        dist = (a[key] ** 2).sum(1)[:, None] + (b[key] ** 2).sum(1)[None] - 2 * a[key] @ b[key].T
        return torch.exp(-dist.clamp_min(0) / 2)
    return [a['site'] @ b['site'].T, rbf('site'), rbf('mean'), a['ind'] @ b['ind'].T / 3.0, a['bio'] @ b['bio'].T]


def _prior_variance(a, scales):
    n = a['ind'].shape[0]
    parts = [(a['site'] ** 2).sum(1), torch.ones(n, device=DEVICE), torch.ones(n, device=DEVICE), a['ind'].sum(1) / 3.0,
             (a['bio'] ** 2).sum(1)]
    return sum(float(s) * p for s, p in zip(scales, parts))


class _Posterior:
    def __init__(self, blocks, train_x, y):
        self.blocks = blocks
        self.train = blocks(train_x)
        zs = self.train['zs']
        line = np.c_[np.ones(len(zs)), zs]
        self.beta = np.linalg.lstsq(line, y, rcond=None)[0]
        residual = y - line @ self.beta
        self.scale_y = residual.std() + 1e-9
        r = residual / self.scale_y
        grams = [g.double().cpu().numpy() for g in _kernels(self.train, self.train)]
        eye = np.eye(len(r))

        def nll(theta):
            s, noise = np.exp(theta[:-1]), np.exp(theta[-1])
            try:
                c = cho_factor(sum(si * g for si, g in zip(s, grams)) + (noise + 1e-6) * eye, lower=True)
            except np.linalg.LinAlgError:
                return 1e10
            return 0.5 * r @ cho_solve(c, r) + np.log(np.diag(c[0])).sum()

        best = min((minimize(nll, start, method='L-BFGS-B', bounds=[(-8, 4)] * 5 + [(-6, 2)]) for start in STARTS),
                   key=lambda res: res.fun)
        self.scales, self.noise = np.exp(best.x[:-1]), float(np.exp(best.x[-1]))
        chol = cho_factor(sum(si * g for si, g in zip(self.scales, grams)) + (self.noise + 1e-6) * eye, lower=True)
        self.L = torch.as_tensor(np.tril(chol[0]), dtype=torch.float64, device=DEVICE)
        self.alpha = _tensor(cho_solve(chol, r))
        self._last = None

    def predict(self, x):
        """Posterior mean and standard deviation of every row of x; the last call is remembered for the members."""
        if self._last is not None and self._last[0] is x:
            return self._last[1]
        a = self.blocks(x)
        k = sum(float(s) * g for s, g in zip(self.scales, _kernels(a, self.train)))
        mean = self.beta[0] + self.beta[1] * a['zs'] + self.scale_y * (k @ self.alpha).cpu().numpy()
        solved = torch.cholesky_solve(k.double().T, self.L)
        variance = _prior_variance(a, self.scales).double() - (k.double() * solved.T).sum(1)
        result = mean, self.scale_y * variance.clamp_min(1e-12).sqrt().cpu().numpy()
        self._last = (x, result)
        return result


class GPMember:
    def __init__(self, posterior, offset):
        self.posterior, self.offset = posterior, offset

    def predict(self, x):
        mean, std = self.posterior.predict(x)
        return mean + self.offset * std


def fit_gp_group(vectors, scores, fitting_ids, reserved_ids, cv_seed, member_seeds, d=1280):
    ids = sorted(fitting_ids)
    if (len(ids) < 10 or len(ids) != len(set(ids)) or set(ids) & set(reserved_ids)
            or len(member_seeds) != 5 or len(set(member_seeds)) != 5):
        raise ValueError('Invalid fitting, reserved or member identifiers')
    x = np.asarray([vectors[i] for i in ids], dtype=np.float64)
    y = np.asarray([scores[i] for i in ids], dtype=np.float64)
    if x.ndim != 2 or not np.isfinite(x).all() or not np.isfinite(y).all():
        raise ValueError('Invalid fitting data')
    key = id(vectors)
    if key not in _pool_stats:
        _pool_stats.clear()
        pool = np.asarray(list(vectors.values()), dtype=np.float32)
        ranges = [(1, 1 + d), (1 + d, 1 + 2 * d), (1 + 2 * d, 1 + 2 * d + BIO)]
        _pool_stats[key] = (vectors, [(pool[:, a:b].mean(0, dtype=np.float64), pool[:, a:b].std(0, dtype=np.float64) + 1e-6) for a, b in ranges])
    posterior = _Posterior(_Blocks(_pool_stats[key][1], d), x, y)
    members = [GPMember(posterior, offset) for offset in OFFSETS]
    return members, posterior.noise, {'kernel_scales': [float(s) for s in posterior.scales], 'noise': posterior.noise}
