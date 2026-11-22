import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ScrollSteps } from '../../components/scroll-steps';

export const metadata = { title: 'How it works' };

const steps = [
  {
    title: 'Start with what is known',
    body: [
      'A protein is a chain of building blocks. A variant is the same chain with a few blocks swapped. Changing blocks can make an enzyme work better or worse.',
      'The search starts with 100 variants whose activity is already known. Thousands more are waiting, untested.',
    ],
  },
  {
    title: 'Guess',
    body: [
      'Five models learn from the known variants and guess a score for every untested one. Each guess comes with a range the real result should fall in.',
      'When the five models disagree, the guess is uncertain.',
    ],
  },
  {
    title: 'Pick',
    body: [
      'A scoring rule ranks the untested variants: high guessed score is good; uncertain guesses and variants unlike anything known lose points; a batch with variety gains points.',
      'The top 10 are chosen.',
    ],
  },
  {
    title: 'Test',
    body: [
      'The 10 real results are revealed. In a lab this would be an experiment. Here the results come from a dataset a lab already measured, and they stay hidden until chosen.',
    ],
  },
  {
    title: 'Check',
    body: [
      'Five warning signs are checked: results falling outside their predicted ranges, models disagreeing, picks unlike anything known, a batch that is too similar, and a broken rule.',
    ],
  },
  {
    title: 'Fix, or keep going',
    body: [
      'After a warning, repair tries small changes to the scoring rule. A change is kept only if it passes safety checks on the evidence so far.',
      'If two fixes in a row fail, normal repair stops searching. That is the early stop behind our main finding. Then the loop repeats, up to 10 rounds of 10 tests.',
    ],
  },
];

export default function HowItWorks() {
  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">How it works</p>
        <h1>One search, step by step.</h1>
        <p className="lead">
          The computer plays scientist: guess, test, check, and fix its own scoring rule when the guesses look
          unreliable.
        </p>
      </header>
      <ScrollSteps steps={steps} />
      <section className="note" aria-labelledby="three-heading">
        <h2 id="three-heading">Three strategies we compare</h2>
        <ul>
          <li>
            <strong>Fixed rule:</strong> never changes the scoring rule. This is the standard approach.
          </li>
          <li>
            <strong>Repair:</strong> fixes the rule after warnings, and stops after two failed fixes.
          </li>
          <li>
            <strong>Repair, never gives up:</strong> fixes the same way, but keeps searching when fixes fail.
          </li>
        </ul>
        <Link className="text-link" href="/experiments">
          Watch all three run <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
