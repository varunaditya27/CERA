import Link from 'next/link';
import ScenePreset from '@/components/ScenePreset';

export default function NotFound() {
  return (
    <section className="stage page-head" data-tone="dark" style={{ minHeight: '100svh' }}>
      <ScenePreset name="goal" />
      <h1 className="display t-hero">Off the map.</h1>
      <div className="btn-row"><Link className="btn" href="/">Back to the start <span className="arrow">→</span></Link></div>
    </section>
  );
}
