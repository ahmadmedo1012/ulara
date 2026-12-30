import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { Icon } from '../../Icon';
import { WORDMARK_AR } from '../../../brand/wordmark.generated';
import { ROUTES } from '../../../lib/routes';
import { useThemeStore } from '../../../stores/theme.store';
import { detectInitialTier, LiveTierMonitor } from './engine/tierDetector';
import { readDeterministicConfig } from './engine/prng';
import { HoldRing } from './engine/hold';
import { InkAttack } from './engine/inkAttack';
import { InkEngineWebGL2 } from './engine/inkEngineWebGL2';
import { InkEngineCanvas2D } from './engine/inkEngineCanvas2D';
import { InkScene } from './engine/inkScene';
import { loadInkTextures } from './engine/textures';
import { readInkPalette } from './engine/palette';
import { pointsToSvgPath } from './engine/spline';
import { InkAudioEngine } from './audio/inkAudio';
import { HeaderMenu } from './chrome/HeaderMenu';
import { WelcomeGate } from './chrome/WelcomeGate';
import { HoldSelectionButton } from './chrome/HoldSelectionButton';
import { EngravedScrollbar } from './chrome/EngravedScrollbar';
import { LoaderView } from './chrome/LoaderView';
import { CHAPTERS, firstChapterOfAct, t2SceneForAct } from './chapters';
import { INKED_PANEL_FRAMES, ROSETTES, STATION_SEALS } from './art/generated-art';
import { BeatPlate } from './art/BeatPlate';
import { BEAT_COUNT, beatArt } from './art/beats';
import { EXPERIENCE_COPY, PHASES, ROLE_CHOICES, STATIONS } from './copy';
import { CollectionDemos } from './CollectionDemos';
import { T0TwinPanel } from './twin/T0Twin';
import { STORY_BEATS, beatsForAct } from './story';
import { ScribeCursor } from './ScribeCursor';
import type { ExperienceAct, ExperienceRole, ExperienceTier, Point2D } from './engine/types';
import '../../../styles/landing/experience.css';

interface ExperienceShellProps {
  onExitToDocument: () => void;
}

/**
 * `?tier=T2|T1|T0` pins the render path. The fidelity harness needs to prove
 * BOTH paths chapter by chapter on one machine; without the pin a headless
 * runner silently lands in T0 and every "T2 verified" claim is fiction.
 */
function readTierOverride(): ExperienceTier | null {
  try {
    const raw = new URLSearchParams(window.location.search).get('tier');
    return raw === 'T2' || raw === 'T1' || raw === 'T0' ? raw : null;
  } catch {
    return null;
  }
}

export default function ExperienceShell({ onExitToDocument }: ExperienceShellProps) {
  const navigate = useNavigate();
  const det = useMemo(() => readDeterministicConfig(), []);
  const themeMode = useThemeStore((s) => s.mode);
  const isDark =
    themeMode === 'dark' ||
    (themeMode === 'system' && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const tierOverride = useMemo(() => readTierOverride(), []);
  const [tier, setTier] = useState<ExperienceTier>(() => tierOverride ?? detectInitialTier());
  const [act, setAct] = useState<ExperienceAct>(0);
  const [chapter, setChapter] = useState(0);
  const [booting, setBooting] = useState(true);
  /* CLS (F-mob-cls): the tier detector can downgrade T2 → T1 → T0 after the
     live monitor has weighed real frames — measured on a software-GL 390
     load: the reveal printed the T2 seat for ~105 ms, then the whole T0
     column re-seated under the visitor (CLS +0.46, the mobile-CLS family).
     The loader therefore holds until the tier has been QUIET — T0 (which
     can never upgrade) or a full quiet window with no flip. */
  const TIER_QUIET_MS = 1200;
  const [tierSettled, setTierSettled] = useState(() => tier === 'T0');
  useEffect(() => {
    if (tierSettled) return undefined;
    if (tier === 'T0') {
      setTierSettled(true);
      return undefined;
    }
    const id = window.setTimeout(() => setTierSettled(true), TIER_QUIET_MS);
    return () => window.clearTimeout(id);
  }, [tier, tierSettled]);
  const [act1Settled, setAct1Settled] = useState(false);
  const [role, setRole] = useState<ExperienceRole>(() => {
    try {
      const saved = sessionStorage.getItem('ulara-exp-role');
      if (saved === 'student' || saved === 'teacher' || saved === 'institution') return saved;
    } catch { /* ignore */ }
    return 'student';
  });
  const [audioOn, setAudioOn] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioPrompted, setAudioPrompted] = useState(false);
  const [drawnPoints, setDrawnPoints] = useState<Point2D[]>([]);
  const [sealedStations, setSealedStations] = useState<Set<number>>(() => new Set());
  const [focusedStation, setFocusedStation] = useState(0);
  const [activePlate, setActivePlate] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [wipeActive, setWipeActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  /** live values the scene reads each frame (no engine rebuild on change) */
  const sceneStateRef = useRef({ role, scrollY: 0, chapter });
  sceneStateRef.current = {
    role,
    chapter,
    scrollY: typeof window === 'undefined' ? 0 : window.scrollY,
  };
  /** frozen-time mode: paints the current chapter's one deterministic frame */
  const renderOnceRef = useRef<(() => void) | null>(null);
  /* one frozen print per chapter: the freeze proof must not depend on how
     many animation ticks arrive before the effect settles */
  const frozenPaintedRef = useRef<number | null>(null);
  const glEngineRef = useRef<InkEngineWebGL2 | null>(null);
  const c2dEngineRef = useRef<InkEngineCanvas2D | null>(null);
  const audioRef = useRef<InkAudioEngine | null>(null);
  const drawingRef = useRef(false);
  const lastDrawPtRef = useRef<Point2D | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  /* A-3: the hold-to-advance retention ring (≥ 450 ms) — its physics live
     in engine/hold.ts; the ink reads the same progress as it fills */
  const advanceRingElRef = useRef<HTMLDivElement | null>(null);
  const holdProgressRef = useRef(0);
  const holdRafRef = useRef(0);
  const holdLastTsRef = useRef(0);
  const holdSuppressUntilRef = useRef(0);
  const advanceRingRef = useRef<HoldRing | null>(null);
  if (advanceRingRef.current === null) advanceRingRef.current = new HoldRing({ holdMs: 450 });
  /* A-3: the ink attack — spring-damped wetness (DOM-free physics in
     engine/inkAttack.ts), one per stroke stream */
  const inkAttackRef = useRef<InkAttack | null>(null);
  if (inkAttackRef.current === null) inkAttackRef.current = new InkAttack();
  const drawTsRef = useRef(0);

  // Audio engine lifecycle (muted by default)
  useEffect(() => {
    const engine = new InkAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  const toggleAudio = useCallback(() => {
    const next = audioRef.current?.toggle() ?? false;
    setAudioOn(next);
    setAudioPrompted(true);
  }, []);

  const finishBoot = useCallback(() => setBooting(false), []);

  const chooseAudio = useCallback((yes: boolean) => {
    setAudioPrompted(true);
    if (yes) {
      const ok = audioRef.current?.enable() ?? false;
      setAudioOn(ok);
    } else {
      audioRef.current?.disable();
      setAudioOn(false);
    }
    setAct(1);
    audioRef.current?.playActTransition(1);
  }, []);

  // Canvas / WebGL2 engine + live tier monitor
  useEffect(() => {
    if (tier === 'T0') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, tier === 'T2' ? 1.5 : 1);
      canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(320, Math.floor(window.innerHeight * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    let glEng: InkEngineWebGL2 | null = null;
    let c2dEng: InkEngineCanvas2D | null = null;
    let sceneEng: InkScene | null = null;

    if (tier === 'T2') {
      try {
        // Acts 0–2 are the engraved character scene; act 3+ is the ink-dye
        // simulation the drawing interactions feed.
        if (act <= 2) {
          sceneEng = new InkScene(canvas, {
            palette: readInkPalette(document.documentElement),
            dpr: Math.min(window.devicePixelRatio || 1, 1.5),
          });
          const scene = sceneEng;
          void loadInkTextures().then((plates) => {
            if (plates.size > 0) scene.attachTextures(plates);
          });
        } else {
          glEng = new InkEngineWebGL2(canvas, window.innerWidth < 768 ? 0.25 : 0.5);
          glEngineRef.current = glEng;
        }
      } catch {
        if (!tierOverride) setTier('T1');
      }
    }
    if (tier === 'T1' || (tier === 'T2' && !glEng && !sceneEng)) {
      try {
        c2dEng = new InkEngineCanvas2D(canvas);
        c2dEngineRef.current = c2dEng;
      } catch {
        if (!tierOverride) setTier('T0');
      }
    }

    const monitor = new LiveTierMonitor(tier, (next) => {
      if (!tierOverride) setTier(next);
    });

    let raf = 0;
    let frames = 0;
    /* A per-chapter proof hook: the running T2 program is demonstrably
       alive for every chapter, not just present in a list. */
    const countFrame = () => {
      frames += 1;
      if (frames % 6 === 1 || det.frozenTimeSec !== null) {
        rootRef.current?.setAttribute('data-scene-frames', String(frames));
      }
    };
    const paint = (now: number) => {
      countFrame();
      const tSec = det.frozenTimeSec !== null ? det.frozenTimeSec : (now - start) / 1000;
      /* the vortex belongs to the DOOR beat only — beat 22 stands before
         the standards board, calm and wide-margined */
      const vortex = act === 5 && sceneStateRef.current.chapter === BEAT_COUNT - 1 ? 0.85 : 0;
      /* a frozen frame is rebuilt from a cleared sheet: the engines smooth
         between calls, so painting twice would otherwise print a slightly
         denser plate than painting once — the freeze proof is byte-identical,
         not merely similar */
      if (det.frozenTimeSec !== null) {
        if (frozenPaintedRef.current === sceneStateRef.current.chapter) return;
        frozenPaintedRef.current = sceneStateRef.current.chapter;
        glEng?.clear();
        c2dEng?.clear();
      }
      if (sceneEng) {
        const live = sceneStateRef.current;
        sceneEng.stepAndRender(tSec, {
          role: live.role,
          act,
          chapter: live.chapter,
          holdProgress: holdProgressRef.current,
          scrollY: Math.min(1, live.scrollY / Math.max(1, document.documentElement.scrollHeight)),
          delta: 0,
          velocity: [0, 0],
          isDark,
        });
      } else if (glEng) {
        /* holding pulls the ink: the dye bleeds a little wider */
        glEng.stepAndRender(tSec, isDark, vortex, (act === 3 ? 1.2 : 0.85) + holdProgressRef.current * 0.3, sceneStateRef.current.chapter);
      } else if (c2dEng) {
        c2dEng.stepAndRender(isDark);
      }
      /* the hook flips only once this frame is actually on the canvas: it is
         the freeze test's proof, so it may never lead the paint */
      rootRef.current?.setAttribute('data-chapter-painted', String(sceneStateRef.current.chapter));
    };
    const start = performance.now();
    const render = (now: number) => {
      monitor.recordFrame(now);
      paint(now);
      if (det.frozenTimeSec === null) {
        raf = requestAnimationFrame(render);
      }
    };
    raf = requestAnimationFrame(render);
    renderOnceRef.current = () => paint(det.frozenTimeSec ?? performance.now());

    return () => {
      cancelAnimationFrame(raf);
      renderOnceRef.current = null;
      window.removeEventListener('resize', resize);
      sceneEng?.dispose();
      glEng?.dispose();
      glEngineRef.current = null;
      c2dEngineRef.current = null;
    };
  }, [tier, isDark, act, det.frozenTimeSec, tierOverride]);

  /* Frozen time is the determinism mode: a chapter change must still paint
     that chapter's frame, so the scene never shows the previous beat. */
  useEffect(() => {
    if (det.frozenTimeSec === null) return;
    renderOnceRef.current?.();
  }, [chapter, det.frozenTimeSec]);

  const advance = useCallback(() => {
    if (act === 1 && !act1Settled) {
      setAct1Settled(true);
      setChapter(4); // «استقرار» — the settled beat of act I
      setAnnouncement('استقرّت الأوراق في مسار واضح');
      return;
    }
    const next = Math.min(5, act + 1) as ExperienceAct;
    setAct(next);
    setChapter(firstChapterOfAct(next).index);
    audioRef.current?.playActTransition(next);
  }, [act, act1Settled]);

  const goBack = useCallback(() => {
    const next = Math.max(0, act - 1) as ExperienceAct;
    setAct(next);
    setChapter(firstChapterOfAct(next).index);
  }, [act]);

  /* ── A-3 hold-to-advance: ring tightens, ink pulls, early release
     springs back (a damped spring, never a snap) ─────────────────── */
  const paintAdvanceRing = useCallback((p: number, held: boolean) => {
    holdProgressRef.current = p;
    const el = advanceRingElRef.current;
    if (!el) return;
    el.dataset.holdState = p > 0 ? (held ? 'holding' : 'spring') : 'idle';
    el.dataset.holdProgress = p.toFixed(3);
    el.style.opacity = p > 0 ? '1' : '0';
    const ring = el.querySelectorAll('circle')[1];
    if (ring) {
      ring.setAttribute('r', String(40 - 8 * p));
      ring.setAttribute('stroke-dashoffset', String(251.3 * (1 - p)));
    }
    el.style.setProperty('--exp-hold-p', p.toFixed(3));
  }, []);

  const runHoldLoop = useCallback(() => {
    cancelAnimationFrame(holdRafRef.current);
    holdLastTsRef.current = 0;
    const tick = (ts: number) => {
      const dt = holdLastTsRef.current === 0 ? 16 : ts - holdLastTsRef.current;
      holdLastTsRef.current = ts;
      const ring = advanceRingRef.current!;
      const { progress, fired } = ring.advance(dt);
      paintAdvanceRing(progress, ring.isHeld);
      if (fired) {
        holdSuppressUntilRef.current = performance.now() + 700;
        ring.release();
        paintAdvanceRing(0, false);
        advance();
        return;
      }
      if (progress > 0.0005 || ring.isHeld) holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  }, [advance, paintAdvanceRing]);

  const startAdvanceHold = useCallback((x: number, y: number) => {
    const ring = advanceRingRef.current!;
    ring.press();
    const el = advanceRingElRef.current;
    if (el) {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    }
    paintAdvanceRing(ring.snapshot().progress, true);
    runHoldLoop();
  }, [paintAdvanceRing, runHoldLoop]);

  const releaseAdvanceHold = useCallback(() => {
    advanceRingRef.current!.release();
    runHoldLoop();
  }, [runHoldLoop]);

  useEffect(() => () => {
    cancelAnimationFrame(holdRafRef.current);
  }, []);

  /** jump from the rail or the header menu: the chapter owns its act */
  /* The header equalizer reads the engine's analyser, not a CSS imitation. */
  useEffect(() => {
    if (!audioOn) {
      setAudioLevel(0);
      return undefined;
    }
    const id = window.setInterval(() => setAudioLevel(audioRef.current?.level() ?? 0), 120);
    return () => window.clearInterval(id);
  }, [audioOn]);

  /* The beat seeds its own act state. Without this, every chapter inside an
     act rendered the identical frame: the same role selected, the same empty
     map, the same closed collection. Now the beat decides — the reported
     role, the phase's sealed stations, the beat's own plate — so no two
     chapters can share a frame even though they share a layout. */
  useEffect(() => {
    const beat = STORY_BEATS[chapter];
    if (!beat) return;
    /* the beat seeds the role for a first-time visitor; a role the reader
       chose themselves always wins, and is never overwritten by a chapter */
    if (!sessionStorage.getItem('ulara-exp-role')) setRole(beat.role);
    if (beat.act === 3) {
      const sealedCount = Math.min(STATIONS.length, Math.max(0, (chapter - 10) * 5));
      setSealedStations(new Set(STATIONS.slice(0, sealedCount).map((st) => st.index)));
      setDrawnPoints(STATIONS.slice(0, sealedCount).map((st) => ({ x: st.x, y: st.y, pressure: 0.6 })));
    }
    /* the spread prints this beat's own lead plate; a choice made on an
       earlier chapter must not follow the reader into this one */
    if (beat.act === 4) setActivePlate(null);
  }, [chapter]);

  const goToChapter = useCallback((index: number) => {
    const target = CHAPTERS[index];
    if (!target) return;
    setChapter(index);
    setAct(target.act);
    setAnnouncement(`الفصل ${index + 1} من ${CHAPTERS.length}: ${target.title}`);
  }, []);

  // Keyboard intent parity (RTL: ArrowLeft advances, ArrowRight goes back)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onExitToDocument();
        return;
      }
      if (act === 3) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setFocusedStation((s) => {
            const next = Math.min(19, s + 1);
            const st = STATIONS[next]!;
            setAnnouncement(`المحطة ${next + 1} من 20: ${st.name} — مرحلة ${st.phaseName}`);
            return next;
          });
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setFocusedStation((s) => {
            const prev = Math.max(0, s - 1);
            const st = STATIONS[prev]!;
            setAnnouncement(`المحطة ${prev + 1} من 20: ${st.name} — مرحلة ${st.phaseName}`);
            return prev;
          });
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const st = STATIONS[focusedStation]!;
          setSealedStations((prev) => {
            const next = new Set(prev);
            next.add(focusedStation);
            return next;
          });
          /* keyboard parity: Enter LAYS the ink, exactly like the nib */
          setDrawnPoints((prev) => [...prev.slice(-260), { x: st.x, y: st.y, pressure: 0.65 }]);
          audioRef.current?.playStationPluck(focusedStation);
          setAnnouncement(`خُتمت المحطة ${focusedStation + 1} من 20: ${st.name} — مرحلة ${st.phaseName}`);
          return;
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          const st = STATIONS[focusedStation]!;
          setSealedStations((prev) => {
            const next = new Set(prev);
            next.delete(focusedStation);
            return next;
          });
          /* and Backspace LIFTS it again — ink and seal together */
          setDrawnPoints((prev) => prev.filter((p) => Math.hypot(p.x - st.x, p.y - st.y) >= 42));
          setAnnouncement(`رُفع حبر المحطة ${focusedStation + 1} من 20: ${st.name}`);
          return;
        }
      }

      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowLeft' || e.key === 'PageDown') {
        if (document.activeElement?.tagName === 'BUTTON' || document.activeElement?.tagName === 'A') return;
        e.preventDefault();
        advance();
      } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
        e.preventDefault();
        goBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [act, advance, goBack, focusedStation, onExitToDocument]);

  // Act III idle scribe demo after 4s if visitor has not drawn yet
  useEffect(() => {
    if (act !== 3 || sealedStations.size > 0 || tier === 'T0') return undefined;
    const t = window.setTimeout(() => {
      setDrawnPoints(STATIONS.slice(0, 4).map((s) => ({ x: s.x, y: s.y, pressure: 0.6 })));
      setSealedStations(new Set([0, 1, 2]));
    }, 4000);
    return () => window.clearTimeout(t);
  }, [act, sealedStations.size, tier]);

  // Act III interactive path drawing on SVG map + ink canvas splatting
  const handleMapPointer = useCallback(
    (e: React.PointerEvent<SVGSVGElement>, phase: 'start' | 'move' | 'end') => {
      if (phase === 'end') {
        /* the stroke's ink bleeds out where the pen lifted */
        const last = lastDrawPtRef.current;
        if (last) {
          const bleed = inkAttackRef.current!.liftBleed();
          if (glEngineRef.current) {
            const inkColor: [number, number, number] = isDark ? [0.435, 0.553, 1.0] : [0.118, 0.247, 0.816];
            glEngineRef.current.splat(last, last, inkColor, bleed.radius, bleed.strength);
          } else if (c2dEngineRef.current) {
            c2dEngineRef.current.splat(last, last, isDark ? '#6F8DFF' : '#1E3FD0', bleed.pixelRadius);
          }
        }
        drawingRef.current = false;
        lastDrawPtRef.current = null;
        return;
      }
      const svg = e.currentTarget;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      if (phase === 'start') {
        drawingRef.current = true;
        inkAttackRef.current!.reset();
        drawTsRef.current = 0;
        svg.setPointerCapture?.(e.pointerId);
      } else if (!drawingRef.current) {
        return;
      }

      const events = typeof e.nativeEvent.getCoalescedEvents === 'function' ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
      const newPts: Point2D[] = [];

      for (const ev of events) {
        const nx = (ev.clientX - rect.left) / rect.width;
        const ny = (ev.clientY - rect.top) / rect.height;
        const mapX = nx * 1000;
        const mapY = ny * 500;
        const pressure = ev.pressure > 0 ? ev.pressure : 0.65;
        newPts.push({ x: mapX, y: mapY, pressure });

        // Splat into WebGL2 / Canvas2D at viewport normalized coordinates
        const vx = ev.clientX / window.innerWidth;
        const vy = ev.clientY / window.innerHeight;
        const prev = lastDrawPtRef.current ?? { x: vx, y: vy };
        const dist = Math.hypot(vx - prev.x, vy - prev.y);
        audioRef.current?.modulateStroke(Math.min(1, dist * 25));

        /* ink attack: the wetness target follows speed (slow = wide wet ink,
           fast = thin) and a damped spring eases it — never a snap */
        const nowTs = Number.isFinite(ev.timeStamp) ? ev.timeStamp : performance.now();
        const dtMs = drawTsRef.current === 0 ? 16 : nowTs - drawTsRef.current;
        drawTsRef.current = nowTs;
        const drop = inkAttackRef.current!.sample({ distance: dist, pressure, dtMs });
        if (glEngineRef.current) {
          const inkColor: [number, number, number] = isDark ? [0.435, 0.553, 1.0] : [0.118, 0.247, 0.816];
          glEngineRef.current.splat(prev, { x: vx, y: vy }, inkColor, drop.radius, drop.strength);
        } else if (c2dEngineRef.current) {
          c2dEngineRef.current.splat(prev, { x: vx, y: vy }, isDark ? '#6F8DFF' : '#1E3FD0', drop.pixelRadius);
        }
        lastDrawPtRef.current = { x: vx, y: vy };

        // Hit-test 20 stations
        setSealedStations((prevSet) => {
          let changed = false;
          const nextSet = new Set(prevSet);
          for (const st of STATIONS) {
            if (!nextSet.has(st.index) && Math.hypot(mapX - st.x, mapY - st.y) < 42) {
              nextSet.add(st.index);
              changed = true;
              audioRef.current?.playStationPluck(st.index);
              setAnnouncement(`المحطة ${st.index + 1} من 20: ${st.name} — مرحلة ${st.phaseName}`);
            }
          }
          return changed ? nextSet : prevSet;
        });
      }

      setDrawnPoints((prev) => [...prev.slice(-260), ...newPts]);
    },
    [isDark],
  );

  const selectRole = useCallback((r: ExperienceRole) => {
    setRole(r);
    try {
      sessionStorage.setItem('ulara-exp-role', r);
    } catch { /* ignore */ }
    audioRef.current?.playStationPluck(2);
  }, []);

  const enterPortal = useCallback(
    (dest: string) => {
      setWipeActive(true);
      window.setTimeout(() => navigate(dest), tier === 'T0' ? 0 : 280);
    },
    [navigate, tier],
  );

  const activeRoleMeta = ROLE_CHOICES.find((r) => r.id === role) ?? ROLE_CHOICES[0]!;
  const masteryRatio = sealedStations.size / STATIONS.length;
  const ringCircumference = 2 * Math.PI * 36;

  return (
    <div
      ref={rootRef}
      className={`exp-root ${wipeActive ? 'is-wiping' : ''}`}
      data-tier={tier}
      data-act={act}
      data-chapter={chapter}
      data-tone={beatArt(chapter).tone}
      data-scene={tier === 'T2' ? t2SceneForAct(act) : tier}
      dir="rtl"
      lang="ar"
      onTouchStart={(e) => {
        swipeStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (act === 3 || swipeStartXRef.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - swipeStartXRef.current;
        swipeStartXRef.current = null;
        /* a completed hold already advanced — never double-fire on release */
        if (performance.now() < holdSuppressUntilRef.current) return;
        if (dx > 55) advance(); // RTL: swipe right-to-left or drag rightward advances
        else if (dx < -55) goBack();
      }}
    >
      {tier !== 'T0' && <canvas ref={canvasRef} className="exp-canvas" aria-hidden="true" />}
      <ScribeCursor enabled={tier === 'T2'} />

      {/* A-3 — the retention ring for the hold-to-advance gesture */}
      <div ref={advanceRingElRef} className="exp-advance-ring" data-hold-state="idle" aria-hidden="true">
        <svg viewBox="0 0 100 100" width="100" height="100">
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--gold)" strokeWidth="3" strokeOpacity="0.5" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="var(--accent)" strokeWidth="4" strokeDasharray="251.3" strokeDashoffset="251.3" transform="rotate(-90 50 50)" />
        </svg>
      </div>

      {/* Phase 3 chrome — LoaderView, HeaderMenu RTL, EngravedScrollbar */}
      {booting && <LoaderView onDone={finishBoot} hold={!tierSettled} />}
      <EngravedScrollbar progress={(chapter + 1) / CHAPTERS.length} sceneLuma={isDark ? 0.12 : 0.92} />
      <HeaderMenu
        audioOn={audioOn}
        audioLevel={audioLevel}
        onToggleAudio={toggleAudio}
        onSkip={onExitToDocument}
        skipLabel={EXPERIENCE_COPY.act0.skip}
        chapters={CHAPTERS}
        currentChapter={chapter}
        onChapter={goToChapter}
      />

      {/* Thin gold progress rail */}
      <div className="exp-gold-rail" role="tablist" aria-label="فصول الحكاية">
        {CHAPTERS.map((c) => (
          <button
            key={c.index}
            type="button"
            role="tab"
            aria-selected={chapter === c.index}
            aria-label={`الفصل ${c.index + 1}: ${c.title}`}
            title={c.title}
            className={`exp-rail-dot ${chapter === c.index ? 'is-active' : chapter > c.index ? 'is-done' : ''}`}
            onClick={() => goToChapter(c.index)}
          />
        ))}
      </div>

      {/* Polite screen-reader live region */}
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>

      <main
        id="exp-stage"
        className="exp-stage"
        onPointerDown={(e) => {
          if (act === 3 || tier === 'T0') return;
          const target = e.target as HTMLElement | null;
          if (target?.closest('button, a, input, textarea, select, [role="tab"], [role="application"], .exp-map-svg')) return;
          startAdvanceHold(e.clientX, e.clientY);
        }}
        onPointerUp={releaseAdvanceHold}
        onPointerCancel={releaseAdvanceHold}
        onPointerLeave={releaseAdvanceHold}
      >
        <h1 className="sr-only">أُلارا — تجربة القلم والحبر</h1>

        {/* r397 Part 5 — the printmaking composition of this beat. It owns
            the ground (full-bleed flat field, halftone, carved figure, giant
            cropped type); every control and reading surface sits above it. */}
        <BeatPlate chapter={chapter} recede={act >= 2} />

        {/* the story beat: the T0 twin prints this as its illustrated plate */}
        <div
          className={`exp-chapter-beat exp-hero-frame exp-hero-frame-${chapter}`}
          data-twin={tier === 'T0' ? 'T0' : tier}
        >
          <span className="exp-chapter-index">الفصل {chapter + 1} / {CHAPTERS.length}</span>
          <strong>{CHAPTERS[chapter]!.title}</strong>
          <p>{CHAPTERS[chapter]!.caption}</p>
          {tier === 'T0' && (
            <svg className="exp-twin-panel" viewBox="0 0 1000 620" role="img" aria-label={CHAPTERS[chapter]!.title}>
              <path
                d={INKED_PANEL_FRAMES[CHAPTERS[chapter]!.panel]!}
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          {tier === 'T0' && beatsForAct(act)[0] && (
            <T0TwinPanel
              beat={beatsForAct(act)[0]!}
              panelIndex={CHAPTERS[chapter]!.panel}
              showPicker={act === 3}
            />
          )}
        </div>
        {/* ACT 0 — Opening / Ink gate */}
        {act === 0 && (
          <section className="exp-act exp-act-0" aria-label="البداية">
            <div className="exp-rosette-bg" aria-hidden="true">
              <svg viewBox="0 0 200 200" width="240" height="240">
                <path d={ROSETTES.star12} fill="none" stroke="currentColor" strokeWidth="1" />
                <path d={ROSETTES.octagramInner} fill="none" stroke="currentColor" strokeWidth="0.8" />
              </svg>
            </div>

            <div className="exp-wordmark-hero">
              <svg viewBox="40 -1320 1500 1600" className="exp-calligraphy-svg" role="img" aria-label="أُلارا">
                <path d={WORDMARK_AR.d} className="exp-calligraphy-path" />
              </svg>
            </div>

            <WelcomeGate
              title={EXPERIENCE_COPY.act0.enterHint}
              caption="حبر وورق · نظام تشغيل المؤسسة التعليمية"
              audioPrompt={EXPERIENCE_COPY.act0.audioPrompt}
              audioYes={EXPERIENCE_COPY.act0.audioYes}
              audioNo={EXPERIENCE_COPY.act0.audioNo}
              enterHint={EXPERIENCE_COPY.act0.enterHint}
              audioPrompted={audioPrompted}
              onAudio={chooseAudio}
              onEnter={advance}
              onSkip={onExitToDocument}
              skipLabel={EXPERIENCE_COPY.act0.skip}
            />
          </section>
        )}

        {/* ── THE ACT BODIES ARE PURE INTERACTION ──────────────────────────
            The chapter stamp above is the ONE textual voice of a beat (title,
            caption, feature). An act body never restates it: it carries the
            controls or the interactive artwork only. That is what stops two
            compositions — and two copies of the same sentence — from landing on
            the same frame. */}

        {/* ACT I — the plate is the mess; the act is the way out of it */}
        {act === 1 && beatArt(chapter).archetype !== 'field' && (
          <section className="exp-act exp-act-1 exp-mantra-band" aria-label={CHAPTERS[chapter]!.title}>
            <div className="exp-act-controls">
              <HoldSelectionButton
                label={EXPERIENCE_COPY.act1.holdHint}
                onConfirm={advance}
                onClickStep={advance}
              />
            </div>
          </section>
        )}

        {/* ACT I · FIELD beat — the plate carries the three lines alone */}
        {act === 1 && beatArt(chapter).archetype === 'field' && (
          <section className="exp-act exp-act-1 exp-act-mantra exp-mantra-band" aria-label={CHAPTERS[chapter]!.title}>
            <div className="exp-act-controls">
              <HoldSelectionButton
                label="متابعة الحكاية"
                onConfirm={advance}
                onClickStep={advance}
              />
            </div>
          </section>
        )}

        {/* ACT II — the standing place: three fields, one chosen */}
        {act === 2 && (
          <section className="exp-act exp-act-2" aria-label={CHAPTERS[chapter]!.title}>
            <div className="exp-roles-triptych">
              {ROLE_CHOICES.map((c) => {
                const selected = role === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`exp-role-field tone-${c.tone} ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => selectRole(c.id)}
                  >
                    <span className="exp-role-title">{c.title}</span>
                    <span className="exp-role-sub">{c.subtitle}</span>
                  </button>
                );
              })}
            </div>

            <div className="exp-act-controls">
              <button type="button" className="exp-btn-primary" onClick={advance}>
                ارسم مسارك <Icon icon={ArrowLeft} size={18} />
              </button>
            </div>
          </section>
        )}

        {/* ACT III — the signature interaction IS the artwork */}
        {act === 3 && (
          <section className="exp-act exp-act-3" aria-label={CHAPTERS[chapter]!.title}>
            <div className="exp-act3-top">
              {/* Mastery Ring */}
              <div className="exp-mastery-ring-wrap" aria-label={`نسبة الإتقان ${Math.round(masteryRatio * 100)}%`}>
                <svg viewBox="0 0 88 88" width="88" height="88">
                  <circle cx="44" cy="44" r="36" fill="none" stroke="var(--border)" strokeWidth="4" />
                  <circle
                    cx="44"
                    cy="44"
                    r="36"
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="4.5"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - masteryRatio)}
                    transform="rotate(-90 44 44)"
                  />
                </svg>
                <span className="exp-ring-count">
                  {sealedStations.size}/{STATIONS.length}
                </span>
              </div>
            </div>

            <div className="exp-map-frame">
              <svg
                className="exp-map-svg"
                viewBox="0 0 1000 500"
                onPointerDown={(e) => handleMapPointer(e, 'start')}
                onPointerMove={(e) => handleMapPointer(e, 'move')}
                onPointerUp={(e) => handleMapPointer(e, 'end')}
                onPointerCancel={(e) => handleMapPointer(e, 'end')}
                onDragStart={(e) => e.preventDefault()}
                role="application"
                aria-label="خريطة مسار الإتقان ذات العشرين محطة"
              >
                <path
                  d={pointsToSvgPath(STATIONS.map((s) => ({ x: s.x, y: s.y })))}
                  fill="none"
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                />

                {drawnPoints.length > 1 && (
                  <path
                    d={pointsToSvgPath(drawnPoints)}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {STATIONS.map((st) => {
                  const sealed = sealedStations.has(st.index);
                  const focused = focusedStation === st.index;
                  const seal = STATION_SEALS[st.index]!;
                  return (
                    <g
                      key={st.index}
                      transform={`translate(${st.x - 20}, ${st.y - 20})`}
                      className={`exp-station ${sealed ? 'is-sealed' : ''} ${focused ? 'is-focused' : ''}`}
                      onClick={() => {
                        setFocusedStation(st.index);
                        setSealedStations((prev) => new Set(prev).add(st.index));
                        audioRef.current?.playStationPluck(st.index);
                        setAnnouncement(`المحطة ${st.index + 1} من 20: ${st.name} — مرحلة ${st.phaseName}`);
                      }}
                    >
                      <svg width="40" height="40" viewBox="0 0 64 64">
                        <path
                          d={seal.outer}
                          fill={sealed ? 'var(--gold)' : 'var(--surface)'}
                          fillOpacity={sealed ? 0.24 : 0.9}
                          /* gold stations on the paper ground — the map's own
                             print grammar; the drawn thread stays crimson */
                          stroke="var(--gold)"
                          strokeWidth={focused ? 3 : 1.8}
                        />
                        <path d={seal.inner} fill="none" stroke={sealed ? 'var(--gold-ink)' : 'var(--text-muted)'} strokeWidth="1.2" />
                      </svg>
                      <text x="20" y="54" textAnchor="middle" className="exp-station-label">
                        {st.name}
                      </text>
                    </g>
                  );
                })}

                <text x="935" y="45" className="exp-endpoint-label">
                  {EXPERIENCE_COPY.act3.startLabel}
                </text>
                <text x="65" y="45" className="exp-endpoint-label">
                  {EXPERIENCE_COPY.act3.endLabel}
                </text>
              </svg>

              <div className="exp-phases-bar">
                {PHASES.map((p, i) => (
                  <span key={p} className="exp-phase-chip">
                    {i + 1}. {p}
                  </span>
                ))}
              </div>
            </div>

            {sealedStations.size >= 6 && (
              <div className="exp-bloom-matrix" role="region" aria-label="مصفوفة الإتقان التوضيحية">
                <span className="exp-demo-badge">{EXPERIENCE_COPY.act3.demoLabel}</span>
                <strong>مصفوفة الإتقان الحيّة — مسار {activeRoleMeta.title}</strong>
                <p>اكتمال {sealedStations.size} من 20 محطة يفعّل التتبع المباشر عبر المقرّرات.</p>
              </div>
            )}

            <p className="exp-kb-hint">{EXPERIENCE_COPY.act3.keyboardHint}</p>

            <div className="exp-act-controls">
              <button
                type="button"
                className="exp-btn-ghost"
                onClick={() => {
                  setDrawnPoints([]);
                  setSealedStations(new Set());
                  glEngineRef.current?.clear();
                  c2dEngineRef.current?.clear();
                }}
              >
                <Icon icon={RotateCcw} size={16} /> إعادة الرسم
              </button>
              <button type="button" className="exp-btn-primary" onClick={advance}>
                مجموعة أُلارا <Icon icon={ArrowLeft} size={18} />
              </button>
            </div>
          </section>
        )}

        {/* ACT IV — the collection: real mini-demos are the artwork */}
        {act === 4 && (
          <section className="exp-act exp-act-4" aria-label={CHAPTERS[chapter]!.title}>
            <CollectionDemos chapter={chapter} activePlate={activePlate} onSelectPlate={setActivePlate} />

            <div className="exp-act-controls">
              <button type="button" className="exp-btn-primary" onClick={advance}>
                إلى البوابة <Icon icon={ArrowLeft} size={18} />
              </button>
            </div>
          </section>
        )}

        {/* ACT V — one door, one decision */}
        {act === 5 && (
          <section className="exp-act exp-act-5" aria-label={CHAPTERS[chapter]!.title}>
            <div className={`exp-vortex-portal${beatArt(chapter).mode === 'standards-board' ? ' exp-vortex-portal--standards' : ''}`}>
              <div className="exp-gate-actions">
                <button
                  type="button"
                  className="exp-btn-primary exp-btn-lg"
                  onClick={() => enterPortal(`${ROUTES.authRegister}?role=${role}`)}
                >
                  <Icon icon={Sparkles} size={18} /> {activeRoleMeta.ctaLabel}
                </button>
                <button type="button" className="exp-btn-ghost" onClick={() => enterPortal(ROUTES.auth)}>
                  {EXPERIENCE_COPY.act5.login}
                </button>
                <button type="button" className="exp-btn-ghost" onClick={onExitToDocument}>
                  <Icon icon={ArrowRight} size={16} /> تصفّح الدليل الكامل
                </button>
              </div>
            </div>
          </section>
        )}

      </main>
    </div>
  );
}
