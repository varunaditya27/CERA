import Landscape from '@/components/Landscape';
import SmoothScroll from '@/components/SmoothScroll';
import Motion from '@/components/Motion';
import Footer from '@/components/Footer';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Landscape />
      <SmoothScroll />
      <main id="main">{children}</main>
      <Footer />
      <Motion />
    </>
  );
}
