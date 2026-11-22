import type { Metadata } from 'next';
import Link from 'next/link';
import 'lenis/dist/lenis.css';
import { Navigation } from '../components/navigation';
import { SmoothScroll } from '../components/motion';
import './globals.css';
export const metadata: Metadata = {
  title: { default: 'CERA | Can a protein search catch its own bad guesses?', template: '%s | CERA' },
  description: 'A research tool that tests whether a protein search can notice and fix its own mistakes.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SmoothScroll />
        <Navigation />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div>
            <strong>CERA</strong>
            <p>
              Every result here replays laboratory measurements that other scientists already made. No new lab
              work was done.
            </p>
          </div>
          <nav aria-label="Tools">
            <span>More</span>
            <Link href="/datasets">Proteins</Link>
            <Link href="/predict">Predict a score</Link>
            <Link href="/goals">Describe a goal in words</Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
