import Landscape from '@/components/Landscape';
import Motion from '@/components/Motion';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Landscape />
      <main id="main">{children}</main>
      <Motion />
    </>
  );
}
