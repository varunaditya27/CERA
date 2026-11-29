'use client';

import { useEffect, useRef, useState } from 'react';
import type { Point } from '@/lib/api';
import { fmt } from '@/lib/format';

const COLOR = { measured: '#f6fbf3', candidate: '#5cb8ff', suggested: '#c9f45c', best: '#ffc94a' };
const SPAN = 5;
const HEIGHT = 3.4;

type Tip = { point: Point; x: number; y: number };

export default function ProjectMap({ points }: { points: Point[] }) {
  const host = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [failed, setFailed] = useState(false);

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
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        setFailed(true);
        return;
      }
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(6.5, 5.5, 8);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minDistance = 5;
      controls.maxDistance = 18;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.autoRotate = !reduce;
      controls.autoRotateSpeed = 0.5;
      controls.target.set(0, 1.2, 0);
      controls.addEventListener('start', () => { controls.autoRotate = false; });

      const grid = new THREE.GridHelper(SPAN * 2.4, 16, 0x2f9b78, 0x14584a);
      scene.add(grid);

      const values = points.map((p) => p.value);
      const low = Math.min(...values), high = Math.max(...values);
      const scale = HEIGHT / (high - low || 1);
      const height = (v: number) => (v - low) * scale;
      const best = points.reduce<Point | null>((b, p) => (p.state === 'measured' && (!b || p.value > b.value) ? p : b), null);
      const position = (p: Point) => new THREE.Vector3(p.x * SPAN, height(p.value), p.y * SPAN);

      const dot = new THREE.SphereGeometry(0.11, 14, 10);
      const material = new THREE.MeshBasicMaterial();
      const mesh = new THREE.InstancedMesh(dot, material, points.length);
      const matrix = new THREE.Matrix4();
      const stdMax = Math.max(...points.map((p) => p.std), 1e-9);
      points.forEach((p, i) => {
        const size = p === best ? 2 : p.state === 'suggested' ? 1.7 : p.state === 'candidate' ? 0.7 + (p.std / stdMax) * 0.9 : 1.1;
        matrix.compose(position(p), new THREE.Quaternion(), new THREE.Vector3(size, size, size));
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, new THREE.Color(p === best ? COLOR.best : COLOR[p.state]));
      });
      scene.add(mesh);

      const lines: number[] = [];
      points.forEach((p) => {
        if (p.state === 'candidate') return;
        const at = position(p);
        lines.push(at.x, 0, at.z, at.x, at.y, at.z);
      });
      const stems = new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)),
        new THREE.LineBasicMaterial({ color: 0x6df0bd, transparent: true, opacity: 0.25 }),
      );
      scene.add(stems);

      const ranges: number[] = [];
      points.forEach((p) => {
        if (p.state !== 'suggested') return;
        const at = position(p), half = 1.645 * p.std * scale;
        ranges.push(at.x, at.y - half, at.z, at.x, at.y + half, at.z);
      });
      const bars = new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ranges, 3)),
        new THREE.LineBasicMaterial({ color: 0xc9f45c }),
      );
      scene.add(bars);

      const ray = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const onMove = (e: PointerEvent) => {
        const box = renderer.domElement.getBoundingClientRect();
        pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
        ray.setFromCamera(pointer, camera);
        const hit = ray.intersectObject(mesh)[0];
        setTip(hit?.instanceId === undefined ? null : { point: points[hit.instanceId], x: e.clientX - box.left, y: e.clientY - box.top });
      };
      renderer.domElement.addEventListener('pointermove', onMove);
      renderer.domElement.addEventListener('pointerleave', () => setTip(null));

      const resize = () => {
        const { clientWidth: w, clientHeight: h } = el;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(el);
      resize();

      let raf = 0;
      const frame = () => {
        raf = requestAnimationFrame(frame);
        controls.update();
        renderer.render(scene, camera);
      };
      frame();

      cleanup = () => {
        cancelAnimationFrame(raf);
        observer.disconnect();
        controls.dispose();
        renderer.domElement.removeEventListener('pointermove', onMove);
        [dot, material, mesh.geometry, stems.geometry, bars.geometry].forEach((o) => o.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, [points]);

  const measured = points.filter((p) => p.state === 'measured').length;
  const label = `Map of ${points.length} variants. Height is the model's guess or the measured score. ${measured} are measured.`;

  return (
    <div className="w-map" ref={host} role="img" aria-label={label}>
      {failed && <p className="w-wait" style={{ color: 'var(--porcelain)' }}>This browser cannot draw the map. The tables hold the same information.</p>}
      {tip && (
        <div className="w-map-tip" style={{ left: Math.min(tip.x + 12, (host.current?.clientWidth ?? 300) - 190), top: Math.max(tip.y - 56, 4) }}>
          <b className="w-key">{tip.point.key}</b><br />
          {tip.point.state === 'measured' ? `Measured ${fmt(tip.point.value)}` : `Guess ${fmt(tip.point.value)} ± ${fmt(1.645 * tip.point.std)}`}
        </div>
      )}
    </div>
  );
}
