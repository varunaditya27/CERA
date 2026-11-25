<div align="center">

# Gaussian process predictor and mean-plus-spread picking

Exploratory development study, November 2026

</div>

**Status: exploratory development results on public benchmark data. Not a test on new laboratory measurements and not a final result.** Everything replays measurements other scientists already made. The design was chosen after seeing results on these same proteins, so the numbers are development results, not a test on held-out proteins.

## The question

The [earlier predictor](augmented_predictor.md) ranked variants far better than the first one, but when asked to find the single best variant in 100 measurements it did not clearly beat simple practitioners' baselines. The plain language-model zero-shot score found a better best variant on average (scaled regret 0.144 against 0.179), and a random forest on language-model embeddings, the recipe of [EVOLVEpro](https://www.science.org/doi/10.1126/science.adr6006), was close behind. This study asks what a protein-engineering machine-learning system needs to beat all of them.

## What was tried

| Idea | Source | Result |
| --- | --- | --- |
| Pairwise ranking loss, small networks on frozen language-model features, started from the zero-shot score | [FolDE](https://pmc.ncbi.nlm.nih.gov/articles/PMC12636759/) | No better than the earlier predictor at 96 labels (rank correlation 0.58 on amylase, 0.55 on GFP and 0.26 on IRED, against 0.63, 0.59 and 0.31). Not adopted. `scripts/ml_upgrade/finetune/frozen_ranking.py` |
| Fine-tune the top layers of ESM-2 with a ranking loss on the zero-shot marginal | [Hawkins-Hooker et al.](https://www.biorxiv.org/content/10.1101/2024.05.28.596156v4.full) | On amylase 0.53 to 0.57 across the settings tried, against 0.565 for the zero-shot score alone, at 24 and 96 labels. Not adopted. `scripts/ml_upgrade/finetune/` |
| Biochemistry features (hydropathy, size, charge, BLOSUM62, special residues, each also weighted by how conserved the position is) | Protein-engineering practice | On its own about as good as the earlier predictor on GFP and IRED and worse on the Hydro proteins. Useful as one input. |
| Gaussian process with the zero-shot score as the mean and five kernels | [Rasmussen and Williams](https://gaussianprocess.org/gpml/); [Kermut](https://arxiv.org/abs/2407.00002) uses a Gaussian process with a zero-shot mean for protein variants | Same rank accuracy as the earlier predictor, but an honest uncertainty. **Adopted.** |
| Mean-plus-spread picking on that uncertainty | [ALDE](https://www.nature.com/articles/s41467-025-55987-8) runs batch protein engineering with uncertainty-aware picking | **Adopted.** Best arm in every comparison. |

The pattern: on these datasets 24 to 200 labels cap rank accuracy at roughly 0.6 whatever the model, so the gain had to come from how the search uses uncertainty.

## The predictor

`backend/app/predictors/gp_group.py`. The guess for a candidate starts from a straight line in its zero-shot score. A Gaussian process then adds a correction learned from measured variants, using five kernels (rules for how alike two variants are): linear and Gaussian on the changed-position embedding, Gaussian on the whole-sequence embedding, linear on which residues changed, and linear on the [biochemistry features](../../glossary.md#prediction). The kernel weights and the noise level are chosen by maximising the marginal likelihood of the measured scores, so no tuning data is held back. The code uses the posterior mean as the prediction and the posterior standard deviation as the spread. The five "members" the rest of the pipeline expects are the mean shifted by fixed multiples of that standard deviation, so the group mean and spread equal the Gaussian process's.

Rank accuracy (Spearman, average over six proteins and six random label samples; `scripts/ml_upgrade/eval_predictors.py`):

| Labels | Mean-embedding ridge | Earlier predictor | Biochemistry ridge | Gaussian process | Zero-shot alone |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 24 | 0.38 | 0.47 | 0.42 | 0.47 | 0.39 |
| 96 | 0.49 | 0.56 | 0.50 | 0.56 | 0.39 |
| 192 | 0.53 | 0.60 | 0.52 | 0.60 | 0.39 |

The Gaussian process ranks the same as the earlier predictor on average. Per protein it is a little better on GFP and IRED at 24 labels and a little worse on Hydro P0A9X9 at 24 labels (0.46 against 0.55); the full table is in `output/ml_upgrade_logs/final_eval_predictors.txt`.

## Fast simulator: 20 random starts per protein

Six proteins (the five web proteins plus GFP), 20 labelled variants to start, 10 batches of 10, 120 paired runs (`scripts/ml_upgrade/search_sim/`). Regret is scaled: (best available - best found) / (best available - median score), so 0 is perfect. Recall is the share of the best 1% of variants measured. The simulator uses every measured variant of a protein as the pool.

| Strategy | Mean regret | Top-1% recall |
| --- | ---: | ---: |
| Random picking | 0.300 | 0.02 |
| One-hot ridge, greedy (traditional) | 0.240 | 0.18 |
| Language-model random forest, greedy (EVOLVEpro style) | 0.210 | 0.23 |
| Zero-shot score alone | 0.144 | 0.14 |
| Earlier predictor, mean plus spread | 0.179 | 0.26 |
| Gaussian process, greedy | 0.145 | 0.28 |
| Gaussian process, expected improvement | 0.123 | 0.25 |
| **Gaussian process, mean plus spread** | **0.115** | **0.29** |

Gaussian process with mean-plus-spread picking against each other strategy, paired over the 120 runs (gain in regret, 95% bootstrap interval; `output/ml_upgrade_logs/final_random_start_paired.txt`):

| Against | Regret gain | Top-1% recall gain | Better / tied / worse (regret) |
| --- | --- | --- | --- |
| Earlier predictor | +0.064 (+0.034 to +0.096) | +0.034 | 47 / 50 / 23 |
| Zero-shot alone | +0.029 (+0.008 to +0.049) | +0.144 | 52 / 54 / 14 |
| Language-model random forest | +0.095 (+0.059 to +0.134) | +0.061 | 58 / 38 / 24 |
| One-hot ridge | +0.125 (+0.089 to +0.162) | +0.111 | 64 / 39 / 17 |
| Random | +0.185 (+0.147 to +0.224) | +0.271 | 102 / 2 / 16 |

Zero-shot alone is excellent on amylase and the Hydro proteins and worse than random on IRED and GFP, where variants carry many changes. The Gaussian process learns from the measurements how far to trust it and so does well on both. The 120 runs are not independent (six proteins, one pool each), so the intervals are narrower than a test on new proteins would justify.

**A first batch chosen without labels.** FolDE found the first batch matters most. Replacing the 20 random starting variants with variants chosen by zero-shot score, kept apart from each other, lowered regret for most strategies: earlier predictor 0.179 to 0.120, Gaussian process greedy 0.145 to 0.086, Gaussian process mean-plus-spread 0.115 to 0.109, zero-shot alone unchanged. It helped IRED less. The search loop starts from each dataset's own starting split, so this is not used in the pipeline; it is a result for new projects, where nothing is measured yet. (`output/ml_upgrade_logs/final_zs_start_sim.txt`)

## Real search loop: 50 matched searches

The same starts and the same 100-measurement budget through the repository's own search loop (`scripts/ml_upgrade/compare_pipeline.py`), five web proteins, ten starts each. Mean best score found (higher is better), and in brackets the scaled regret:

| Protein | Ridge, greedy (traditional) | Earlier predictor, fixed reward (previous default) | Gaussian process, fixed reward | Gaussian process, mean plus spread |
| --- | ---: | ---: | ---: | ---: |
| Alpha amylase | 0.183 (0.149) | 0.201 (0.055) | **0.206 (0.027)** | 0.192 (0.104) |
| IRED | 1.762 (0.513) | 2.228 (0.433) | 2.322 (0.417) | **2.892 (0.320)** |
| Hydro P06241 | -0.256 (0.117) | -0.013 (0.010) | 0.010 (0.000) | 0.010 (0.000) |
| Hydro P01053 | 0.038 (0.000) | 0.038 (0.000) | 0.038 (0.000) | 0.038 (0.000) |
| Hydro P0A9X9 | -1.637 (0.482) | -1.573 (0.456) | -1.234 (0.320) | **-0.565 (0.050)** |

Paired, over the 50 searches (`output/ml_upgrade_logs/pipeline_compare_summary.txt`):

| Gaussian process with mean plus spread against | Higher best | Equal | Lower | Regret change (95% interval) |
| --- | ---: | ---: | ---: | --- |
| Ridge, greedy (traditional) | 32 | 16 | 2 | -0.157 (-0.213 to -0.107) |
| Earlier predictor, fixed reward (previous default) | 19 | 23 | 8 | -0.096 (-0.161 to -0.039) |

Gaussian process with the fixed reward against the previous default: 16 higher, 29 equal, 5 lower; regret change -0.038 (-0.077 to -0.005).

The gain is concentrated on IRED and on Hydro P0A9X9. On amylase the fixed reward with the Gaussian process is better than mean-plus-spread picking. Every method reached the pool's best on Hydro P01053, so that protein cannot separate methods.

## What changed in the application

- New: `backend/app/predictors/gp_group.py`, `backend/app/features/biochemistry.py`, `backend/app/features/gp_vectors.py`, `scripts/ml_upgrade/wt_profiles.py` (the per-position profile file the biochemistry features read), 7 new unit tests (5 for the predictor and features, 2 for dataset download).
- `run_pilot(augmented=True, gp=True)` uses the Gaussian process; with `acquisition='ucb'` it is the mean-plus-spread arm above. Earlier arms are unchanged.
- The web form lists "Language model with honest uncertainty" as the default predictor. It runs the fixed, repair and never-stopping searches on the fixed reward rule, which the table above shows is a modest gain over the earlier predictor. The mean-plus-spread arm, the strongest, is not yet an option in the web form because the form's three strategies are built on the reward rule, which cannot be combined with an acquisition rule.
- Runs record `gp: true` and a fingerprint of the feature and profile files. The decision audit replays Gaussian process runs.
- The new source files are part of the fingerprinted source list, so audits of records written before this change re-run themselves from the commit those records were frozen at (`scripts/reporting/legacy_audit.py`).

## Limits

- Retrospective replays of benchmark data on proteins the design was developed on. The choice of mean-plus-spread picking and its weight of 1 were not tuned on separate proteins.
- Regret and recall are defined from the pool of measured variants, which a real campaign does not know.
- Rank accuracy did not improve; the gain is in how uncertainty is used. A larger language model (3 billion parameters) and averaging model sizes did not help in the [earlier study](augmented_predictor.md#what-did-not-help), and fine-tuning and ranking-loss networks did not help here.
- The Gaussian process fits in under a second at 100 labels, but cost grows with the cube of the number of labelled variants. Fine for the budgets here, not for thousands of labels.
- The zero-shot first batch result is simulated only and comes from a different protocol (labelled variants chosen by the method) than the search loop.
- 4 of 18 live Gemini requests failed in a [separate check](../../workspace/gemini_validation.md); none of the results above use Gemini.

## Reproduce

See [scripts/ml_upgrade/README.md](../../../scripts/ml_upgrade/README.md).
