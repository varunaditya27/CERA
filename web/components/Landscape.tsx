'use client';

import { useEffect, useRef } from 'react';
import { scene } from '@/lib/scene';

const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
`;

const VERTEX = /* glsl */ `
uniform float uTime; uniform float uAmp; uniform float uRough; uniform vec2 uPointer;
varying float vH; varying vec3 vW; varying vec2 vP;
${NOISE}
void main(){
  vec3 p = position;
  vec2 q = p.xy * 0.11 + vec2(uTime * 0.012, -uTime * 0.008);
  float h = pow(clamp(fbm(q) * 1.35, 0.0, 1.4), 2.2);
  h += uRough * (noise(p.xy * 1.4 + uTime * 0.25) - 0.5) * 0.45;
  float d = distance(p.xy, uPointer);
  h += 0.16 * exp(-d * d * 0.07);
  vH = h; vP = p.xy;
  p.z = h * uAmp * 2.8;
  vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime; uniform float uDrift;
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uHigh; uniform vec3 uPeak; uniform vec3 uCoral;
varying float vH; varying vec3 vW; varying vec2 vP;
${NOISE}
void main(){
  vec3 cn = cross(dFdx(vW), dFdy(vW));
  vec3 n = length(cn) > 1e-8 ? normalize(cn) : vec3(0.0, 1.0, 0.0);
  float lit = dot(n, normalize(vec3(0.35, 0.85, 0.25))) * 0.5 + 0.5;
  float h = clamp(vH * 0.95, 0.0, 1.0);
  vec3 c = mix(uDeep, uMid, smoothstep(0.0, 0.38, h));
  c = mix(c, uHigh, smoothstep(0.35, 0.8, h));
  c = mix(c, uPeak, smoothstep(0.9, 1.0, h));
  float region = fbm(vP * 0.07 + vec2(3.0, uTime * 0.03));
  float dm = uDrift * smoothstep(0.42, 0.6, region);
  c = mix(c, uCoral * (0.55 + 0.7 * h), dm * 0.9);
  c *= 0.5 + 0.65 * lit;
  float f = h * 16.0;
  float line = 1.0 - clamp(abs(fract(f - 0.5) - 0.5) / max(fwidth(f) * 1.1, 1e-4), 0.0, 1.0);
  c += line * 0.16 * mix(uHigh, uCoral, dm);
  float fog = smoothstep(9.0, 36.0, length(vW.xz - cameraPosition.xz));
  c = mix(c, uDeep, fog);
  if (fog > 0.995 || any(isnan(c)) || any(isinf(c))) c = uDeep;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  #include <colorspace_fragment>
}`;

export default function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import('three');
      if (disposed) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      } catch {
        canvas.dataset.fallback = 'true';
        return;
      }
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
      const sc = new THREE.Scene();
      const css = getComputedStyle(document.documentElement);
      const color = (token: string) => new THREE.Color(css.getPropertyValue(token).trim());
      renderer.setClearColor(color('--terrain-deep'), 1);
      const uniforms = {
        uTime: { value: 0 }, uAmp: { value: 1 }, uRough: { value: 0 }, uDrift: { value: 0 },
        uPointer: { value: new THREE.Vector2() },
        uDeep: { value: color('--terrain-deep') }, uMid: { value: color('--terrain-mid') },
        uHigh: { value: color('--terrain-high') }, uPeak: { value: color('--chart') }, uCoral: { value: color('--coral') },
      };
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(130, 90, 300, 200), material);
      mesh.rotation.x = -Math.PI / 2;
      sc.add(mesh);
      const sky = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          depthTest: false, depthWrite: false,
          uniforms: { uDeep: uniforms.uDeep, uMid: uniforms.uMid, uTime: uniforms.uTime },
          vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
          fragmentShader: 'uniform vec3 uDeep; uniform vec3 uMid; uniform float uTime; varying vec2 vUv; void main(){ vec3 c = mix(uMid * 0.6, uDeep, smoothstep(0.0, 0.75, vUv.y)); float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime), vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (g - 0.5) / 255.0, 1.0);\n#include <colorspace_fragment>\n}',
        }),
      );
      sky.frustumCulled = false;
      sky.renderOrder = -1;
      sc.add(sky);

      const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
      const onMove = (e: PointerEvent) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      };
      const resize = () => {
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
      };
      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('pointermove', onMove);

      let raf = 0;
      let last = performance.now();
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (document.hidden) { last = now; return; }
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const k = 1 - Math.exp(-dt * 2.2);
        const c = scene.cur, t = scene.tgt;
        (Object.keys(c) as (keyof typeof c)[]).forEach((key) => { c[key] += (t[key] - c[key]) * k; });
        pointer.sx += (pointer.x - pointer.sx) * k;
        pointer.sy += (pointer.y - pointer.sy) * k;
        if (!reduce) uniforms.uTime.value += dt;
        uniforms.uAmp.value = c.amp;
        uniforms.uRough.value = c.rough;
        uniforms.uDrift.value = c.drift;
        uniforms.uPointer.value.set(pointer.sx * 14, -pointer.sy * 8 - 4);
        camera.position.set(pointer.sx * 1.2, c.camY - pointer.sy * 0.5, c.camZ);
        camera.lookAt(0, 0, c.look);
        camera.rotation.z += c.tilt * 0.02;
        renderer.render(sc, camera);
      };
      raf = requestAnimationFrame(frame);
      canvas.dataset.ready = 'true';

      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onMove);
        mesh.geometry.dispose();
        material.dispose();
        renderer.dispose();
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, []);

  return <canvas ref={ref} className="landscape" aria-hidden="true" />;
}
