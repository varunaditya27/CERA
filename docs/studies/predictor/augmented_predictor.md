<div align="center">

# Language-model predictor and adaptive prediction ranges

Exploratory development study, November 2026

</div>

**Status: exploratory development results on public benchmark data. Not a test on new laboratory measurements and not a final result.** Everything here replays measurements that other scientists already made.

## What changed and why

The earlier predictor turned each sequence into one 320-number average from the smallest ESM-2 model and fitted ridge regression (a straight-line model with small weights) to it. Averaging over every residue washes out a change at one or two positions, which is the only thing that differs between variants, so the model ranked variants poorly. The bootstrap spread of five near-identical ridge fits also carried little information about where the model was unsure.

The new predictor (`backend/app/predictors/augmented_group.py`, features in `backend/app/features/variant_features.py` and `variant_vectors.py`) follows the "augmented" idea of [Hsu et al. 2022](https://www.nature.com/articles/s41587-021-01146-5): add a score from a model trained on unlabelled sequences to a simple supervised model. Each variant is described by four things:

1. A **zero-shot score**: how much more or less likely ESM-2 (650 million parameters) finds the new residues than the original ones, computed with one forward pass over the reference sequence. It needs no labelled data.
2. The ESM-2 embedding averaged over the **changed positions only**.
3. The ESM-2 embedding averaged over the whole sequence.
4. **Indicators** for which residue sits at which position.

Three small models are fitted on the measured variants: ridge on the indicators plus the zero-shot score and changed-position embedding; ridge on the whole-sequence embedding; and a straight-line fit on the zero-shot score alone. Their blend weights are chosen from out-of-fold predictions, so the data decides how much to trust the prior. Five bootstrap resamples give the group of five members that the rest of the pipeline already expects.

## Prediction accuracy

Fit on a random sample of labelled variants, then score every other variant of the same protein. Spearman rank correlation, average of eight random samples (1.00 would be a perfect ranking). Source: `scripts/predictor/benchmark.py`, `output/variant_features/benchmark_final.json`.

| Protein | 24 labels: earlier | 24: new | 96: earlier | 96: new | 192: earlier | 192: new |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Alpha amylase | 0.05 | 0.59 | 0.14 | 0.63 | 0.19 | 0.66 |
| IRED | 0.15 | 0.21 | 0.17 | 0.31 | 0.17 | 0.34 |
| Hydro P06241 | 0.18 | 0.56 | 0.57 | 0.70 | 0.70 | 0.75 |
| Hydro P01053 | 0.33 | 0.39 | 0.45 | 0.48 | 0.50 | 0.52 |
| Hydro P0A9X9 | 0.52 | 0.51 | 0.64 | 0.65 | 0.68 | 0.68 |
| GFP (ProteinGym) | 0.25 | 0.51 | 0.40 | 0.59 | 0.45 | 0.64 |
| Average | 0.25 | 0.46 | 0.40 | 0.56 | 0.45 | 0.60 |

The new predictor is at least as good as the earlier one on every protein at 96 and 192 labels. The gain is largest where the earlier model failed (Alpha amylase 0.14 to 0.63 at 96 labels) and negligible on the two Hydro proteins where whole-sequence averages already worked. On IRED with only 24 labels it is below the zero-shot score alone (0.21 against 0.30); the blend catches up by 96 labels.

## Search results

Same starting variants, same fixed reward, 100 tests of ten per round, ten starts per protein. Only the predictor changed. Source: `scripts/predictor/compare_search.py`.

| Protein | Mean best score, earlier | Mean best score, new | New higher / tied / lower |
| --- | ---: | ---: | ---: |
| Alpha amylase | 0.180 | 0.201 | 10 / 0 / 0 |
| IRED | 1.722 | 2.228 | 6 / 3 / 1 |
| Hydro P06241 | -0.306 | -0.013 | 8 / 1 / 1 |
| Hydro P01053 | 0.038 | 0.038 | 0 / 10 / 0 |
| Hydro P0A9X9 | -1.699 | -1.573 | 3 / 6 / 1 |
| All five | | | 27 / 20 / 3 |

Hydro P01053 ties because both predictors reach the best variant in the pool. The Hydro starting groups use measured fitness, so those starts are not blind. Menu repair that never stops, run on the same starts, gave the same average best score as the fixed rule on all five proteins, so that gain comes from the predictor. The next section covers the repair change.

## Adaptive prediction ranges

A prediction range should contain the measured score 9 times out of 10. Ranges set from 20 early measurements fall short once the search moves into a region the starting data never covered. The new predictor adds the adaptive scheme of [Gibbs and Candes 2021](https://arxiv.org/abs/2106.00170): after each batch the range width is multiplied by `exp(rate x (miss share - 0.1))`, so it widens when too many results fall outside and narrows when too few do. It is used only with the new predictor, so earlier run records and audits are unchanged. Coverage of all revealed scores over three starts of 100 tests each:

| Protein | Earlier predictor | New predictor, fixed ranges | New predictor, adaptive ranges |
| --- | ---: | ---: | ---: |
| Alpha amylase | 85% | 87% | 88% |
| IRED | 93% | 97% | 94% |
| Hydro P06241 | 54% | 67% | 87% |
| Hydro P0A9X9 | 68% | 70% | 85% |

Three starts per protein is a small sample and the rate was not tuned on other data. Coverage is reported, not guaranteed: the search chooses its next variants from the model, which breaks the assumptions behind conformal guarantees.

## What did not help

- **Averaging zero-shot scores across model sizes.** Mean rank correlation over the six proteins was 0.30 (8M), 0.34 (150M) and 0.39 (650M); averaging 150M and 650M gave 0.37, below 650M alone.
- **A larger model.** The 3-billion-parameter model's zero-shot score averaged 0.385 against 0.388 for 650M, and 0.390 averaged together. It was not adopted.

## Evidence-driven repair

The menu repair (raise a penalty one step, check the change on revealed labels, keep or reject) was almost always rejected, and when it stopped early it lost. A reward-weight experiment showed why a fixed rule cannot be right everywhere: eight starts per protein, standard weights against dropping the uncertainty and distance penalties. Amylase and Hydro P06241 did best with the standard weights (0.198 and 0.010); Hydro P0A9X9 did far better without them (-0.727 against -1.545). Source: `scripts/predictor/compare_specs.py`.

The new repair (`backend/app/rewards/weight_arms.py`, used when the augmented predictor runs in repair mode) treats the two settings as options in a UCB1 bandit (upper confidence bound: take the option with the best average plus a bonus for being tried less). After each batch it records the lift, the mean measured score of the batch relative to the scores already known, divided by their spread. Each setting is tried once, then the one with the higher upper bound is used. Every choice and the weights used are written to the run record, and the decision audit replays them. It never stops early.

Ten starts per protein, 100 tests each, same starts for every arm. Source: `scripts/predictor/compare_repair.py`.

| Protein | Fixed rule | Evidence-driven repair | Higher / equal / lower |
| --- | ---: | ---: | ---: |
| Alpha amylase | 0.201 | 0.201 | 5 / 2 / 3 |
| IRED | 2.228 | 2.227 | 5 / 3 / 2 |
| Hydro P06241 | -0.013 | -0.061 | 0 / 9 / 1 |
| Hydro P0A9X9 | -1.573 | -1.171 | 7 / 2 / 1 |
| All four | | | 17 / 16 / 7 |

The benefit is real on one protein and absent elsewhere; the one loss on P06241 comes from spending a batch on the setting that turned out worse. Menu repair that never stops tied the fixed rule everywhere. The two settings were chosen from the weight experiment on the same proteins, so this is a development result, not a test on held-out proteins.

## Uncertainty-guided picking

With the new predictor, does picking by expected improvement (EI) or upper confidence bound (UCB: predicted score plus spread) beat picking the highest predicted score (greedy)? Eight starts per protein, no reward specification, 100 tests each. Source: `scripts/predictor/compare_acquisition.py`.

| Protein | Greedy | EI | UCB | EI at least greedy | UCB at least greedy |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpha amylase | 0.183 | 0.199 | 0.197 | 7 of 8 | 7 of 8 |
| IRED | 2.211 | 2.238 | 2.132 | 5 of 8 | 5 of 8 |
| Hydro P06241 | -0.091 | -0.078 | 0.010 | 6 of 8 | 8 of 8 |
| Hydro P0A9X9 | -0.727 | -0.616 | -0.724 | 7 of 8 | 7 of 8 |

Mean best score, with EI above greedy on all four proteins. The differences are small and the sample is eight starts, so this suggests rather than establishes a benefit; a [2025 benchmark](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11741572/) found that uncertainty-guided picking often does not beat greedy picking. The web workspace does not expose this rule yet: its strategies are built on the reward specification, which cannot be combined with an acquisition rule.

## Limits

- All results are retrospective, on benchmark data the model builder could inspect; the hyperparameters of the blend were chosen by cross-validation inside each training set but the design (which features) was chosen after seeing benchmark results.
- The zero-shot score sums per-position scores, so it treats changes at different positions as independent.
- The feature files in `output/variant_features/` are not pinned by fingerprint; each run records the fingerprint of the file it used.
- The web workspace uses this predictor by default; the earlier predictor and the mixed predictor remain selectable.

## Reproduce

```sh
PYTHONPATH=backend:. python3 -m scripts.predictor.extract_features facebook/esm2_t6_8M_UR50D
PYTHONPATH=backend:. python3 -m scripts.predictor.extract_features facebook/esm2_t33_650M_UR50D
PYTHONPATH=backend:. python3 -m scripts.predictor.benchmark
PYTHONPATH=backend:. python3 -m scripts.predictor.compare_search amylase 10
```

Feature extraction needs a GPU for the 650M model (about 15 minutes for all six proteins on an 8 GB card).
