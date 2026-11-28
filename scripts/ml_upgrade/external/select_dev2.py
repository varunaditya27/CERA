"""A second development set of 20 assays, disjoint from the test set, for tuning ideas without touching the test."""
import json

from scripts.ml_upgrade.external.select_assays import OUT, main

if __name__ == '__main__':
    main(20, seed=1, out=OUT.with_name('dev2_assays.json'), exclude=set(json.load(OUT.open())['assays']))
