export const experimentDatasets = {
  amylase: 'Alpha amylase',
  ired: 'Imine reductase (IRED)',
  'hydro-P06241': 'Core protein P06241',
  'hydro-P01053': 'Core protein P01053',
  'hydro-P0A9X9': 'Core protein P0A9X9',
} as const;

export type ProteinId = keyof typeof experimentDatasets;

export function datasetName(id: string | undefined): string {
  return experimentDatasets[id as ProteinId] ?? (id || 'Alpha amylase');
}

export type Strategy = 'fixed' | 'repair' | 'keep';

export const strategies: Record<Strategy, { name: string; short: string }> = {
  fixed: {
    name: 'Fixed rule',
    short: 'Fixed',
  },
  repair: {
    name: 'Repair',
    short: 'Repair',
  },
  keep: {
    name: 'Repair, never stops',
    short: 'Never stops',
  },
};

export function strategyOf(run: { repair: boolean; stop_early?: boolean }): Strategy {
  return !run.repair ? 'fixed' : run.stop_early === false ? 'keep' : 'repair';
}

export const stopWords: Record<string, string> = {
  budget_exhausted: 'used all 100 tests',
  failed_repairs: 'gave up after two failed fixes',
  no_candidates: 'ran out of variants to test',
  no_neighbors: 'found no nearby variants',
};

export const warningWords: Record<string, string> = {
  coverage: 'Results fell outside predicted ranges',
  disagreement: 'The models disagreed',
  support_shift: 'Picked variants unlike anything known',
  diversity: 'The batch was too similar',
  constraint: 'A rule was broken',
  evidence: 'Evidence favoured the other weights',
};
