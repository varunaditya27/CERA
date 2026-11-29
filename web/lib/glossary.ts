export const glossary = {
  variant: ['variant', 'A protein with a few of its letters changed. Each letter is one amino acid, a building block of the protein.'],
  score: ['score', 'The measured result for one variant in the lab, such as how active an enzyme is. Higher is better.'],
  model: ['model', 'A program that learned from past results and guesses the score of variants nobody has measured.'],
  gp: ['Gaussian process', 'The kind of model Pick uses. Each guess comes with an honest margin of doubt.'],
  language: ['language model', 'An AI trained on millions of protein sequences. Here it describes each variant to the model above.'],
  ridge: ['ridge model', 'A simple, fast statistical model. The older approach that Pick is compared with.'],
  range: ['likely range', 'The span of scores the model expects for a variant. If the model is trustworthy, results land inside it about nine times in ten.'],
  held: ['guesses that held', 'The share of measured results that landed inside the likely range. Higher means more trustworthy.'],
  safer: ['conservative scoring', 'An alternative ranking that downweights doubtful guesses and variants far from the ones you measured. It is not a measure of biological safety.'],
  rank: ['rank correlation', 'How well the order of the guesses matches the order of the results. 1 is a perfect match, 0 is no match.'],
  benchmark: ['benchmark data', 'Public lab measurements that researchers use to compare methods. Searches here replay them, so no new lab work is involved.'],
} as const;

export type TermKey = keyof typeof glossary;
