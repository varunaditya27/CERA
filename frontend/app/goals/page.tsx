import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getGoals } from '../../lib/goals';
import { GoalForm } from './goal-form';

export const metadata = { title: 'Describe a goal' };
export const dynamic = 'force-dynamic';

export default async function Goals() {
  const goals = await getGoals();
  return (
    <div className="page narrow">
      <header className="page-head">
        <p className="eyebrow">Tool, uses Gemini</p>
        <h1>Describe what you want in plain words.</h1>
        <p className="lead">
          Gemini turns your sentence into the three settings of the scoring rule: caution about uncertain
          guesses, caution about unfamiliar variants, and reward for variety. Your text is sent to Google and
          may cost money.
        </p>
      </header>
      <GoalForm />
      <section className="recent" aria-labelledby="saved-heading">
        <h2 id="saved-heading">Saved goals</h2>
        {goals === null ? (
          <p>The research server is not answering, so saved goals cannot be shown.</p>
        ) : goals.length === 0 ? (
          <p>No saved goals yet.</p>
        ) : (
          <ul>
            {goals.map((goal) => (
              <li key={goal.id}>
                <span>
                  <strong>“{goal.input_goal}”</strong>
                  <span>
                    Caution about uncertainty {goal.specification.terms.uncertainty_penalty.weight}, caution
                    about unfamiliar variants {goal.specification.terms.distance_penalty.weight}, reward for
                    variety {goal.specification.terms.diversity_bonus.weight}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="small">
          Gemini can misread a goal. The app only checks that the settings stay within allowed limits, so read
          them before use.
        </p>
        <Link className="text-link" href="/experiments">
          Use a saved goal in Try it (under More options) <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
