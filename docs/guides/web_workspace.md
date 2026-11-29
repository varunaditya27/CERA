<div align="center">

# Web workspace

Projects, Pick and Watch

</div>

The web app is a tool for choosing which protein variants to measure next. The landing page and the Evidence page are public pages; the working app is at `/app`.

## Projects

A project is one starting protein and a list of its variants. Create one at `/app/new` by uploading a CSV with two columns, `mutations` and `score`. A change is written like `A12G` (letter, position counted from 1, new letter); several changes are joined with a colon, as in `A12G:L40V`. The starting protein itself can be a row with `WT` or an empty `mutations` cell. Leave `score` empty for variants you have not measured; at least 10 rows need a score, and at least one must be empty. Give the starting sequence in the form, or in the file as a first line `# sequence: ...`. Each change is checked against the starting sequence, and a bad one is reported with its row. Limits: 1,000 letters, 3,000 variants, 12 changes per variant.

The built-in examples (imine reductase, hydrophobic core P0A9X9, alpha amylase) are 400-variant samples of the benchmark datasets. Their file can be downloaded from the new-project page; it has 40 scores filled in, so uploading it gives a normal project. Opening an example from the projects list instead hides 360 of the scores and lets the app reveal them on request, which simulates a lab. A file where every row has a score can be turned into the same kind of simulated project with the "Simulate a lab" option.

Projects are saved under `output/projects/` (ignored by git). The app is single-user and has no login: keep both servers on the loopback address.

## Pick

Pick fits a Gaussian process on language-model features to the measured variants and proposes ten of the unmeasured ones, ranked by the model's guess plus its doubt. Each pick shows the guess, a likely range (the guess plus or minus 1.645 standard deviations, including measurement noise) and a short reason. "Try safer scoring" swaps in the older fixed scoring rule from `backend/app/rewards/`, which also penalises doubt and distance from measured variants, rewards variety and skips variants with more than four changes. In the benchmark studies this kind of change rarely beat the plain approach, so it is an option and not the default.

Reading new sequences uses the ESM-2 650M model and needs a CUDA GPU. Without one, project creation fails with a message and does not fall back to the CPU. On the RTX 5050 used for development, 500 variants of a 425-letter protein took about 29 seconds including the model load and 1,500 took about 63 seconds. The 400-variant examples were ready in roughly 15 to 20 seconds.

## Watch

After results are entered for a round, Watch compares them with the ranges the model gave before the results were known. It needs at least 5 results. A round is Trusted when 75% or more of results fall inside the likely range and the order of the guesses roughly matches the order of the results (rank correlation at least 0.2), Drifting from 50%, and Don't rely on it below that. These cut-offs are choices made for the app. They have not been validated against real laboratory work, and the verdict is an estimate from a few results.

## Goal (optional)

When Gemini is configured (`GEMINI_API_KEY` and `GEMINI_MODEL` in the environment or `backend/.env`), the new-project form offers a goal box. The text is sent to Google, may be billed, and is turned into bounded weights that you review before use. They only change safer scoring.

## Older endpoints

The earlier experiment, prediction and goal endpoints (`/api/experiments`, `/api/predict/...`, `/api/goals`) are still served for scripts and records, but the web app no longer has pages for them. The review and decision-check material in [local decision audit](../workspace/local_decision_audit.md) describes those older runs.
