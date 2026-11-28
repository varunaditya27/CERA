export default function Takeaway({ head, body }: { head: string; body: string }) {
  return (
    <section className="takeaway enter" aria-live="polite">
      <h2 className="display t-l">{head}</h2>
      <p className="lead">{body}</p>
    </section>
  );
}
