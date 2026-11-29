import type { Metadata, Viewport } from 'next';
import { Gloock, Schibsted_Grotesk } from 'next/font/google';
import './globals.css';
import './work.css';

const display = Gloock({ subsets: ['latin'], weight: '400', variable: '--f-display', display: 'swap' });
const text = Schibsted_Grotesk({ subsets: ['latin'], variable: '--f-text', display: 'swap' });

export const metadata: Metadata = {
  title: 'CERA: pick the next protein to test',
  description: 'CERA suggests which protein variants to measure next, shows how sure it is, and tells you when its guesses stop matching your results.',
};

export const viewport: Viewport = { themeColor: '#083d34' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} data-nav="dark">
      <body>{children}</body>
    </html>
  );
}
