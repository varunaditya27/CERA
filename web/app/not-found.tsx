import Link from 'next/link';
import ScenePreset from '@/components/ScenePreset';

export default function NotFound() {
  return (
    <main id="main" className="stage page-head" data-tone="dark" style={{ minHeight: '100svh' }}>
      <ScenePreset name="home" />
      <h1 className="display t-hero">Off the map.</h1>
      <div className="btn-row"><Link className="btn" href="/">Back to the start <span className="arrow">→</span></Link></div>
    </main>
  );
}
