import Link from 'next/link';
import { ArrowRight } from '@phosphor-icons/react/ssr';
import ScenePreset from '@/components/ScenePreset';

export default function NotFound() {
  return (
    <main id="main" className="stage page-head" data-tone="dark" style={{ minHeight: '100svh' }}>
      <ScenePreset name="home" />
      <h1 className="display t-hero">Off the map.</h1>
      <div className="btn-row"><Link className="btn" href="/">Back to the start <ArrowRight className="arrow" weight="bold" size={18} aria-hidden="true" /></Link></div>
    </main>
  );
}
