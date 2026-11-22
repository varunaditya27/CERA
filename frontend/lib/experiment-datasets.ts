export const experimentDatasets = {
  amylase: 'Alpha amylase',
  ired: 'Imine reductase (IRED)',
  'hydro-P06241': 'Core protein P06241',
  'hydro-P01053': 'Core protein P01053',
  'hydro-P0A9X9': 'Core protein P0A9X9',
} as const;

export type ProteinId = keyof typeof experimentDatasets;

export const proteinNotes: Record<ProteinId, { role: string; about: string }> = {
  amylase: {
    role: 'Practice protein',
    about: 'An enzyme that breaks down starch. We used it to build and tune the method.',
  },
  ired: {
    role: 'Test protein',
    about: 'An enzyme used to make medicines. Hard because good variants often need several changes.',
  },
  'hydro-P06241': {
    role: 'Test protein',
    about: 'A small protein whose stability depends on its tightly packed core.',
  },
  'hydro-P01053': {
    role: 'Test protein',
    about: 'A second core-packing protein with a different shape.',
  },
  'hydro-P0A9X9': {
    role: 'Test protein',
    about: 'A third core-packing protein, from bacteria.',
  },
};

export function datasetName(id: string | undefined): string {
  return experimentDatasets[id as ProteinId] ?? (id || 'Alpha amylase');
}

export type Strategy = 'fixed' | 'repair' | 'keep';

export const strategies: Record<Strategy, { name: string; short: string; about: string }> = {
  fixed: {
    name: 'Fixed rule',
    short: 'Fixed',
    about: 'Keeps the same scoring rule for the whole search. This is the standard approach.',
  },
  repair: {
    name: 'Repair',
    short: 'Repair',
    about: 'Changes the scoring rule when a warning fires, and gives up after two failed fixes in a row.',
  },
  keep: {
    name: 'Repair, never gives up',
    short: 'Never gives up',
    about: 'Repairs the same way, but keeps searching with the current rule when fixes fail.',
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
};
