"""Biochemistry-aware variant features, summed over the mutations of a variant.

Per mutation (position i, original a, new b): language-model log-ratio, change in hydropathy (Kyte-Doolittle), change
in residue mass, change in charge, BLOSUM62 score, flags for proline, glycine, aromatic and charged changes, and
the same quantities weighted by how conserved the position is (1 - normalised entropy of the language model's
wild-type distribution), because the same change costs more at a constrained site. Plus the number of mutations.
"""
import numpy as np
from Bio.Align import substitution_matrices
from Bio.Data.IUPACData import protein_weights
from Bio.SeqUtils.ProtParamData import kd

AA = 'ACDEFGHIKLMNPQRSTVWY'
BLOSUM = substitution_matrices.load('BLOSUM62')
CHARGE = {**{a: 0.0 for a in AA}, 'K': 1.0, 'R': 1.0, 'D': -1.0, 'E': -1.0, 'H': 0.1}
AROMATIC, HYDROPHOBIC = set('FWY'), set('AVILMFWC')
BASE = ['lm_logratio', 'd_hydropathy', 'd_mass', 'd_charge', 'blosum', 'to_pro', 'to_gly', 'from_gly', 'to_arom',
        'from_arom', 'to_charged', 'to_hydrophobic', 'abs_hydropathy', 'abs_mass']
WEIGHTED = ('lm_logratio', 'abs_hydropathy', 'abs_mass', 'blosum', 'to_pro', 'to_charged')
FEATURE_NAMES = BASE + [f'{k}*conserved' for k in WEIGHTED] + ['n_mutations']
DIM = len(FEATURE_NAMES)


def conservation(logp):
    p = np.exp(logp)
    p /= p.sum(1, keepdims=True)
    return 1 + (p * np.log(p + 1e-12)).sum(1) / np.log(20)


def _mutation(logp, i, a, b):
    dh, dm = kd[b] - kd[a], (protein_weights[b] - protein_weights[a]) / 50
    return np.array([logp[i, AA.index(b)] - logp[i, AA.index(a)], dh, dm, CHARGE[b] - CHARGE[a], BLOSUM[a][b],
                     b == 'P', b == 'G', a == 'G', b in AROMATIC, a in AROMATIC, b in 'DEKR', b in HYDROPHOBIC,
                     abs(dh), abs(dm)], dtype=np.float64)


def build(logp, reference, sequences):
    """logp: [len(reference), 20] language-model log-probabilities of the reference (letters in AA order)."""
    conserved = conservation(logp)
    weighted = [BASE.index(k) for k in WEIGHTED]
    rows = np.zeros((len(sequences), DIM))
    for n, sequence in enumerate(sequences):
        for i, (a, b) in enumerate(zip(reference, sequence)):
            if a != b:
                f = _mutation(logp, i, a, b)
                rows[n, :len(BASE)] += f
                rows[n, len(BASE):-1] += f[weighted] * conserved[i]
                rows[n, -1] += 1
    return rows
