"""Every eligible assay that is neither test nor second development set: training data for the cross-protein prior."""
import json

from scripts.ml_upgrade.external.select_assays import OUT, main

if __name__ == '__main__':
    used = set(json.load(OUT.open())['assays']) | set(json.load(OUT.with_name('dev2_assays.json').open())['assays'])
    main(10**6, out=OUT.with_name('pretrain_assays.json'), exclude=used)
