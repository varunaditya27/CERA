'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { BELIEF_SHIFT, PEAKS, makeProbes } from '../lib/probes';
import { notifyScene, onSceneChange, scene as sceneState } from '../lib/scene-store';

gsap.registerPlugin(ScrollTrigger);

const SIZE = 64;
const HEIGHT = /* glsl */ `
  uniform vec4 uPeaks[6];
  uniform vec2 uShift;
  uniform float uMistake;
  float rugged(vec2 p){
    return 0.42*sin(p.x*1.7+sin(p.y*2.3))*sin(p.y*1.9+sin(p.x*1.3))
         + 0.22*sin(p.x*3.1+p.y*1.2)*sin(p.y*2.7-p.x*0.8);
  }
  float peaksAt(vec2 p, vec2 shift){
    float h = 0.0;
    for (int i = 0; i < 6; i++) {
      vec2 d = p - uPeaks[i].xy - shift;
      h += uPeaks[i].w * exp(-dot(d,d) / (2.0*uPeaks[i].z*uPeaks[i].z));
    }
    return h;
  }
  float truthH(vec2 p){ float b = peaksAt(p, vec2(0.0)); return b + rugged(p) * (0.35 + 0.1*min(1.0,b)); }
  float beliefH(vec2 p){ return peaksAt(p, uShift * uMistake) * 0.92 + 0.12 + 0.05 * sin(p.x*0.6 + p.y*0.4); }
  float shadeH(vec2 p){ float b = peaksAt(p, vec2(0.0)); return b + rugged(p) * 0.12; }
  vec3 truthN(vec2 p){
    float e = 0.18;
    float hx = shadeH(p + vec2(e, 0.0)) - shadeH(p - vec2(e, 0.0));
    float hz = shadeH(p + vec2(0.0, e)) - shadeH(p - vec2(0.0, e));
    return normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
  }
  vec3 beliefN(vec2 p){
    float e = 0.25;
    float hx = beliefH(p + vec2(e, 0.0)) - beliefH(p - vec2(e, 0.0));
    float hz = beliefH(p + vec2(0.0, e)) - beliefH(p - vec2(0.0, e));
    return normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
  }
`;

const SKY = {
  vertex: /* glsl */ `
    varying vec3 vDir;
    void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `
    uniform vec3 uZenith; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uTime;
    varying vec3 vDir;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec3 d = normalize(vDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
      col = mix(col, uZenith, smoothstep(0.12, 0.75, h));
      float s = max(dot(d, uSunDir), 0.0);
      col += uSun * (pow(s, 7.0) * 0.32 + pow(s, 48.0) * 0.55 + pow(s, 700.0) * 5.0);
      vec2 g = floor(vec2(atan(d.x, d.z) * 90.0, d.y * 90.0));
      float star = step(0.9965, hash(g)) * smoothstep(0.2, 0.7, h) * (0.5 + 0.5 * sin(uTime * 1.5 + hash(g + 3.0) * 40.0));
      col += star * 0.9 * (1.0 - uSun.r * 0.0);
      col = mix(col, uHorizon, smoothstep(0.03, -0.12, d.y));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const finalPass = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uLight: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uLight; uniform vec2 uRes;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * 0.008;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float vig = smoothstep(0.95, 0.18, length(c * vec2(1.0, 0.92)));
      col *= mix(mix(0.5, 1.0, vig), mix(0.88, 1.0, vig), uLight);
      float n = hash(vUv * uRes + fract(uTime) * 91.7) - 0.5;
      col += n * mix(0.045, 0.02, uLight);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

const PATH = {
  position: [
    [0, 30, 40],
    [-24, 18, 28],
    [-12, 10, 17],
    [10, 8, 14],
    [15, 14, 22],
    [2, 26, 38],
  ],
  target: [
    [0, 0, 0],
    [2, 1, 2],
    [3, 2, 5],
    [2, 2, 4],
    [0, 1, 0],
    [0, 0, 0],
  ],
};

export function Landscape() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const small = window.innerWidth < 720;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);

    const state = sceneState;
    const shared = {
      uPeaks: { value: PEAKS.map(([x, z, s, a]) => new THREE.Vector4(x, z, s, a)) },
      uShift: { value: new THREE.Vector2(BELIEF_SHIFT[0], BELIEF_SHIFT[1]) },
      uMistake: { value: 0 },
      uTime: { value: 0 },
      uLight: { value: 0 },
      uFogCol: { value: new THREE.Color() },
      uKey: { value: new THREE.Color() },
      uKeyDir: { value: new THREE.Vector3(0.35, 0.75, 0.5).normalize() },
      uAmb: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0.5, 0.16, -0.85).normalize() },
      uSun: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
    };
    const colours = {
      uLow: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHigh: { value: new THREE.Color() },
      uAmber: { value: new THREE.Color() },
      uInk: { value: new THREE.Color() },
    };

    // Sky dome
    const skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uZenith: { value: new THREE.Color() },
        uMid: { value: new THREE.Color() },
        uHorizon: shared.uHorizon,
        uSun: shared.uSun,
        uSunDir: shared.uSunDir,
        uTime: shared.uTime,
      },
      vertexShader: SKY.vertex,
      fragmentShader: SKY.fragment,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), skyMaterial);
    sky.renderOrder = -10;
    scene.add(sky);

    // Terrain: lit, hazy, with contour lines that emit light
    const segments = small ? 150 : 220;
    const geometry = new THREE.PlaneGeometry(SIZE, SIZE, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const terrain = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { ...shared, ...colours, uReveal: { value: state.reveal } },
        vertexShader: /* glsl */ `
          ${HEIGHT}
          varying float vH; varying vec2 vP; varying vec3 vN; varying vec3 vW; varying float vDist;
          void main(){
            vec3 pos = position;
            float h = truthH(pos.xz);
            pos.y = h; vH = h; vP = pos.xz;
            vN = truthN(pos.xz);
            vec4 world = modelMatrix * vec4(pos, 1.0);
            vW = world.xyz;
            vec4 mv = viewMatrix * world;
            vDist = length(mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uLight; uniform float uReveal; uniform float uTime;
          uniform vec3 uLow; uniform vec3 uMid; uniform vec3 uHigh; uniform vec3 uAmber; uniform vec3 uInk;
          uniform vec3 uFogCol; uniform vec3 uHorizon; uniform vec3 uKey; uniform vec3 uKeyDir; uniform vec3 uAmb; uniform vec3 uSun; uniform vec3 uSunDir;
          varying float vH; varying vec2 vP; varying vec3 vN; varying vec3 vW; varying float vDist;
          void main(){
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            float t = smoothstep(0.0, 4.6, vH);
            vec3 albedo = mix(uLow, uMid, smoothstep(0.0, 2.4, vH));
            albedo = mix(albedo, uHigh, smoothstep(2.0, 4.2, vH));
            albedo = mix(albedo, uAmber, smoothstep(3.8, 5.4, vH));
            float diff = max(dot(N, uKeyDir), 0.0);
            vec3 lit = albedo * (uAmb * (0.55 + 0.45 * N.y) + uKey * diff * 0.95);
            float back = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(N, uSunDir) * 0.5 + 0.7, 0.0);
            lit += uSun * back * 0.6;
            vec3 hv = normalize(uSunDir + V);
            lit += uSun * pow(max(dot(N, hv), 0.0), 40.0) * 0.8;

            float fog = clamp(1.0 - exp(-pow(vDist * 0.0105, 1.7)), 0.0, 1.0);
            float lines = abs(fract(vH * 2.2) - 0.5);
            float core = 1.0 - smoothstep(0.0, 0.028 + 0.02 * fog, lines);
            float halo = exp(-lines * lines * 600.0);
            vec2 gw = abs(fract(vP * 0.5) - 0.5);
            vec2 gf = fwidth(vP * 0.5) * 1.3;
            vec2 gl = 1.0 - smoothstep(vec2(0.0), gf, 0.5 - gw);
            float ground = max(gl.x, gl.y);
            float r = length(vP) / 34.0;
            float scan = 0.5 + 0.5 * sin(uTime * 0.7 - r * 9.0);

            vec3 glow = albedo * (core * (1.35 + 1.7 * t) + halo * 0.4 + ground * 0.1) * (0.8 + 0.4 * scan);
            vec3 night = lit + glow;
            vec3 day = mix(lit, uInk, clamp(core * 0.8 + ground * 0.05, 0.0, 1.0));
            vec3 col = mix(night, day, uLight);

            float mist = smoothstep(1.4, -0.6, vH) * 0.32;
            vec3 haze = mix(uFogCol, uHorizon, smoothstep(0.25, 0.9, fog));
            col = mix(col, haze, clamp(fog + mist * (1.0 - fog), 0.0, 1.0));
            col = mix(col, uHorizon, smoothstep(0.62, 0.98, r));
            float reveal = 1.0 - smoothstep(uReveal * 1.35 - 0.3, uReveal * 1.35, r);
            col = mix(uFogCol, col, reveal);
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    );
    scene.add(terrain);

    // Belief: a glassy sheet with a fine net and a fresnel rim
    const beliefUniforms = {
      ...shared,
      uBelief: { value: state.belief },
      uWarn: { value: 0 },
      uGood: { value: new THREE.Color() },
      uBad: { value: new THREE.Color() },
    };
    const belief = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: beliefUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          ${HEIGHT}
          varying vec2 vP; varying float vErr; varying vec3 vN; varying vec3 vW; varying float vDist;
          void main(){
            vec3 pos = position;
            float b = beliefH(pos.xz);
            float t = truthH(pos.xz);
            pos.y = b + 0.07;
            vErr = clamp(abs(b - t) / 2.2, 0.0, 1.0);
            vP = pos.xz;
            vN = beliefN(pos.xz);
            vec4 world = modelMatrix * vec4(pos, 1.0);
            vW = world.xyz;
            vec4 mv = viewMatrix * world;
            vDist = length(mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uLight; uniform float uBelief; uniform float uWarn; uniform float uTime; uniform vec3 uGood; uniform vec3 uBad;
          varying vec2 vP; varying float vErr; varying vec3 vN; varying vec3 vW; varying float vDist;
          void main(){
            vec3 N = normalize(vN);
            vec3 V = normalize(cameraPosition - vW);
            float fres = pow(1.0 - abs(dot(N, V)), 2.4);
            vec2 gv = vP * 0.5;
            vec2 gd = 0.5 - abs(fract(gv) - 0.5);
            vec2 gl = 1.0 - smoothstep(vec2(0.0), fwidth(gv) * 1.3, gd);
            float line = max(gl.x, gl.y);
            float wrong = smoothstep(0.25, 0.7, vErr) * uWarn;
            float pulse = 0.7 + 0.3 * sin(uTime * 4.0);
            vec3 col = mix(uGood, uBad, wrong * pulse);
            float fog = clamp(1.0 - exp(-pow(vDist * 0.0105, 1.7)), 0.0, 1.0);
            float a = (line * 0.7 + fres * 0.3 + 0.02 + wrong * 0.18) * uBelief * (1.0 - fog);
            vec3 emit = col * (line * (0.95 + wrong * 2.4) + fres * 0.7 + wrong * 0.6);
            gl_FragColor = vec4(mix(emit, col * 0.8, uLight), a);
          }`,
      }),
    );
    belief.renderOrder = 2;
    scene.add(belief);

    // Valley mist drifting over the whole map
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220, 1, 1),
      new THREE.ShaderMaterial({
        uniforms: { uTime: shared.uTime, uFogCol: shared.uFogCol, uLight: shared.uLight },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `varying vec2 vP; varying float vDist; void main(){ vP = position.xy; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDist = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform vec3 uFogCol; uniform float uLight; varying vec2 vP; varying float vDist;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          void main(){
            vec2 p = vP * 0.045 + vec2(uTime * 0.012, uTime * 0.007);
            float d = n(p * 2.0) * 0.55 + n(p * 4.1 + 7.0) * 0.3 + n(p * 8.3) * 0.15;
            float edge = 1.0 - smoothstep(60.0, 110.0, length(vP));
            float a = smoothstep(0.45, 0.85, d) * 0.3 * edge * smoothstep(8.0, 30.0, vDist);
            vec3 c = uFogCol * mix(1.55, 1.0, uLight);
            gl_FragColor = vec4(c, a);
          }`,
      }),
    );
    mist.rotation.x = -Math.PI / 2;
    mist.position.y = 0.95;
    mist.renderOrder = 1;
    scene.add(mist);

    // Probes fall from the sky, land, and send out a ripple
    const probes = makeProbes();
    const indexAttr = new THREE.BufferAttribute(new Float32Array(probes.map((_, i) => i)), 1);
    const landing = new THREE.BufferGeometry();
    landing.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(probes.flatMap((p) => [p.x, p.y + 0.08, p.z])), 3),
    );
    landing.setAttribute('aIndex', indexAttr);
    const probeUniforms = {
      uCount: { value: 0 },
      uScale: { value: 600 },
      uTint: { value: new THREE.Color() },
      uLight: shared.uLight,
    };
    const dropVertex = (size: string, extra: string) => /* glsl */ `
      attribute float aIndex; uniform float uCount; uniform float uScale;
      varying float vAge;
      void main(){
        float age = uCount - aIndex;
        vAge = age;
        vec3 pos = position;
        float fall = 1.0 - clamp(age, 0.0, 1.0);
        pos.y += fall * fall * 16.0;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        ${size}
        ${extra}
        gl_Position = projectionMatrix * mv;
      }`;
    const probeMaterial = new THREE.ShaderMaterial({
      uniforms: probeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: dropVertex(
        'gl_PointSize = age > 0.0 ? clamp(1.05 * uScale / -mv.z, 2.0, 48.0) : 0.0;',
        '',
      ),
      fragmentShader: /* glsl */ `
        uniform vec3 uTint; uniform float uLight; varying float vAge;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(1.0, 0.0, d);
          vec3 lit = uTint * (pow(core, 3.0) * 4.0 + core * 0.5);
          gl_FragColor = vec4(mix(lit, uTint * 0.6, uLight), mix(core, core * core * 0.8, uLight));
        }`,
    });
    const probePoints = new THREE.Points(landing, probeMaterial);
    const rippleMaterial = new THREE.ShaderMaterial({
      uniforms: probeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: dropVertex(
        'float r = clamp((age - 1.0) / 1.6, 0.0, 1.0); gl_PointSize = (age > 1.0 && r < 1.0) ? clamp((3.0 + 16.0 * r) * uScale / -mv.z, 2.0, 220.0) : 0.0;',
        '',
      ),
      fragmentShader: /* glsl */ `
        uniform vec3 uTint; uniform float uLight; varying float vAge;
        void main(){
          float r = clamp((vAge - 1.0) / 1.6, 0.0, 1.0);
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float ring = smoothstep(0.08, 0.0, abs(d - r * 0.95)) * (1.0 - r);
          vec3 c = uTint * ring * 1.8;
          gl_FragColor = vec4(mix(c, uTint * 0.7, uLight), ring * mix(1.0, 0.8, uLight));
        }`,
    });
    const ripples = new THREE.Points(landing, rippleMaterial);
    const beamGeometry = new THREE.BufferGeometry();
    beamGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array(probes.flatMap((p) => [p.x, p.y, p.z, p.x, p.y + 9, p.z])),
        3,
      ),
    );
    beamGeometry.setAttribute(
      'aIndex',
      new THREE.BufferAttribute(new Float32Array(probes.flatMap((_, i) => [i, i])), 1),
    );
    beamGeometry.setAttribute(
      'aTop',
      new THREE.BufferAttribute(new Float32Array(probes.flatMap(() => [0, 1])), 1),
    );
    const beamMaterial = new THREE.ShaderMaterial({
      uniforms: probeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aIndex; attribute float aTop; uniform float uCount; varying float vA;
        void main(){
          float age = uCount - aIndex;
          vA = clamp(age, 0.0, 1.0) * (1.0 - aTop * 0.92);
          vec3 pos = position;
          float fall = 1.0 - clamp(age, 0.0, 1.0);
          pos.y += fall * fall * 16.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }`,
      fragmentShader: /* glsl */ `uniform vec3 uTint; uniform float uLight; varying float vA; void main(){ gl_FragColor = vec4(mix(uTint * 1.4, uTint * 0.7, uLight), vA * 0.55); }`,
    });
    const beams = new THREE.LineSegments(beamGeometry, beamMaterial);
    scene.add(beams, probePoints, ripples);

    let bestIndex = 0;
    probes.forEach((p, i) => (bestIndex = p.y > probes[bestIndex].y ? i : bestIndex));
    const bestMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const best = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 24), bestMaterial);
    const columnMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 18, 8, 1, true), columnMaterial);
    column.position.y = 9;
    best.add(column);
    const haloMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.85, 0.93, 64), haloMaterial);
    halo.rotation.x = -Math.PI / 2;
    best.position.set(probes[bestIndex].x, probes[bestIndex].y + 0.12, probes[bestIndex].z);
    halo.position.copy(best.position);
    scene.add(best, halo);

    // Floating dust gives parallax depth
    const dustCount = small ? 260 : 620;
    const dustGeometry = new THREE.BufferGeometry();
    const dustPositions = new Float32Array(dustCount * 3);
    const dustIndex = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPositions.set(
        [(Math.random() - 0.5) * 110, 0.8 + Math.random() * 30, (Math.random() - 0.5) * 110],
        i * 3,
      );
      dustIndex[i] = Math.random();
    }
    dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    dustGeometry.setAttribute('aSeed', new THREE.BufferAttribute(dustIndex, 1));
    const dustMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uScale: probeUniforms.uScale,
        uTime: shared.uTime,
        uTint: { value: new THREE.Color() },
        uLight: shared.uLight,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uScale; uniform float uTime; varying float vTw;
        void main(){
          vec3 p = position;
          p.y += sin(uTime * 0.25 + aSeed * 40.0) * 0.7;
          p.x += sin(uTime * 0.13 + aSeed * 17.0) * 0.9;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vTw = 0.5 + 0.5 * sin(uTime * 1.4 + aSeed * 60.0);
          gl_PointSize = clamp((0.16 + aSeed * 0.4) * uScale / -mv.z, 1.5, 30.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint; uniform float uLight; varying float vTw;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(1.0, 0.0, d);
          vec3 c = uTint * pow(core, 2.5) * (0.5 + vTw * 1.6);
          gl_FragColor = vec4(mix(c, uTint * 0.5, uLight), core * mix(1.0, 0.45, uLight));
        }`,
    });
    const dust = new THREE.Points(dustGeometry, dustMaterial);
    scene.add(dust);

    // Post-processing: bloom for emitted light, then lens vignette, edge fringing and grain
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.9, 0.75, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const lens = new ShaderPass(finalPass);
    composer.addPass(lens);

    const dark = {
      sky: ['#02060f', '#0b1b34', '#d9703a'],
      fog: '#0e2238',
      key: '#ffb06a',
      amb: '#27507a',
      sun: '#ff9a55',
      low: '#0b4ba0',
      mid: '#0aa6a0',
      high: '#b7e87a',
      amber: '#ffa83c',
      ink: '#000000',
      good: '#8fd6ff',
      bad: '#ff3d7f',
      tint: '#bffcf0',
      dust: '#ffd9a0',
      beam: '#35f0cf',
      gold: '#ffd28a',
      bloom: [0.7, 0.7, 0.85],
      exposure: 1.05,
    };
    const light = {
      sky: ['#a9cfe3', '#d5e6ea', '#fbe6c6'],
      fog: '#ece3d0',
      key: '#fff0dc',
      amb: '#a9c1d2',
      sun: '#ffe3b8',
      low: '#4f86b8',
      mid: '#6aa88f',
      high: '#b4c46c',
      amber: '#dd9a46',
      ink: '#14324c',
      good: '#1d5fd1',
      bad: '#d4144f',
      tint: '#0a6a63',
      dust: '#b86200',
      beam: '#0a6a63',
      gold: '#d46a00',
      bloom: [0.1, 0.4, 1.0],
      exposure: 0.95,
    };
    const theme = (isLight: boolean) => {
      const t = isLight ? light : dark;
      shared.uLight.value = isLight ? 1 : 0;
      (skyMaterial.uniforms.uZenith.value as THREE.Color).set(t.sky[0]);
      (skyMaterial.uniforms.uMid.value as THREE.Color).set(t.sky[1]);
      shared.uHorizon.value.set(t.sky[2]);
      shared.uFogCol.value.set(t.fog);
      shared.uKey.value.set(t.key);
      shared.uAmb.value.set(t.amb);
      shared.uSun.value.set(t.sun);
      colours.uLow.value.set(t.low);
      colours.uMid.value.set(t.mid);
      colours.uHigh.value.set(t.high);
      colours.uAmber.value.set(t.amber);
      colours.uInk.value.set(t.ink);
      beliefUniforms.uGood.value.set(t.good);
      beliefUniforms.uBad.value.set(t.bad);
      probeUniforms.uTint.value.set(isLight ? t.beam : t.beam);
      (dustMaterial.uniforms.uTint.value as THREE.Color).set(t.dust);
      (probeMaterial.uniforms.uTint.value as THREE.Color).set(t.tint);
      bestMaterial.color.set(t.gold);
      columnMaterial.color.set(t.gold);
      haloMaterial.color.set(t.gold);
      const blend = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      [
        belief.material,
        probeMaterial,
        rippleMaterial,
        beamMaterial,
        dustMaterial,
        columnMaterial,
        haloMaterial,
      ].forEach((m) => {
        (m as THREE.Material).blending = blend;
        (m as THREE.Material).needsUpdate = true;
      });
      [bloom.strength, bloom.radius, bloom.threshold] = t.bloom as [number, number, number];
      renderer.toneMappingExposure = t.exposure;
      lens.uniforms.uLight.value = isLight ? 1 : 0;
    };
    const isLight = () => document.documentElement.dataset.theme === 'light';
    let needsFrame = true;
    theme(isLight());
    const watcher = new MutationObserver(() => {
      theme(isLight());
      needsFrame = true;
    });
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const resize = () => {
      const w = element.clientWidth;
      const h = element.clientHeight;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      probeUniforms.uScale.value =
        (h * renderer.getPixelRatio()) / (2 * Math.tan((40 / 2) * (Math.PI / 180)));
      lens.uniforms.uRes.value.set(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
      needsFrame = true;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);

    const positionCurve = new THREE.CatmullRomCurve3(
      PATH.position.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      'centripetal',
    );
    const targetCurve = new THREE.CatmullRomCurve3(
      PATH.target.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      'centripetal',
    );
    const eye = new THREE.Vector3();
    const focus = new THREE.Vector3();
    const smooth = { cam: state.cam };
    const place = (time: number) => {
      smooth.cam += (state.cam - smooth.cam) * (reduced ? 1 : 0.06);
      const u = Math.min(Math.max(smooth.cam, 0), 1);
      positionCurve.getPointAt(u, eye);
      targetCurve.getPointAt(u, focus);
      camera.position.copy(eye);
      camera.lookAt(focus);
      const fov = 40 - 6 * Math.sin(u * Math.PI);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
        probeUniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((fov / 2) * (Math.PI / 180)));
      }
    };

    let visible = true;
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(element);
    const clock = new THREE.Clock();
    const frame = () => {
      if (reduced ? !needsFrame : !visible) return;
      needsFrame = false;
      const time = clock.getElapsedTime();
      shared.uTime.value = time;
      lens.uniforms.uTime.value = time;
      host.current && (host.current.style.opacity = String(state.dim));
      shared.uMistake.value = state.mistake;
      (terrain.material as THREE.ShaderMaterial).uniforms.uReveal.value = state.reveal;
      beliefUniforms.uBelief.value = state.belief;
      beliefUniforms.uWarn.value = state.warn;
      probeUniforms.uCount.value = state.probes / 1.0;
      const bestShown = state.probes > bestIndex + 1;
      best.visible = halo.visible = bestShown;
      halo.scale.setScalar((1 + 0.22 * Math.sin(time * 2.6)) * (bestShown ? 1 : 0));
      place(time);
      composer.render();
    };
    gsap.ticker.add(frame);

    const unsubscribe = onSceneChange(() => (needsFrame = true));
    let intro: gsap.core.Tween | undefined;
    if (reduced) {
      state.reveal = 1;
      notifyScene();
    } else if (state.reveal < 1) {
      intro = gsap.to(state, { reveal: 1, duration: 3.6, ease: 'power2.out', delay: 0.2 });
    }

    return () => {
      gsap.ticker.remove(frame);
      unsubscribe();
      intro?.kill();
      observer.disconnect();
      watcher.disconnect();
      io.disconnect();
      [geometry, landing, beamGeometry, dustGeometry, sky.geometry, mist.geometry].forEach((g) =>
        g.dispose(),
      );
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="landscape" aria-hidden="true" />;
}
