import Link from 'next/link';
import Mark from '@/components/Brand';

export default function Footer() {
  return (
    <footer className="foot" data-tone="dark">
      <Link href="/" className="brand" aria-label="CERA home"><Mark size={24} />CERA</Link>
      <p>Pick the next protein to test. Trust the model only when it has earned it.</p>
    </footer>
  );
}
