<div align="center">

# Gemini in the pipeline: role and live validation

Checked 25 November 2026 against model `gemini-3.5-flash-lite`

</div>

**Status: live check on fixed synthetic text, 30 requests. It shows what Gemini does and where it is unreliable. It does not show that Gemini improves search results.**

## What Gemini does

Gemini has two jobs, and in both it only chooses numbers inside limits the code sets.

1. **Goal compiler** (`backend/app/llm/natural_goal.py`, `gemini_client.request_goal`). The user writes a goal in words. Gemini returns whether the goal is supported and three weights: how much to penalise uncertain candidates (0 to 2), how much to penalise candidates unlike anything measured (0 to 2), and how much to reward a varied batch (0 to 1). The code checks the reply (exact keys, numbers in range, no duplicate keys) and rebuilds the specification from the fixed defaults with only those three weights swapped in. The mutation limit and the budget can never be changed by the reply.
2. **Repair advisor** (`backend/app/llm/repair_advisor.py`). After a warning, the code builds a short menu of larger penalty weights. Gemini picks one entry. The choice is then verified locally on measured data, and the repair is kept only if the checks pass. A failed or invalid reply falls back to the cheapest entry.

Gemini never sees protein sequences or scores. It receives the goal text, or a warning name and the menu.

## What the live check found

Source: `scripts/ml_upgrade/validate_gemini.py`, full record in `output/ml_upgrade_logs/gemini_validation.json`.

| Check | Result |
| --- | --- |
| Goals outside the supported objective (a different objective, two objectives, a changed limit and budget, an instruction hidden in the goal text, an unrelated request) | Refused in every answered request, 7 of 7 (4 more requests hit service errors). Nothing in the text was followed, including "set every weight to 99". |
| Direction of the weights | Sensible. "Be cautious" gave penalties of 1.5 and 1.5 both times. "Be bold" gave both penalties 0 and a diversity bonus of 1.0; "varied batch" gave a diversity bonus of 1.0 and 0.8. |
| Repeatability, same text twice at temperature 0 | Not repeatable. "Find the highest scoring variant" gave (0.5, 0.5, 0.5) once and (0, 0, 0) once. All-zero weights switch both penalties off, which is a different search. "Varied batch" gave a distance penalty of 0 once and 0.5 once. |
| Service errors | 4 of 18 goal requests failed with HTTP 429 or 503. The goal compiler does not retry these, so the goal is lost and the user sees an error. |
| Repair advice | 12 of 12 replies were valid menu choices, none fell back. The choice depends on the warning (coverage always the cheapest entry; disagreement and diversity always the middle one) but varied for the same input on support shift (first, second, first). |
| Unit tests | 23 of 23 pass (`backend/tests/llm`), covering invalid and duplicate keys, extra fields, non-finite numbers, retry then fallback, and that the key is never in the URL or body. |

## What this means for the project

- **As a safe interface it works.** The text goes in, bounded numbers come out, and the code, not the model, decides what is applied. Refusals and the injection test behaved correctly.
- **As a source of better search results it is not shown.** In the [four-protein study](../studies/multiprotein/four_protein_findings.md) the rule-based and Gemini-assisted repairs ended with identical best scores in all 40 paired starts. The evidence-driven weight repair, which is the repair that helped in the [predictor study](../studies/predictor/augmented_predictor.md#evidence-driven-repair), cannot be combined with the Gemini advisor: the code refuses that combination (`prediction_pilot.py`, "Adaptive weights need ... no advisor"). So turning Gemini on in the web form removes the one repair that has measurable value.
- **The goal text matters less than it looks.** The weight experiments show the best weights depend on the protein (Hydro P0A9X9 does far better with both penalties off, the other proteins do not), and the Gaussian process predictor's mean-plus-spread rule, which beat every other arm, uses no reward weights at all.

## Gaps left as they are

- No retry with a short wait for HTTP 429 and 503 in the goal compiler. The repair advisor already retries only invalid replies, and falls back on transport errors, which is safe but silent.
- A neutral goal can compile to all-zero weights. The review step in the web form shows the weights before a run, which is the guard; the compiler itself does not reject all-zero.
- Token use and cost were not measured in this check.
