<div align="center">

# ML upgrade: scripts

Everything needed to reproduce the Gaussian process predictor study

</div>

These scripts produced the results in [docs/studies/predictor/gaussian_process.md](../../docs/studies/predictor/gaussian_process.md). They replay public benchmark measurements; nothing here is a laboratory experiment. Run every command from the repository root.

```sh
export PYTHONPATH=backend:. TORCH_DISABLE_NATIVE_JIT=1 OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2
```

Output files must not already exist. Logs of the reported runs are in `output/ml_upgrade_logs/`.

## Order of use

| Step | Command | What it does | Needs a GPU |
| --- | --- | --- | --- |
| 1 | `python3 -m scripts.predictor.extract_features facebook/esm2_t33_650M_UR50D` | Per-variant language-model features (existing script) | yes, about 15 min |
| 2 | `python3 -m scripts.ml_upgrade.wt_profiles` | Per-position language-model profile of each reference sequence; used for the biochemistry features | yes, under 1 min |
| 3 | `python3 -m scripts.ml_upgrade.eval_predictors` | Held-out rank correlation of every predictor at 24, 96 and 192 labels | uses it if present |
| 4 | `WORKERS=3 SAVE=<new .npz> REFERENCE=aug_ucb python3 -m scripts.ml_upgrade.search_sim.sim random,zeroshot,onehot,esm_rf,aug_ucb,gp_greedy,gp_ucb,gp_ei 20` | Fast search simulator, 20 random starts per protein | uses it if present |
| 5 | `START_MODE=zero_shot SAVE=<new .npz> python3 -m scripts.ml_upgrade.search_sim.sim zeroshot,aug_ucb,gp_greedy,gp_ucb,gp_ei 20` | Same, with a first batch chosen by zero-shot score | uses it if present |
| 6 | `python3 -m scripts.ml_upgrade.search_sim.summarize <npz> gp_ucb` | Paired comparison of one strategy against every other | no |
| 7 | `python3 -m scripts.ml_upgrade.compare_pipeline <new .jsonl> 10` | The same comparison in the real search loop (`prediction_pilot`) | uses it if present |
| 8 | `python3 scripts/ml_upgrade/summarize_pipeline.py <jsonl> augmented_reward` | Mean best score, regret and paired outcomes | no |
| 9 | `python3 -m scripts.ml_upgrade.validate_gemini <new .json>` | Live check of Gemini's role (sends fixed synthetic text to Google, may bill) | no |

Steps 4 to 7 take roughly 25 to 40 minutes each on an 8 GB laptop GPU and 16 CPU threads. Each simulator job uses about 2 GB of memory, so keep `WORKERS` at 3 or 4 on a 22 GB machine.

## Folder contents

| Path | Purpose |
| --- | --- |
| `wt_profiles.py` | Step 2 |
| `eval_predictors.py` | Step 3 |
| `compare_pipeline.py`, `summarize_pipeline.py` | Steps 7 and 8 |
| `validate_gemini.py` | Step 9 |
| `search_sim/` | Simulator (`sim.py`), strategies, paired summary |
| `finetune/` | Negative result: ranking fine-tuning of ESM-2 did not beat the zero-shot score on amylase, and a ranking-loss network on frozen features did not beat the earlier predictor. Kept so the result can be checked. |

The code that ships in the application is in `backend/app/predictors/gp_group.py`, `backend/app/features/biochemistry.py` and `backend/app/features/gp_vectors.py`; the simulator imports those, so there is one implementation.

## Limits

- Retrospective replays of benchmark data. The design (kernels, the choice of mean-plus-spread picking) was chosen after seeing results on these same proteins, so the numbers are development results, not a test on held-out proteins.
- The simulator starts from random labelled variants; the search loop starts from each dataset's own starting split.
- Seeds fix the random starts. GPU floating-point rounding can change a pick when two candidates score almost equally, so a rerun may differ slightly.
