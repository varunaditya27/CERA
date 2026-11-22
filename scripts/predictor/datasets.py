"""Benchmark proteins as (reference, sequences, scores) with a fixed order."""
import csv
import random
from pathlib import Path

import numpy as np

from app.datasets import amylase, hydro, ired
from app.datasets.flip2 import load_flip2

ROOT = amylase.ROOT
GFP = ROOT / 'data/raw/proteingym/GFP_AEQVI_Sarkisyan_2016.csv'
GFP_SAMPLE = 6000


def _reference(path):
    return ''.join(Path(path).read_text().splitlines()[1:])


def _flip2(data, reference_path, lengths=None):
    sequences, scores, *_ = load_flip2(data, reference_path, 10**6, lengths)
    ids = list(sequences)
    return _reference(reference_path), [sequences[i] for i in ids], np.array([scores[i] for i in ids])


def _gfp():
    rows = list(csv.DictReader(GFP.open()))
    reference_row = next(r for r in rows if r['mutant'] and ':' not in r['mutant'])
    # wild type = a single-mutant sequence with that mutation reverted
    mut = reference_row['mutant']
    seq = reference_row['mutated_sequence']
    reference = seq[:int(mut[1:-1]) - 1] + mut[0] + seq[int(mut[1:-1]):]
    rows = [r for r in rows if len(r['mutated_sequence']) == len(reference)]
    random.Random(0).shuffle(rows)
    rows = rows[:GFP_SAMPLE]
    return reference, [r['mutated_sequence'] for r in rows], np.array([float(r['DMS_score']) for r in rows])


def load(name):
    if name == 'amylase':
        return _flip2(amylase.DATA, amylase.REFERENCE)
    if name == 'ired':
        return _flip2(ired.DATA, ired.REFERENCE)
    if name.startswith('hydro-'):
        return _flip2(hydro.DATA, hydro.REFERENCES[name[6:]], set(hydro.PROTEINS.values()))
    if name == 'gfp':
        return _gfp()
    raise ValueError(name)


NAMES = ['amylase', 'ired', 'hydro-P06241', 'hydro-P01053', 'hydro-P0A9X9', 'gfp']
