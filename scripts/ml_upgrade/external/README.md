<div align="center">

# Accuracy research on untouched proteins

Exploratory, started 28 November 2026. State, commands and plan, so a session can resume.

</div>

## Goal

Raise held-out prediction accuracy of the Gaussian process predictor (rank correlation, and recall of the best 10%) with 24 to 192 labelled variants. Every idea is judged on proteins that no design decision has seen.

## Protein groups

| Group | File | Count | Variants per assay | Use |
| --- | --- | ---: | ---: | --- |
| dev | the six CERA proteins (`scripts/predictor/datasets.py`) | 6 | all | tune ideas |
| dev2 | `dev2_assays.json` | 20 | up to 5000 | tune ideas |
| pretrain | `pretrain_assays.json` | 114 | up to 2000 | train the cross-protein prior |
| test | `test_assays.json` | 40 | up to 5000 | judge only; never tune on it |

All come from the 217 ProteinGym v1.3 assays at `~/data/proteingym_v1.3/dms.pkl` (not in the repo; rebuilt from the OATML parquet files on Hugging Face, see below). The three ProteinGym groups are disjoint and exclude assays sharing sequence with the six CERA proteins. Features are in `~/data/proteingym_v1.3/features/<assay>.npz`.

## Resuming

Run from the repo root with `export PYTHONPATH=backend:. TORCH_DISABLE_NATIVE_JIT=1`. Both steps are safe to kill at any time and to rerun with the same command.

Feature extraction skips finished assays and redoes any file that fails to load. Start each group in the background with `setsid ... &` and save the PID (never `pkill -f`):

```sh
.venv/bin/python -m scripts.ml_upgrade.external.extract "$(.venv/bin/python -c "import json;print(','.join(json.load(open('scripts/ml_upgrade/external/dev2_assays.json'))['assays']))")"
.venv/bin/python -m scripts.ml_upgrade.external.extract "$(.venv/bin/python -c "import json;print(','.join(json.load(open('scripts/ml_upgrade/external/pretrain_assays.json'))['assays']))")" 2000
```

Count what is done: `ls ~/data/proteingym_v1.3/features | wc -l`. The full set is 41 (test and one early trial), plus 20 dev2, plus 114 pretrain, so 175 files.

Evaluation appends each finished protein to `<result>.partial` and resumes from it:

```sh
.venv/bin/python -m scripts.ml_upgrade.external.evaluate output/ml_upgrade_logs/<new name>.json test
.venv/bin/python -m scripts.ml_upgrade.external.summarize output/ml_upgrade_logs/<name>.json
```

If `~/data/proteingym_v1.3/dms.pkl` is missing, download the five `DMS_substitutions/train-0000N-of-00005.parquet` files from `huggingface.co/datasets/OATML-Markslab/ProteinGym_v1` (the Harvard server fails certificate checks), concatenate them with pandas and pickle the result. The repo `.venv` was made with `--system-site-packages` plus `pyarrow`.

## Results so far

Baseline on the 40 test proteins (`output/ml_upgrade_logs/external_test_baseline.json`), Spearman:

| Labels | Zero-shot | Earlier ridge | Gaussian process |
| ---: | ---: | ---: | ---: |
| 24 | 0.448 | 0.485 | 0.497 |
| 96 | 0.448 | 0.593 | 0.606 |
| 192 | 0.448 | 0.640 | 0.656 |

The harness reproduces the documented 0.56 at 96 labels on the six CERA proteins.

| Idea | Result |
| --- | --- |
| H6: position and amino-acid indicator columns in the Gaussian process | No gain on dev (0.560 against 0.559 at 96 labels) |
| H2: ESM-2 3B zero-shot instead of 650M | No better (mean 0.382 against 0.386 on the six CERA proteins) |

## Plan

1. H4: cross-protein prior. `prior.py` trains gradient-boosted trees on other proteins' within-assay ranks, using features that transfer (zero-shot, biochemistry, amino-acid change, relative position), and tests it leaving one protein out. With only 5 training proteins it did not beat zero-shot; rerun with dev2 plus pretrain (about 130 proteins). If it clearly beats zero-shot, use it as the Gaussian process starting guess and test on dev2, then once on test.
2. H1b: masked-marginal zero-shot scoring (mask each mutated position) and ensembles of several language models.
3. H5: stack predictors with learned weights.
4. H3: test-time training of the language model on the target sequence.
5. Move only methods that win on test into `backend/app/predictors/`, then rerun the search simulator.

## Limits

Retrospective replays of public data. Large assays are scored on a sample of at most 5000 variants. About a third of the test proteins are stability assays from one laboratory. The three zero-label priors are not yet compared against ProteinGym's published baselines.
