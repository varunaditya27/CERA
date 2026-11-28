import type { Metadata, Viewport } from 'next';
import { Gloock, Schibsted_Grotesk } from 'next/font/google';
import Landscape from '@/components/Landscape';
import SmoothScroll from '@/components/SmoothScroll';
import Motion from '@/components/Motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import './globals.css';

const display = Gloock({ subsets: ['latin'], weight: '400', variable: '--f-display', display: 'swap' });
const text = Schibsted_Grotesk({ subsets: ['latin'], variable: '--f-text', display: 'swap' });

export const metadata: Metadata = {
  title: 'C.E.R.A.: audit the reward behind protein search',
  description: 'A live look at counterexample-guided reward auditing for protein fitness optimization.',
};

export const viewport: Viewport = { themeColor: '#06231e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`} data-nav="dark">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <Landscape />
        <SmoothScroll />
        <Nav />
        <main id="main">{children}</main>
        <Footer />
        <Motion />
      </body>
    </html>
  );
}
