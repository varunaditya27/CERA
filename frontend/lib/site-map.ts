export type SiteLink = { href: string; label: string; note: string };
export type SiteGroup = { id: string; label: string; pitch: string; items: SiteLink[] };

// One place defines how the app is organised; the header menus and the footer both read it.
export const siteGroups: SiteGroup[] = [
  {
    id: 'lab',
    label: 'Lab',
    pitch: 'Run the search yourself, one protein at a time.',
    items: [
      { href: '/experiments', label: 'Run a search', note: 'Three strategies from the same start' },
      { href: '/predict', label: 'Predict a score', note: 'Score one sequence with the model' },
      { href: '/goals', label: 'Write a goal', note: 'Turn plain words into a scoring rule' },
    ],
  },
  {
    id: 'evidence',
    label: 'Evidence',
    pitch: 'What the searches showed, and how to check it.',
    items: [
      { href: '/results', label: 'Findings', note: 'What hundreds of simulated searches showed' },
      { href: '/workflow', label: 'How it works', note: 'One search round, step by step' },
      { href: '/datasets', label: 'Proteins', note: 'The measurements behind every result' },
    ],
  },
];
