'use client';
import { useActionState, useState } from 'react';
import { predict } from './actions';

const roleText = {
  fitting: 'The model learned from this exact variant.',
  range_setting: 'This variant was used to set the width of the range.',
  unobserved_in_episode: 'The model never saw this variant while learning.',
};

export function PredictionForm({ reference }: { reference: string }) {
  const [state, action, pending] = useActionState(predict, {});
  const [sequence, setSequence] = useState('');
  const [submitted, setSubmitted] = useState('');
  const showResult = !pending && sequence === submitted;
  const cleaned = sequence.trim().toUpperCase();
  const changes =
    cleaned.length === reference.length ? [...cleaned].filter((c, i) => c !== reference[i]).length : null;
  return (
    <>
      <form action={action} className="prediction-form" onSubmit={() => setSubmitted(sequence)}>
        <label htmlFor="sequence">Amino-acid sequence</label>
        <p id="sequence-help">
          Start from the natural enzyme, then change up to four letters. Allowed letters: A C D E F G H I K L
          M N P Q R S T V W Y.
        </p>
        <div className="actions">
          <button type="button" className="button-quiet" onClick={() => setSequence(reference)}>
            Start from the natural enzyme
          </button>
        </div>
        <textarea
          id="sequence"
          name="sequence"
          required
          maxLength={1000}
          rows={7}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
          aria-describedby="sequence-help sequence-count"
          value={sequence}
          onChange={(event) => setSequence(event.target.value)}
        />
        <p id="sequence-count" className={changes !== null && changes > 4 ? 'small is-warn' : 'small'}>
          {cleaned.length} of {reference.length} letters
          {changes !== null && `, ${changes} ${changes === 1 ? 'change' : 'changes'} from the natural enzyme`}
          {changes !== null && changes > 4 && ' (at most 4 allowed)'}
        </p>
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Predicting…' : 'Predict'}
        </button>
      </form>
      <div aria-live="polite" aria-atomic="true">
        {showResult && state.error && <p className="error">{state.error}</p>}
        {showResult && state.result && (
          <section className="note" aria-labelledby="prediction-heading">
            <h2 id="prediction-heading">Predicted activity: {state.result.mean.toFixed(3)}</h2>
            <p>
              The model expects the real result to fall between {state.result.lower.toFixed(3)} and{' '}
              {state.result.upper.toFixed(3)}. {roleText[state.result.observed_role]}
            </p>
            <p className="small">
              {state.result.representation_source === 'generated'
                ? 'This sequence was new, so its numerical description was computed just now.'
                : 'This sequence was already in the dataset, so its saved description was used.'}{' '}
              A guess, not a lab result.
            </p>
          </section>
        )}
      </div>
    </>
  );
}
