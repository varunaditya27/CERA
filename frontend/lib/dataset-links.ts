export type DatasetLink = {
  id: string;
  name: string;
  what: string;
  license: string;
  original: string;
  originalLabel: string;
};

export const datasetLinks: DatasetLink[] = [
  {
    id: 'amylase',
    name: 'Alpha amylase',
    what: 'Starch-stain removal of enzyme variants',
    license: 'MIT',
    original: 'https://github.com/florisvdf/mutation-predictability/tree/main/data/AMY_BACSU',
    originalLabel: 'Van der Flier et al. 2024',
  },
  {
    id: 'ired',
    name: 'Imine reductase',
    what: 'Enrichment of enzyme variants in a screening test',
    license: 'CC BY 4.0',
    original: 'https://zenodo.org/records/11357236',
    originalLabel: 'Gantz et al. 2024',
  },
  {
    id: 'hydro',
    name: 'Hydrophobic core',
    what: 'Stability of three small proteins with varied cores',
    license: 'CC BY 4.0',
    original: 'https://doi.org/10.5281/zenodo.11175470',
    originalLabel: 'Escobedo et al. 2024',
  },
  {
    id: 'gb1',
    name: 'GB1',
    what: 'Binding of a protein with four varied sites',
    license: 'CC BY 4.0',
    original: 'https://doi.org/10.7554/eLife.16965.024',
    originalLabel: 'Wu et al. 2016',
  },
  {
    id: 'gfp',
    name: 'Green fluorescent protein',
    what: 'Brightness of variants with many changes',
    license: 'Check the original terms',
    original: 'https://doi.org/10.1038/nature17995',
    originalLabel: 'Sarkisyan et al. 2016',
  },
];
