export const glossary = {
  variant: ['protein variant', 'A protein with a few of its letters changed. Each letter is an amino acid.'],
  aminoacid: ['amino acid', 'One building block of a protein. Proteins are long chains of them, written as letters.'],
  fitness: ['fitness', 'How well a protein does its job, measured in the lab. Higher is better.'],
  model: ['model', 'A program that learned from past lab results and guesses the result for proteins it has never seen.'],
  reward: ['reward', 'The score a search uses to rank which variants to test next. It is built from the model’s guesses.'],
  range: ['range', 'The span of results the model expects. If the model is right, the real result lands inside it.'],
  counterexample: ['counterexample', 'A real result that lands far outside the model’s guessed range.'],
  repair: ['fix', 'A small change to how picks are scored, tried after a warning. It is only kept if it passes four checks.'],
  fixed: ['fixed reward', 'The scoring rule never changes during the search.'],
  repaired: ['repaired reward', 'The scoring rule is checked every round and may be adjusted.'],
  test: ['lab test', 'One measurement of one variant in the lab. A search can only afford a limited number.'],
  start: ['start', 'A number that picks which variants the search begins with. The same number always gives the same beginning.'],
  ridge: ['ridge model', 'A simple, fast statistical model.'],
  language: ['language model', 'An AI trained on millions of protein sequences. Here it describes each variant to the simpler model.'],
  mixed: ['mixed model', 'The ridge model combined with a small neural network.'],
  held: ['guesses that held', 'The share of real results that landed inside the model’s guessed range. Higher means more trustworthy.'],
  audit: ['re-check', 'Rebuilds every decision from the saved record and confirms nothing was changed.'],
  warning: ['warning', 'A sign that the model’s guesses are going wrong, such as real results missing the range.'],
} as const;

export type TermKey = keyof typeof glossary;
