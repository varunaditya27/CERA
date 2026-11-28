import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="foot" data-tone="dark">
      <div className="foot-row">
        <Link href="/" className="wordmark">C.E.R.A.</Link>
        <nav className="foot-links" aria-label="Footer">
          <Link href="/predict">Predict</Link>
          <Link href="/search">Search</Link>
          <Link href="/goal">Goal</Link>
          <Link href="/evidence">Evidence</Link>
          <Link href="/evidence#words">Glossary</Link>
        </nav>
      </div>
    </footer>
  );
}
