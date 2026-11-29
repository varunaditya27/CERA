'use client';

import { useEffect, useRef, useState } from 'react';
import type { Point } from '@/lib/api';
import { fmt } from '@/lib/format';

export type Show = { measured: boolean; candidate: boolean; suggested: boolean };
const COLOR = { measured: '#f6fbf3', candidate: '#5cb8ff', suggested: '#c9f45c', best: '#ffc94a' };
const SPAN = 5;
const HEIGHT = 3.4;

let saved: { p: number[]; t: number[] } | null = null;
type Ctx = { hl: number; show: Show; index: Map<string, number>; apply: () => void };

export default function ProjectMap({ points, highlight, show, onSelect }: { points: Point[]; highlight: string | null; show: Show; onSelect?: (key: string) => void }) {
  const select = useRef(onSelect);
  select.current = onSelect;
  const host = useRef<HTMLDivElement>(null);
  const ctx = useRef<Ctx | null>(null);
  const [tip, setTip] = useState<{ point: Point; x: number; y: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { if (ctx.current) { ctx.current.show = show; ctx.current.apply(); } }, [show]);
  useEffect(() => { if (ctx.current) ctx.current.hl = highlight === null ? -1 : (ctx.current.index.get(highlight) ?? -1); }, [highlight]);

  useEffect(() => {
    const el = host.current;
    if (!el || !points.length) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import('three');
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setFailed(true); return; }
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(6.5, 5.5, 8);
      const controls = new OrbitControls(camera, renderer.domElement);
      Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 5, maxDistance: 18, maxPolarAngle: Math.PI * 0.48, autoRotate: false });
      controls.target.set(0, 1.2, 0);
      if (saved) { camera.position.fromArray(saved.p); controls.target.fromArray(saved.t); }
      controls.addEventListener('change', () => { saved = { p: camera.position.toArray(), t: controls.target.toArray() }; });
      scene.add(new THREE.GridHelper(SPAN * 2.4, 16, 0x2f9b78, 0x14584a));

      const values = points.map((p) => p.value);
      const low = Math.min(...values), high = Math.max(...values);
      const scale = HEIGHT / (high - low || 1);
      const pos = points.map((p) => new THREE.Vector3(p.x * SPAN, (p.value - low) * scale, p.y * SPAN));
      const bestIndex = points.reduce((b, p, i) => (p.state === 'measured' && (b < 0 || p.value > points[b].value) ? i : b), -1);
      const stdMax = Math.max(...points.map((p) => p.std), 1e-9);
      const size = points.map((p, i) => (i === bestIndex ? 2 : p.state === 'suggested' ? 1.7 : p.state === 'candidate' ? 0.7 + (p.std / stdMax) * 0.9 : 1.1));

      const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial(), points.length);
      points.forEach((p, i) => mesh.setColorAt(i, new THREE.Color(i === bestIndex ? COLOR.best : COLOR[p.state])));
      scene.add(mesh);

      const lines = (pick: (p: Point) => boolean, build: (p: Point, v: InstanceType<typeof THREE.Vector3>) => number[], color: number, opacity = 1) => {
        const data: number[] = [];
        points.forEach((p, i) => { if (pick(p)) data.push(...build(p, pos[i])); });
        const object = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(data, 3)), new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
        scene.add(object);
        return object;
      };
      const stems = lines((p) => p.state !== 'candidate', (_, v) => [v.x, 0, v.z, v.x, v.y, v.z], 0x6df0bd, 0.25);
      const bars = lines((p) => p.state === 'suggested', (p, v) => { const h = 1.645 * p.std * scale; return [v.x, v.y - h, v.z, v.x, v.y + h, v.z]; }, 0xc9f45c);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      ring.visible = false;
      scene.add(ring);

      const index = new Map(points.map((p, i) => [p.key, i]));
      const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), vec = new THREE.Vector3();
      let intro = reduce ? 1 : 0;
      const api: Ctx = {
        hl: -1, show, index,
        apply: () => {
          points.forEach((p, i) => {
            const k = api.show[p.state] ? size[i] * Math.min(1, Math.max(0, intro * 1.6 - (p.y + 1) * 0.3)) : 0;
            matrix.compose(pos[i], quat, vec.set(k, k, k));
            mesh.setMatrixAt(i, matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
          stems.visible = bars.visible = api.show.measured || api.show.suggested;
        },
      };
      ctx.current = api;
      api.apply();

      const ray = new THREE.Raycaster(), pointer = new THREE.Vector2();
      const onMove = (e: PointerEvent) => {
        const box = renderer.domElement.getBoundingClientRect();
        pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        const hit = ray.intersectObject(mesh).find((h) => h.instanceId !== undefined && api.show[points[h.instanceId].state]);
        setTip(hit?.instanceId === undefined ? null : { point: points[hit.instanceId], x: e.clientX - box.left, y: e.clientY - box.top });
      };
      const onLeave = () => setTip(null);
      const onClick = (e: MouseEvent) => {
        const box = renderer.domElement.getBoundingClientRect();
        pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        const hit = ray.intersectObject(mesh).find((h) => h.instanceId !== undefined && api.show[points[h.instanceId].state]);
        if (hit?.instanceId !== undefined) select.current?.(points[hit.instanceId].key);
      };
      renderer.domElement.addEventListener('click', onClick);
      renderer.domElement.addEventListener('pointermove', onMove);
      renderer.domElement.addEventListener('pointerleave', onLeave);

      const resize = () => { const { clientWidth: w, clientHeight: h } = el; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      const observer = new ResizeObserver(resize);
      observer.observe(el);
      resize();

      let visible = true;
      const watcher = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
      watcher.observe(el);
      let raf = 0, last = performance.now();
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (!visible || document.hidden) { last = now; return; }
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (intro < 1) { intro = Math.min(1, intro + dt / 1.3); api.apply(); }
        ring.visible = api.hl >= 0 && api.show[points[api.hl].state];
        if (ring.visible) { ring.position.copy(pos[api.hl]); ring.quaternion.copy(camera.quaternion); ring.scale.setScalar(1 + 0.15 * Math.sin(now / 160)); }
        controls.update();
        renderer.render(scene, camera);
      };
      raf = requestAnimationFrame(frame);

      cleanup = () => {
        ctx.current = null;
        cancelAnimationFrame(raf);
        observer.disconnect();
        watcher.disconnect();
        controls.dispose();
        renderer.domElement.removeEventListener('pointermove', onMove);
        renderer.domElement.removeEventListener('pointerleave', onLeave);
        renderer.domElement.removeEventListener('click', onClick);
        [mesh.geometry, mesh.material as InstanceType<typeof THREE.Material>, stems.geometry, bars.geometry, ring.geometry, ring.material as InstanceType<typeof THREE.Material>].forEach((o) => o.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => { disposed = true; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);

  const measured = points.filter((p) => p.state === 'measured').length;
  return (
    <div className="w-map" ref={host} role="img" aria-label={`Map of ${points.length} variants. Height is the model's guess or the measured score. ${measured} are measured.`}>
      {failed && <p className="w-map-msg">This browser cannot draw the map. The table shows the same picks.</p>}
      {tip && (
        <div className="w-map-tip" style={{ left: Math.min(tip.x + 12, (host.current?.clientWidth ?? 300) - 200), top: Math.max(tip.y - 56, 4) }}>
          <b className="w-key" style={{ minWidth: 0 }}>{tip.point.key}</b><br />
          {tip.point.state === 'measured' ? `Measured ${fmt(tip.point.value)}` : `Guess ${fmt(tip.point.value)} ± ${fmt(1.645 * tip.point.std)}`}
        </div>
      )}
    </div>
  );
}
