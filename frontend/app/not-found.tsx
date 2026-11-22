import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>There is nothing at this address.</h1>
      </header>
      <div className="actions">
        <Link className="button" href="/">
          Go home
        </Link>
        <Link className="button-quiet" href="/experiments">
          Try it live
        </Link>
      </div>
    </div>
  );
}
