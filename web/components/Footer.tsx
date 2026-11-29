import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="foot" data-tone="dark">
      <div className="foot-row">
        <Link href="/" className="wordmark">CERA</Link>
        <nav className="foot-links" aria-label="Footer">
          <Link href="/app">App</Link>
          <Link href="/evidence">Evidence</Link>
          <Link href="/evidence#words">Words used</Link>
        </nav>
      </div>
    </footer>
  );
}
