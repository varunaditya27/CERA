import type { Metadata } from 'next';
import Link from 'next/link';
import { Fraunces, Instrument_Sans, JetBrains_Mono } from 'next/font/google';
import 'lenis/dist/lenis.css';
import { siteGroups } from '../lib/site-map';
import { SceneCanvas } from '../components/scene-canvas';
import { Navigation } from '../components/navigation';
import { SmoothScroll } from '../components/motion';
import './globals.css';
const display = Fraunces({ subsets: ['latin'], variable: '--nf-display', axes: ['opsz', 'SOFT', 'WONK'] });
const sans = Instrument_Sans({ subsets: ['latin'], variable: '--nf-body' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--nf-data' });
export const metadata: Metadata = {
  title: { default: 'CERA | Can a protein search catch its own bad guesses?', template: '%s | CERA' },
  description: 'A research tool that tests whether a protein search can notice and fix its own mistakes.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('cera-theme');if(!t)t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`,
          }}
        />
      </head>
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SmoothScroll />
        <SceneCanvas />
        <Navigation />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div>
            <strong>CERA</strong>
            <p>Replays existing lab measurements. No new lab work.</p>
          </div>
          <nav aria-label="Site map">
            <div>
              <span>CERA</span>
              <Link href="/">Home</Link>
            </div>
            {siteGroups.map((group) => (
              <div key={group.id}>
                <span>{group.label}</span>
                {group.items.map((item) => (
                  <Link key={item.href} href={item.href}>
                    {item.label}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </footer>
      </body>
    </html>
  );
}
