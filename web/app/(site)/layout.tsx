import Landscape from '@/components/Landscape';
import SmoothScroll from '@/components/SmoothScroll';
import Motion from '@/components/Motion';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Landscape />
      <SmoothScroll />
      <Nav />
      <main id="main">{children}</main>
      <Footer />
      <Motion />
    </>
  );
}
