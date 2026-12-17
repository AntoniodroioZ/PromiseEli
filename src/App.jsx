import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import storyData from './data/storyData';
import { useCloudinaryPhotos } from './hooks/useCloudinaryPhotos';
import { cosmicAudio } from './utils/audio';
import WelcomeScreen from './components/WelcomeScreen';
import AudioToggle from './components/AudioToggle';
import FloatingNav from './components/FloatingNav';
import MapGlobeStage from './components/Act1Map/MapGlobeStage';
import MilestoneCard from './components/Act1Map/MilestoneCard';
import ThreeUniverseCanvas from './components/CosmicScene/ThreeUniverseCanvas';
import CosmicPhrasesOverlay from './components/Act2Cosmic/CosmicPhrasesOverlay';
import RingHoldOverlay from './components/Act3Promise/RingHoldOverlay';
import FinalReveal from './components/Act3Promise/FinalReveal';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Longitudes en unidades de viewport (1.0 = 100% de la altura de pantalla)
const STOP_UNIT = 0.85;
const LAST_STOP_HOLD = 0.45; // Respiro en la última parada antes de iniciar el zoom-out
const TRANSITION_UNITS = 2.0; // Zoom-out de la Tierra al espacio profundo
const AURORA_UNITS = 4.8; // Recorrido por el camino de aurora + 4 frases
const RING_UNITS = 1.9; // Convergencia del anillo de estrellas

export default function App() {
  const stops = storyData.stops;
  const phrases = storyData.cosmicPhrases;
  const photosMap = useCloudinaryPhotos(stops, storyData.cloudinary);

  // Altura real del viewport (estable y sincronizada en PC y móvil)
  const [viewportH, setViewportH] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 844
  );

  // Estado de carga y bienvenida
  const [mapReady, setMapReady] = useState(false);
  const [threeReady, setThreeReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  // Estado único y determinista derivado del progreso maestro del scroll
  const [timeline, setTimeline] = useState({
    activeStopIndex: 0,
    zoomOutProgress: 0,
    auroraProgress: 0,
    ringMorphProgress: 0,
  });

  // Estado del Clímax (Acto 3)
  const [promiseAccepted, setPromiseAccepted] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [showFinalReveal, setShowFinalReveal] = useState(false);

  const trackRef = useRef(null);
  const pendingNavStepRef = useRef(null);
  const navTweenRef = useRef(null);

  // Ref de alto rendimiento para que Three.js lea estado a 60fps sin re-renders
  const sceneStateRef = useRef({
    mode: 'welcome',
    earthExit: 0,
    auroraProgress: 0,
    ringMorph: 0,
    holdCharge: 0,
    promiseBurst: 0,
  });

  // Fronteras exactas y sin traslapes de toda la experiencia (en unidades de viewport)
  const layout = useMemo(() => {
    const lastStopCenter = (stops.length - 1) * STOP_UNIT;
    const act1End = lastStopCenter + LAST_STOP_HOLD;
    const transitionEnd = act1End + TRANSITION_UNITS;
    const auroraEnd = transitionEnd + AURORA_UNITS;
    const totalScrollUnits = auroraEnd + RING_UNITS;

    return {
      lastStopCenter,
      act1End,
      transitionEnd,
      auroraEnd,
      totalScrollUnits,
    };
  }, [stops.length]);

  // Actualizar altura real cuando cambia el tamaño de ventana (rotación móvil / resize PC)
  useEffect(() => {
    const onResize = () => {
      setViewportH(window.innerHeight || 844);
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Configurar audio al montar
  useEffect(() => {
    cosmicAudio.configure(storyData.audio);
  }, []);

  // Bloquear scroll únicamente en bienvenida o pantalla final
  useEffect(() => {
    const lock = !started || showFinalReveal;
    document.body.style.overflow = lock ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [started, showFinalReveal]);

  // Función pura y determinista: convierte scrollY en el estado exacto de los 3 actos
  const syncFromScroll = useCallback(
    (scrollYValue) => {
      const vh = Math.max(1, window.innerHeight || viewportH);
      const u = Math.max(0, scrollYValue / vh);

      // 1. Parada activa del Acto 1 (con punto medio exacto entre paradas)
      const rawStop = Math.round(u / STOP_UNIT);
      const activeStopIndex = Math.max(0, Math.min(stops.length - 1, rawStop));

      // 2. Progreso determinista de cada acto (imposible que se desincronicen)
      const zoomOutProgress = clamp01((u - layout.act1End) / TRANSITION_UNITS);
      const auroraProgress = clamp01((u - layout.transitionEnd) / AURORA_UNITS);
      const ringMorphProgress = clamp01((u - layout.auroraEnd) / RING_UNITS);

      // Actualizar ref de Three.js en el mismo frame (cero lag)
      sceneStateRef.current.earthExit =
        auroraProgress > 0 ? 1 : clamp01((zoomOutProgress - 0.36) / 0.64);
      sceneStateRef.current.auroraProgress = auroraProgress;
      sceneStateRef.current.ringMorph = ringMorphProgress;

      setTimeline((prev) => {
        if (
          prev.activeStopIndex === activeStopIndex &&
          Math.abs(prev.zoomOutProgress - zoomOutProgress) < 0.0015 &&
          Math.abs(prev.auroraProgress - auroraProgress) < 0.0015 &&
          Math.abs(prev.ringMorphProgress - ringMorphProgress) < 0.0015
        ) {
          return prev;
        }
        return {
          activeStopIndex,
          zoomOutProgress,
          auroraProgress,
          ringMorphProgress,
        };
      });
    },
    [layout, stops.length, viewportH]
  );

  // Conectar un único ScrollTrigger maestro + escucha nativa de scroll como respaldo inmediato
  useEffect(() => {
    if (!started || !trackRef.current) return undefined;

    const handleNativeScroll = () => {
      syncFromScroll(window.scrollY || window.pageYOffset || 0);
    };

    const trigger = ScrollTrigger.create({
      trigger: trackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: () => {
        syncFromScroll(window.scrollY || window.pageYOffset || 0);
      },
    });

    window.addEventListener('scroll', handleNativeScroll, { passive: true });
    // Sincronizar tras liberar overflow:hidden
    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      handleNativeScroll();
    });

    return () => {
      trigger.kill();
      window.removeEventListener('scroll', handleNativeScroll);
    };
  }, [started, syncFromScroll, viewportH]);

  // Iniciar experiencia desde la pantalla de bienvenida
  const handleStart = useCallback(async (withMusic) => {
    window.scrollTo(0, 0);
    sceneStateRef.current.mode = 'journey';
    sceneStateRef.current.earthExit = 0;
    sceneStateRef.current.auroraProgress = 0;
    sceneStateRef.current.ringMorph = 0;
    setTimeline({
      activeStopIndex: 0,
      zoomOutProgress: 0,
      auroraProgress: 0,
      ringMorphProgress: 0,
    });
    setStarted(true);

    if (withMusic) {
      const ok = await cosmicAudio.play();
      setAudioPlaying(ok);
    }
  }, []);

  const handleToggleAudio = useCallback(async () => {
    const playing = await cosmicAudio.toggle();
    setAudioPlaying(playing);
  }, []);

  // Lista ordenada y sin saltos de todos los destinos navegables con botones / teclado
  const navTargets = useMemo(() => {
    // 1. Las 12 paradas del mapa
    const items = stops.map((stop, idx) => ({
      type: 'stop',
      label: `${String(idx + 1).padStart(2, '0')} / ${String(stops.length).padStart(2, '0')}`,
      nextLabel: idx === stops.length - 1 ? 'Al universo' : 'Siguiente',
      unitY: idx * STOP_UNIT,
    }));

    // 2. Despegue de la Tierra hacia el espacio (¡ya no se lo salta!)
    items.push({
      type: 'transition',
      label: 'Al universo',
      nextLabel: 'Camino de luz',
      unitY: layout.act1End + TRANSITION_UNITS * 0.62,
    });

    // 3. Cada una de las frases sobre el camino de aurora boreal
    const startWindow = 0.02;
    const endWindow = 0.98;
    const span = (endWindow - startWindow) / Math.max(1, phrases.length);

    phrases.forEach((_, pIdx) => {
      const targetAurora = startWindow + (pIdx + 0.5) * span;
      items.push({
        type: 'cosmic',
        label: `Camino ${pIdx + 1} / ${phrases.length}`,
        nextLabel: pIdx === phrases.length - 1 ? 'Ver anillo' : 'Siguiente',
        unitY: layout.transitionEnd + targetAurora * AURORA_UNITS,
      });
    });

    // 4. Clímax: El Anillo de Estrellas (100% formado)
    items.push({
      type: 'ring',
      label: 'La Promesa',
      nextLabel: 'Siguiente',
      unitY: layout.totalScrollUnits,
    });

    return items;
  }, [stops, phrases, layout]);

  // Paso actual calculado por cercanía exacta en la línea de tiempo
  const currentNavStep = useMemo(() => {
    const { activeStopIndex, zoomOutProgress, auroraProgress, ringMorphProgress } = timeline;

    if (ringMorphProgress > 0.4) return navTargets.length - 1;
    if (auroraProgress > 0.01) {
      const pIdx = Math.min(
        phrases.length - 1,
        Math.floor(clamp01((auroraProgress - 0.02) / 0.96) * phrases.length)
      );
      return stops.length + 1 + pIdx;
    }
    if (zoomOutProgress > 0.25) return stops.length;
    return activeStopIndex;
  }, [timeline, stops.length, phrases.length, navTargets.length]);

  // Navegar suavemente a un paso (seguro ante clics rápidos en PC y móvil)
  const scrollToNavIndex = useCallback(
    (targetIdx) => {
      const clamped = Math.max(0, Math.min(navTargets.length - 1, targetIdx));
      const target = navTargets[clamped];
      if (!target) return;

      const vh = Math.max(1, window.innerHeight || viewportH);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      const targetY = Math.min(maxScroll, Math.max(0, Math.round(target.unitY * vh)));

      pendingNavStepRef.current = clamped;
      if (navTweenRef.current) {
        navTweenRef.current.kill();
      }

      const dist = Math.abs((window.scrollY || 0) - targetY);
      const duration = Math.min(1.5, Math.max(0.65, dist / (vh * 1.45)));

      navTweenRef.current = gsap.to(window, {
        scrollTo: { y: targetY, autoKill: true },
        duration,
        ease: 'power2.inOut',
        onUpdate: () => {
          syncFromScroll(window.scrollY || window.pageYOffset || 0);
        },
        onComplete: () => {
          syncFromScroll(targetY);
          pendingNavStepRef.current = null;
          navTweenRef.current = null;
        },
        onInterrupt: () => {
          pendingNavStepRef.current = null;
          navTweenRef.current = null;
        },
      });
    },
    [navTargets, viewportH, syncFromScroll]
  );

  const handleNext = useCallback(() => {
    const baseStep =
      pendingNavStepRef.current !== null ? pendingNavStepRef.current : currentNavStep;
    scrollToNavIndex(baseStep + 1);
  }, [currentNavStep, scrollToNavIndex]);

  const handlePrev = useCallback(() => {
    const baseStep =
      pendingNavStepRef.current !== null ? pendingNavStepRef.current : currentNavStep;
    scrollToNavIndex(baseStep - 1);
  }, [currentNavStep, scrollToNavIndex]);

  // Atajos de teclado cómodos en PC (flechas arriba/abajo/izquierda/derecha)
  useEffect(() => {
    if (!started || showFinalReveal) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [started, showFinalReveal, handleNext, handlePrev]);

  // Handlers de la interacción de 3 segundos del Anillo
  const handleRingChargeChange = useCallback((charge) => {
    sceneStateRef.current.holdCharge = charge;
  }, []);

  const handlePromiseComplete = useCallback(() => {
    setPromiseAccepted(true);
    setFlashActive(true);
    sceneStateRef.current.promiseBurst = 1;
    cosmicAudio.playPromiseChime();

    setTimeout(() => {
      setShowFinalReveal(true);
    }, 420);

    setTimeout(() => {
      setFlashActive(false);
    }, 1100);
  }, []);

  const handleReplay = useCallback(() => {
    if (navTweenRef.current) navTweenRef.current.kill();
    pendingNavStepRef.current = null;

    setShowFinalReveal(false);
    setPromiseAccepted(false);
    setFlashActive(false);
    sceneStateRef.current.holdCharge = 0;
    sceneStateRef.current.promiseBurst = 0;
    sceneStateRef.current.earthExit = 0;
    sceneStateRef.current.auroraProgress = 0;
    sceneStateRef.current.ringMorph = 0;

    setTimeline({
      activeStopIndex: 0,
      zoomOutProgress: 0,
      auroraProgress: 0,
      ringMorphProgress: 0,
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const { activeStopIndex, zoomOutProgress, auroraProgress, ringMorphProgress } = timeline;

  // Crossfade limpio y garantizado entre Acto 1 (MapLibre) y Actos 2-3 (Three.js)
  const mapVisible = started && zoomOutProgress < 0.72 && auroraProgress === 0;
  const mapOpacity = started
    ? zoomOutProgress < 0.36
      ? 1
      : Math.max(0, 1 - (zoomOutProgress - 0.36) / 0.34)
    : 0;

  const threeOpacity = !started
    ? 1
    : auroraProgress > 0 || ringMorphProgress > 0
      ? 1
      : zoomOutProgress < 0.3
        ? 0
        : Math.min(1, (zoomOutProgress - 0.3) / 0.34);

  const threeActive =
    !started || zoomOutProgress > 0.22 || auroraProgress > 0 || ringMorphProgress > 0;

  const showMilestoneCard = started && zoomOutProgress < 0.26 && auroraProgress === 0;
  const showRingHold = started && ringMorphProgress > 0.62;
  const showFloatingNav = started && !showRingHold && !showFinalReveal;

  const activeNavMeta = navTargets[currentNavStep] || navTargets[0];
  const totalTrackHeightPx = Math.round((layout.totalScrollUnits + 1) * viewportH);

  return (
    <div className="relative bg-[#05070e] text-[#f4f7ff]">
      {/* CAPA 1: Mapa Real Oscuro en Modo Globo (Acto 1) */}
      <MapGlobeStage
        stops={stops}
        mapConfig={storyData.mapConfig}
        activeStopIndex={activeStopIndex}
        zoomOutProgress={zoomOutProgress}
        opacity={mapOpacity}
        isVisible={mapVisible}
        onMapReady={() => setMapReady(true)}
        onSelectStop={(idx) => scrollToNavIndex(idx)}
      />

      {/* CAPA 2: Escena 3D WebGL (Bienvenida, Tierra 3D, Aurora Boreal y Anillo de Estrellas) */}
      <ThreeUniverseCanvas
        sceneStateRef={sceneStateRef}
        opacity={threeOpacity}
        active={threeActive}
        onReady={() => setThreeReady(true)}
      />

      {/* Pantalla de Bienvenida */}
      {!started && (
        <WelcomeScreen
          welcome={storyData.welcome}
          isReady={mapReady && threeReady}
          onStart={handleStart}
        />
      )}

      {/* Botón flotante discreto de música */}
      {started && <AudioToggle isPlaying={audioPlaying} onToggle={handleToggleAudio} />}

      {/* Barra discreta de encabezado en Acto 1 */}
      {started && zoomOutProgress < 0.32 && (
        <header className="pointer-events-none fixed left-4 top-[max(16px,env(safe-area-inset-top))] z-30 flex items-center gap-2">
          <div className="glass-pill rounded-full px-3.5 py-1.5 text-[11px] font-medium tracking-[0.18em] uppercase text-blue-100/85">
            Para <span className="text-[#f5d796]">{storyData.recipientName}</span>
          </div>
        </header>
      )}

      {/* Tarjeta Glassmorphism de la parada actual (Acto 1) */}
      <MilestoneCard
        stop={stops[activeStopIndex]}
        index={activeStopIndex}
        total={stops.length}
        photo={photosMap[stops[activeStopIndex]?.id]}
        visible={showMilestoneCard}
        dimAmount={Math.min(1, zoomOutProgress * 4.2)}
      />

      {/* Superposición de frases cósmicas (Transición + Acto 2) */}
      {started && !showFinalReveal && (
        <CosmicPhrasesOverlay
          transitionCopy={storyData.cosmicTransition}
          phrases={phrases}
          transitionProgress={zoomOutProgress}
          auroraProgress={auroraProgress}
          ringMorphProgress={ringMorphProgress}
        />
      )}

      {/* Interacción del Anillo de Estrellas (Acto 3) */}
      <RingHoldOverlay
        config={storyData.ringStage}
        visible={showRingHold}
        accepted={promiseAccepted}
        onBack={handlePrev}
        onChargeChange={handleRingChargeChange}
        onComplete={handlePromiseComplete}
      />

      {/* Navegación flotante Anterior / Siguiente */}
      <FloatingNav
        visible={showFloatingNav}
        label={activeNavMeta?.label || ''}
        canPrev={currentNavStep > 0}
        canNext={currentNavStep < navTargets.length - 1}
        nextLabel={activeNavMeta?.nextLabel || 'Siguiente'}
        onPrev={handlePrev}
        onNext={handleNext}
        showScrollHint={currentNavStep === 0 && zoomOutProgress < 0.05}
      />

      {/* Revelación Final: Promesa Oficial + Contador + "Ahora abre el sobre" */}
      <FinalReveal
        finalPromise={storyData.finalPromise}
        relationshipStartDate={storyData.relationshipStartDate}
        visible={showFinalReveal}
        flashActive={flashActive}
        onReplay={handleReplay}
      />

      {/* PISTA DE SCROLL MAESTRA UNIFICADA (100% libre para wheel en PC y swipe en móvil) */}
      <main
        ref={trackRef}
        className="relative z-0 w-full"
        style={{ height: `${totalTrackHeightPx}px` }}
        aria-label="Recorrido interactivo"
      />
    </div>
  );
}
