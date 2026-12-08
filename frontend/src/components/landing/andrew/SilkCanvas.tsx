/**
 * SilkCanvas — the card-tiers backdrop (plan §2.3-4 + V5 live ground
 * map): a full-band WebGL layer painting the TAN SATIN the live
 * reference measures on its card-tiers section — the bronze `#ad835d`
 * body with deep sapphire folds riding the wave crests and a sparse
 * drift of dust motes. One plane, one shader, one rAF; paused while
 * offscreen and while the tab is hidden. Under reduced motion the
 * component does not mount and the band's static gradient (tiers.css)
 * is the answer.
 */
import { useEffect, useRef } from 'react';

const FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
varying vec2 vUv;

float wave(vec2 uv, float t) {
  float v = 0.0;
  v += sin(uv.x * 5.0 + t * 0.35 + sin(uv.y * 3.0 + t * 0.22) * 1.6);
  v += sin(uv.y * 7.0 - t * 0.28 + sin(uv.x * 4.0 + t * 0.18) * 1.2) * 0.6;
  v += sin((uv.x + uv.y) * 9.0 + t * 0.5) * 0.25;
  return v;
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  vec3 bronze = vec3(0.678, 0.514, 0.365);
  vec3 sapphire = vec3(0.027, 0.102, 0.196);

  float w = wave(uv, t);
  float band = smoothstep(-1.4, 1.4, w);
  /* V5b: the live reference reads BRIGHT tan satin everywhere — soft
     folds on a bronze body, never a navy field (the floor keeps the
     troughs tan; only the depth creases lean cool) */
  vec3 col = mix(sapphire, bronze, 0.62 + band * 0.30);

  /* the silk sheen riding the crests */
  float sheen = pow(max(0.0, sin(w * 2.0 + uv.y * 3.0 + t * 0.1)), 8.0) * 0.18;
  col += sheen * vec3(1.0, 0.93, 0.82);

  /* the sparse dust motes drifting upward */
  vec2 g = uv * vec2(44.0, 24.0);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float rnd = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
  vec2 drift = vec2(sin(t * 0.3 + rnd * 6.28), cos(t * 0.26 + rnd * 6.28)) * 0.22;
  float m = smoothstep(0.09, 0.0, length(f - drift));
  col += m * step(0.86, rnd) * 0.4 * vec3(1.0, 0.9, 0.75);

  /* the soft depth folds toward the night stay a whisper — the band is
     a light ground now, not a dark separator */
  col = mix(col, vec3(0.008, 0.039, 0.114), smoothstep(0.35, 0.0, uv.y) * 0.10);
  col = mix(col, vec3(0.008, 0.039, 0.114), smoothstep(0.3, 0.0, 1.0 - uv.y) * 0.09);

  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export default function SilkCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let disposed = false;
    let cleanup: (() => void) | undefined;

    (async () => {
      let THREE: typeof import('three');
      try {
        THREE = await import('three');
        const probe = document.createElement('canvas');
        if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
      } catch {
        return;
      }
      if (disposed || !hostRef.current) return;
      const mount = hostRef.current;

      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'low-power' });
      } catch {
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(mount.clientWidth || 1440, mount.clientHeight || 900, false);
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const uniforms = { uTime: { value: 0 } };
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      scene.add(plane);

      let raf = 0;
      let running = false;
      let last = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (!running) return;
        if (now - last > 500) last = now; /* big gaps stay smooth */
        uniforms.uTime.value = now / 1000;
        renderer.render(scene, camera);
        last = now - ((now - last) % 16.7); /* keep the delta sane */
      };

      /* render only while visible: offscreen and hidden tabs stop the clock */
      const io = new IntersectionObserver(
        (entries) => {
          running = entries.some((e) => e.isIntersecting) && !document.hidden;
        },
        { rootMargin: '120px' },
      );
      io.observe(mount);
      const onVis = () => {
        if (document.hidden) running = false;
      };
      document.addEventListener('visibilitychange', onVis);

      const onResize = () => {
        if (!mount.clientWidth) return;
        renderer.setSize(mount.clientWidth, mount.clientHeight, false);
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(mount);

      raf = requestAnimationFrame(tick);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        plane.geometry.dispose();
        mat.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return <div ref={hostRef} className="andrew-silk-canvas" aria-hidden="true" />;
}
