import { PredictionForm } from './prediction-form';

export const metadata = { title: 'Predict a score' };
export const dynamic = 'force-dynamic';

async function getReference(): Promise<string | null> {
  try {
    const response = await fetch(
      `${process.env.CERA_API_URL || 'http://127.0.0.1:8000'}/api/predictions/amylase/reference`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      },
    );
    return response.ok ? ((await response.json()) as { sequence: string }).sequence : null;
  } catch {
    return null;
  }
}

export default async function Predict() {
  const reference = await getReference();
  return (
    <div className="page narrow">
      <header className="page-head">
        <p className="eyebrow">Tool</p>
        <h1>Predict a score for an alpha amylase variant.</h1>
        <p className="lead">
          A protein is written as a string of letters, one per building block. Change up to four letters and
          the model will guess how active the enzyme would be, with a range it expects the real result to fall
          in.
        </p>
      </header>
      {reference ? (
        <PredictionForm reference={reference} />
      ) : (
        <p className="error" role="alert">
          The research server is not answering. Start the backend on port 8000 and reload.
        </p>
      )}
    </div>
  );
}
