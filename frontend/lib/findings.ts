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
