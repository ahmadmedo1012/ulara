/**
 * CardScene — the metal ULARA card, built in code (plan §4.2): a 1.586:1
 * rounded slab (ExtrudeGeometry, bevelled edges) whose two faces are
 * CanvasTextures painted here — Chosen face (ivory stone, gold chip, the
 * «مسار الإتقان» line, a mono student id) and Tour Night face (obsidian
 * metal, bronze star + chip). No external model, no reference asset.
 *
 * Motion: the card leans toward the pointer (lerped), flips face when the
 * hero switches night, and drifts with the first viewport of scroll —
 * one rAF, one will-change surface. Under reduced motion, WebGL failure,
 * or a tiny viewport the component renders nothing and the CSS flat card
 * beneath it is the whole story.
 */
import { useEffect, useRef } from 'react';

type Props = { night: boolean };

const W = 2.6;
const H = W / 1.586;

/* 1024×645 face texture, painted twice (ivory Chosen / obsidian Night) */
function paintFace(night: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 645;
  const g = c.getContext('2d');
  if (!g) return c;

  if (night) {
    const grad = g.createLinearGradient(0, 0, 0, 645);
    grad.addColorStop(0, '#0a182e');
    grad.addColorStop(0.55, '#040b1a');
    grad.addColorStop(1, '#071a32');
    g.fillStyle = grad;
  } else {
    const grad = g.createLinearGradient(0, 0, 0, 645);
    grad.addColorStop(0, '#eae6df');
    grad.addColorStop(0.6, '#e2dcd1');
    grad.addColorStop(1, '#ded8ce');
    g.fillStyle = grad;
  }
  g.fillRect(0, 0, 1024, 645);

  /* the fine longitudinal brush of the metal face (night) or the faint
     laid-paper grain (day) */
  g.globalAlpha = night ? 0.14 : 0.06;
  for (let y = 0; y < 645; y += 3) {
    g.fillStyle = night ? (y % 6 ? '#ffffff' : '#000000') : (y % 6 ? '#ffffff' : '#9a927f');
    g.fillRect(0, y, 1024, 1);
  }
  g.globalAlpha = 1;

  /* the gold chip */
  const chipX = night ? 84 : 84;
  const chipY = 452;
  g.fillStyle = night ? '#ddb383' : '#c9a46b';
  g.beginPath();
  g.roundRect(chipX, chipY, 118, 88, 10);
  g.fill();
  g.strokeStyle = night ? 'rgba(2,10,29,.55)' : 'rgba(110,78,46,.55)';
  g.lineWidth = 3;
  for (let i = 1; i < 3; i += 1) {
    g.beginPath();
    g.moveTo(chipX + i * 30, chipY);
    g.lineTo(chipX + i * 30, chipY + 88);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(chipX, chipY + 44);
  g.lineTo(chipX + 118, chipY + 44);
  g.stroke();

  /* the wordmark + the brand star */
  g.fillStyle = night ? '#ddb383' : '#161e2e';
  g.font = '500 64px "IBM Plex Sans Arabic", sans-serif';
  g.textAlign = 'right';
  g.fillText('أُلارا', 950, 130);
  g.font = '400 30px "IBM Plex Sans Arabic", sans-serif';
  g.fillStyle = night ? 'rgba(248,243,239,.85)' : 'rgba(22,30,46,.78)';
  g.fillText('بطاقة مسار الإتقان', 950, 186);

  /* the mastery line + the mono id */
  g.textAlign = 'left';
  g.font = '400 34px "IBM Plex Sans Arabic", sans-serif';
  g.fillStyle = night ? '#f8f3ef' : '#292725';
  g.fillText('مسار الإتقان · التأسيس إلى التخرّج', 84, 190);
  g.font = '400 24px "Geist Mono", monospace';
  g.fillStyle = night ? 'rgba(221,179,131,.9)' : 'rgba(110,78,46,.9)';
  g.fillText('1445 · ULARA · STUDENT OS', 84, 420);

  /* the corner star (the brand mark's geometry, simplified) */
  const star = (x: number, y: number, r: number) => {
    g.save();
    g.translate(x, y);
    g.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI / 4) * i - Math.PI / 2;
      const rr = i % 2 ? r * 0.42 : r;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fillStyle = night ? '#ddb383' : '#ad835d';
    g.fill();
    g.restore();
  };
  star(946, 520, 34);
  g.font = '400 22px "IBM Plex Sans Arabic", sans-serif';
  g.fillStyle = night ? 'rgba(248,243,239,.6)' : 'rgba(22,30,46,.55)';
  g.textAlign = 'left';
  g.fillText('نظام تشغيل الجامعة', 84, 590);
  return c;
}

function roundedSlab(THREE: typeof import('three')) {
  const r = 0.11;
  const s = new THREE.Shape();
  const x = -W / 2;
  const y = -H / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + W - r, y);
  s.quadraticCurveTo(x + W, y, x + W, y + r);
  s.lineTo(x + W, y + H - r);
  s.quadraticCurveTo(x + W, y + H, x + W - r, y + H);
  s.lineTo(x + r, y + H);
  s.quadraticCurveTo(x, y + H, x, y + H - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

export default function CardScene({ night }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef(night);
  nightRef.current = night;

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
        return; /* the CSS flat card beneath is the fallback */
      }
      if (disposed || !hostRef.current) return;
      const mount = hostRef.current;

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(mount.clientWidth || 520, mount.clientHeight || 330);
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, (mount.clientWidth || 520) / (mount.clientHeight || 330), 0.1, 100);
      camera.position.set(0, 0, 6.2);

      /* studio light: one key, one fill, and a soft room for the metal */
      const key = new THREE.DirectionalLight(0xfff3e0, 2.4);
      key.position.set(-3, 4, 5);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0x9fb4d8, 1.1);
      fill.position.set(4, -2, 3);
      scene.add(fill);
      const ambient = new THREE.AmbientLight(0xffffff, 0.55);
      scene.add(ambient);

      const geo = roundedSlab(THREE);
      const frontTex = new THREE.CanvasTexture(paintFace(false));
      const backTex = new THREE.CanvasTexture(paintFace(true));
      frontTex.colorSpace = THREE.SRGBColorSpace;
      backTex.colorSpace = THREE.SRGBColorSpace;
      frontTex.anisotropy = 4;
      backTex.anisotropy = 4;

      const matFront = new THREE.MeshPhysicalMaterial({
        map: frontTex,
        metalness: 0.35,
        roughness: 0.38,
        clearcoat: 0.6,
        clearcoatRoughness: 0.3,
      });
      const matBack = new THREE.MeshPhysicalMaterial({
        map: backTex,
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.4,
        clearcoatRoughness: 0.25,
      });
      const matEdge = new THREE.MeshPhysicalMaterial({
        color: nightRef.current ? 0x0a1626 : 0xcfc8ba,
        metalness: 0.7,
        roughness: 0.35,
      });
      /* ExtrudeGeometry material order: [walls, front cap, back cap] */
      const card = new THREE.Mesh(geo, [matEdge, matFront, matBack]);
      card.rotation.x = 0.16;
      scene.add(card);

      let raf = 0;
      const target = { x: 0.16, y: 0 };
      const cur = { x: 0.16, y: 0 };
      let flip = nightRef.current ? Math.PI : 0;
      let flipTarget = flip;

      const onMove = (e: PointerEvent) => {
        const r = mount.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        target.y = px * 0.55;
        target.x = 0.16 + py * 0.4;
      };
      const onLeave = () => {
        target.x = 0.16;
        target.y = 0;
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerleave', onLeave);

      const tick = () => {
        raf = requestAnimationFrame(tick);
        const nightNow = nightRef.current;
        flipTarget = nightNow ? Math.PI : 0;
        /* the scroll drift: the card settles and rises out of frame as the
           hero scrolls away (first viewport only) */
        const sy = window.scrollY;
        const hero = sy / Math.max(1, window.innerHeight);
        card.position.y = hero * 1.6;
        card.position.z = hero * 2.2;
        /* face swap + pointer lean, both lerped for the silky weight */
        const rotY = flip + target.y;
        flip += (flipTarget - flip) * 0.06;
        cur.x += (target.x - cur.x) * 0.07;
        cur.y += (rotY - cur.y) * 0.07;
        card.rotation.x = cur.x - Math.min(hero * 0.5, 0.5);
        card.rotation.y = cur.y;
        renderer.render(scene, camera);
      };
      tick();

      const onResize = () => {
        if (!mount.clientWidth) return;
        camera.aspect = mount.clientWidth / mount.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(mount.clientWidth, mount.clientHeight);
      };
      const ro = new ResizeObserver(onResize);
      ro.observe(mount);

      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerleave', onLeave);
        ro.disconnect();
        geo.dispose();
        frontTex.dispose();
        backTex.dispose();
        matFront.dispose();
        matBack.dispose();
        matEdge.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return <div ref={hostRef} className="andrew-card-canvas" aria-hidden="true" />;
}
