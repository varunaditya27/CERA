// Every figure is copied from an audited findings document; `source` names it.

export const primary = {
  source: 'docs/studies/multiprotein/four_protein_findings.md',
  starts: 40,
  higher: 0,
  tied: 35,
  lower: 5,
  proteins: [
    { name: 'Imine reductase (IRED)', higher: 0, tied: 9, lower: 1, medianTests: 50 },
    { name: 'Core protein P06241', higher: 0, tied: 7, lower: 3, medianTests: 55 },
    { name: 'Core protein P01053', higher: 0, tied: 10, lower: 0, medianTests: 40 },
    { name: 'Core protein P0A9X9', higher: 0, tied: 9, lower: 1, medianTests: 45 },
  ],
};

export const neverGivesUp = {
  source: 'docs/studies/repair/repair_without_stopping.md',
  starts: 80,
  higher: 4,
  tied: 74,
  lower: 2,
  newStartsWhereRepairLost: 25,
  recoveredByNeverGivingUp: 23,
};

export const heldOut = {
  source: 'docs/studies/hybrid/heldout_shift_prediction.md',
  target: 90,
  rows: [
    { name: 'Imine reductase (IRED)', shift: 'variants with more changes', coverage: 90.0 },
    { name: 'Core protein P06241', shift: 'better-scoring variants', coverage: 0.0 },
    { name: 'Core protein P01053', shift: 'better-scoring variants', coverage: 11.7 },
    { name: 'Core protein P0A9X9', shift: 'better-scoring variants', coverage: 10.6 },
  ],
};

// Ranking: scripts/predictor/benchmark.py. Search: scripts/ml_upgrade/compare_pipeline.py (output/ml_upgrade_logs/pipeline_compare_summary.txt).
export const newPredictor = {
  source: 'output/variant_features/benchmark_final.json and docs/studies/predictor/gaussian_process.md',
  labels: 96,
  ranking: [
    { name: 'Alpha amylase', before: 0.14, after: 0.63 },
    { name: 'Core protein P06241', before: 0.57, after: 0.7 },
    { name: 'Green fluorescent protein', before: 0.4, after: 0.59 },
    { name: 'Imine reductase (IRED)', before: 0.17, after: 0.31 },
    { name: 'Core protein P01053', before: 0.45, after: 0.48 },
    { name: 'Core protein P0A9X9', before: 0.64, after: 0.65 },
  ],
  search: { starts: 50, higher: 32, tied: 16, lower: 2 },
  searchVsPrevious: { higher: 19, tied: 23, lower: 8 },
  repairNote:
    'Menu repair that never stops matched the fixed rule on every protein. Evidence-driven repair, which switches between reward settings by the lift their batches produce, found a higher best score in 17 of 40 searches, an equal one in 16 and a lower one in 7; the gain is concentrated on Hydro P0A9X9.',
  repair: { starts: 40, higher: 17, tied: 16, lower: 7 },
};
