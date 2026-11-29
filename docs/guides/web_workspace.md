<div align="center">

# Web workspace

Projects, Pick, Watch and the explorer

</div>

The web app is a tool for choosing which protein variants to measure next. The landing page and the Evidence page are public pages; the working app is at `/app`.

## Proteins

The app calls a project a protein; routes and the API still say project. A protein entry is one starting sequence and a list of its variants. Create one at `/new` (the page is called Add protein) by pasting rows from a spreadsheet into the table or uploading a CSV with two columns, `mutations` and `score`. A change is written like `A12G` (letter, position counted from 1, new letter); several changes are joined with a colon, as in `A12G:L40V`. The starting protein itself can be a row with `WT` or an empty `mutations` cell. Leave `score` empty for variants you have not measured; at least 10 rows need a score, and at least one must be empty. Give the starting sequence in the form, or in the file as a first line `# sequence: ...`. Each change is checked against the starting sequence, and a bad one is reported with its row. Limits: 1,000 letters, 3,000 variants, 12 changes per variant.

The built-in examples (imine reductase, hydrophobic core P0A9X9, alpha amylase) are 400-variant samples of the benchmark datasets. Their file can be downloaded from the Add protein page; it has 40 scores filled in, so uploading it gives a normal protein. Opening an example from the projects list instead hides 360 of the scores and lets the app reveal them on request, which simulates a lab. A file where every row has a score can be turned into the same kind of simulated project with the "Simulate a lab" option. The new-project form keeps an unfinished draft (name, file under 1.5 MB, sequence, goal text) on this computer until the project is created.

Projects are saved under `output/projects/` (ignored by git). The app is single-user and has no login: keep both servers on the loopback address.

## Protein views

A project has four views, addressable by URL (`?view=overview|rounds|diagnostics|explorer`).

- **Overview**: the next action, measured count, best score, a chart of the best score by round (with a note when there has been no new best for two or more rounds), and provenance: data source, language model, predictor, scoring in use and the Watch rules.
- **Rounds**: the current round's ten picks with guess, exact range bounds and a short reason, sortable by variant, guess or range width, with CSV export of the picks. Before results arrive it shows the standard and conservative batches side by side. Results can be entered in several steps; entered values are kept on this computer per round (in the browser's local storage) until saved, including across scoring switches and reloads. Earlier rounds are listed below on the same scale.
- **Diagnostics**: what Watch sees. Coverage gauge, metrics by round (results, inside range, bias, rank correlation, verdict), guess against measured, the distribution of errors, and coverage over time against the cut-offs.
- **Explorer**: a 2D plane (the default) and a 3D landscape of every variant, with search, selection stored in the URL, zoom, fullscreen and per-kind toggles. Position is the first two principal components of each variant's language-model embedding, scaled to between -1 and 1; the axes have no units. The 3D view does not rotate by itself, and heights of measured and unmeasured variants are different quantities.

## Search, ask and delete

Ctrl+K opens a search for pages, saved proteins and the views of the open protein. The Ask button on a protein page answers questions about a variant, the verdict, the best score or the next picks from the protein's recorded numbers. It is a fixed set of rules, not a language model, and sends nothing off the computer. Every variant name in an answer opens that variant. The Add protein table checks each row against the starting sequence as you type. Deleting a protein needs a press held for about a second.

## Pick

Pick fits a Gaussian process on language-model features to the measured variants and proposes ten of the unmeasured ones. Standard scoring ranks by the model's guess plus its doubt, so it also tests variants the model knows little about. Each pick shows the guess, a likely range (the guess plus or minus 1.645 standard deviations, including measurement noise) and a short reason.

Conservative scoring is the older fixed rule from `backend/app/rewards/`: it ranks by the guess minus doubt and distance from measured variants, adds a bonus for variety and skips variants with more than four changes. It is not a measure of biological safety. In the benchmark studies this kind of change rarely beat the plain approach, so it is an option and not the default. The comparison shows which picks differ and the median range width of each batch.

Reading new sequences uses the ESM-2 650M model and needs a CUDA GPU. Without one, project creation fails with a message and does not fall back to the CPU. On the RTX 5050 used for development, 500 variants of a 425-letter protein took about 29 seconds including the model load and 1,500 took about 63 seconds. The 400-variant examples were ready in roughly 15 to 20 seconds. The preparing screen shows the real stage (reading sequences, fitting the model, choosing the first ten) and no invented percentage. A project interrupted by a restart is shown as failed and can be deleted.

## Watch

After results are entered for a round, Watch compares them with the ranges the model gave before the results were known. It describes what was observed; it does not validate the model.

| Label | Rule |
| --- | --- |
| Too few results | Fewer than 5 results in the round |
| Holding up | 75% or more inside the range and rank correlation of 0.2 or more |
| Drifting | 50% or more inside the range (or 75% with a rank correlation below 0.2) |
| Not holding up | Less than 50% inside the range |

These cut-offs are choices made for the app. They have not been validated against real laboratory work, and a verdict from ten results is a small sample. Diagnostics adds hints about what to look at when a round does not hold up; they are generic and rule-based.

## Goal (optional)

When Gemini is configured (`GEMINI_API_KEY` and `GEMINI_MODEL` in the environment or `backend/.env`), the Add protein form offers a goal box. The text is sent to Google, may be billed, and is turned into bounded weights that you review before use. They only change conservative scoring. Changing the goal text invalidates the review, and the project cannot be created until the goal is reviewed again or cleared.

## Not built

Manual selection and exclusion of picks, a configurable batch size (it is ten), correcting a saved result, and cancelling a project that is being prepared need new backend support and are not in the app.

## Older endpoints

The earlier experiment, prediction and goal endpoints (`/api/experiments`, `/api/predict/...`, `/api/goals`) are still served for scripts and records, but the web app no longer has pages for them. The review and decision-check material in [local decision audit](../workspace/local_decision_audit.md) describes those older runs.
