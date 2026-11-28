export default function Guide({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="guide" aria-label="How to use this page">
      {steps.map(([verb, text]) => (
        <li key={verb}><b>{verb}</b><span>{text}</span></li>
      ))}
    </ol>
  );
}
