import { ScrollSteps } from '../../components/scroll-steps';

export const metadata = { title: 'How it works' };

const steps = [
  { title: 'Start with what is known', body: ['100 measured variants. Thousands more are untested.'] },
  { title: 'Guess', body: ['A model scores every untested variant and gives a range.'] },
  { title: 'Pick', body: ['A scoring rule ranks them. The top 10 are chosen.'] },
  { title: 'Test', body: ['The 10 real results are revealed from lab data.'] },
  {
    title: 'Check',
    body: [
      'Warnings: results outside their range, models disagreeing, unfamiliar picks, similar batches, a broken rule.',
    ],
  },
  {
    title: 'Fix, or keep going',
    body: ['Repair changes the scoring rule when the evidence says so. Up to 10 rounds.'],
  },
];

export default function HowItWorks() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>One search, step by step.</h1>
      </header>
      <ScrollSteps steps={steps} />
    </div>
  );
}
