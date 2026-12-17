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

export default function App() {
  const stops = storyData.stops;
  const photosMap = useCloudinaryPhotos(stops, storyData.cloudinary);

  // Estado de carga y bienvenida
  const [mapReady, setMapReady] = useState(false);
  const [threeReady, setThreeReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);

  // Estado sincronizado con ScrollTrigger
  const [activeStopIndex, setActiveStopIndex] = useState(0);
  const [zoomOutProgress, setZoomOutProgress] = useState(0);
  const [auroraProgress, setAuroraProgress] = useState(0);
  const [ringMorphProgress, setRingMorphProgress] = useState(0);

  // Estado del Clímax (Acto 3)
  const [promiseAccepted, setPromiseAccepted] = useState(false);
  const [flashActive, setFlashActive] = useState(false);
  const [showFinalReveal, setShowFinalReveal] = useState(false);

  // Refs de secciones para ScrollTrigger y navegación con botones
  const stopSectionRefs = useRef([]);
  const transitionSectionRef = useRef(null);
  const auroraSectionRef = useRef(null);
  const ringSectionRef = useRef(null);

  // Ref de alto rendimiento para que Three.js lea estado a 60fps sin re-renders
  const sceneStateRef = useRef({
    mode: 'welcome',
    earthExit: 0,
    auroraProgress: 0,
    ringMorph: 0,
    holdCharge: 0,
    promiseBurst: 0,
  });

  // Configurar audio al montar
  useEffect(() => {
    cosmicAudio.configure(storyData.audio);
  }, []);

  // Bloquear scroll del documento mientras está en la pantalla de bienvenida o en la revelación final
  useEffect(() => {
    const lock = !started || showFinalReveal;
    document.body.style.overflow = lock ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [started, showFinalReveal]);

  // Iniciar experiencia desde la pantalla de bienvenida
  const handleStart = useCallback(async (withMusic) => {
    window.scrollTo(0, 0);
    sceneStateRef.current.mode = 'journey';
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

  // Registrar todos los ScrollTriggers cuando inicia el viaje
  useEffect(() => {
    if (!started) return undefined;

    const ctx = gsap.context(() => {
      // 1. Paradas del Acto 1 (Mapa)
      stops.forEach((_, idx) => {
        const el = stopSectionRefs.current[idx];
        if (!el) return;

        ScrollTrigger.create({
          trigger: el,
          start: 'top 55%',
          end: 'bottom 55%',
          onEnter: () => setActiveStopIndex(idx),
          onEnterBack: () => setActiveStopIndex(idx),
        });
      });

      // 2. Transición Zoom-out Tierra (Acto 1 -> Acto 2)
      if (transitionSectionRef.current) {
        ScrollTrigger.create({
          trigger: transitionSectionRef.current,
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            setZoomOutProgress(p);
            // La Tierra 3D aparece a partir de p=0.45 y se aleja de 0.45 a 1.0
            sceneStateRef.current.earthExit = Math.max(0, (p - 0.42) / 0.58);
          },
        });
      }

      // 3. Acto 2: Vuelo por el camino de Aurora Boreal y frases
      if (auroraSectionRef.current) {
        ScrollTrigger.create({
          trigger: auroraSectionRef.current,
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            setAuroraProgress(p);
            sceneStateRef.current.auroraProgress = p;
          },
        });
      }

      // 4. Acto 3: Convergencia del Anillo de Estrellas
      if (ringSectionRef.current) {
        ScrollTrigger.create({
          trigger: ringSectionRef.current,
          start: 'top bottom',
          end: 'bottom 94%',
          scrub: true,
          onUpdate: (self) => {
            const p = self.progress;
            setRingMorphProgress(p);
            sceneStateRef.current.ringMorph = p;
          },
        });
      }
    });

    ScrollTrigger.refresh();

    return () => {
      ctx.revert();
    };
  }, [started, stops]);

  // Lista ordenada de anclas para los botones flotantes "Anterior" / "Siguiente"
  const navTargets = useMemo(() => {
    const items = stops.map((stop, idx) => ({
      type: 'stop',
      index: idx,
      label: `Parada ${idx + 1} / ${stops.length}`,
      getScrollY: () => {
        const el = stopSectionRefs.current[idx];
        return el ? el.offsetTop + 4 : 0;
      },
    }));

    // Anclas del camino de aurora (una por frase)
    storyData.cosmicPhrases.forEach((_, pIdx) => {
      items.push({
        type: 'cosmic',
        phraseIndex: pIdx,
        label: `Camino de luz`,
        getScrollY: () => {
          const el = auroraSectionRef.current;
          if (!el) return 0;
          const total = storyData.cosmicPhrases.length;
          const frac = (pIdx + 0.5) / total;
          return el.offsetTop - window.innerHeight + el.offsetHeight * (0.08 + frac * 0.82);
        },
      });
    });

    // Ancla final: Anillo de Estrellas
    items.push({
      type: 'ring',
      label: 'La Promesa',
      getScrollY: () => {
        const el = ringSectionRef.current;
        if (!el) return document.documentElement.scrollHeight;
        return el.offsetTop + el.offsetHeight - window.innerHeight;
      },
    });

    return items;
  }, [stops]);

  // Determinar paso actual para los botones flotantes
  const currentNavStep = useMemo(() => {
    if (ringMorphProgress > 0.35) return navTargets.length - 1;
    if (auroraProgress > 0.04) {
      const phraseCount = storyData.cosmicPhrases.length;
      const pIdx = Math.min(
        phraseCount - 1,
        Math.floor(Math.max(0, (auroraProgress - 0.04) / 0.88) * phraseCount)
      );
      return stops.length + pIdx;
    }
    if (zoomOutProgress > 0.45) return stops.length;
    return activeStopIndex;
  }, [activeStopIndex, zoomOutProgress, auroraProgress, ringMorphProgress, stops.length, navTargets.length]);

  const scrollToNavIndex = useCallback(
    (targetIdx) => {
      const clamped = Math.max(0, Math.min(navTargets.length - 1, targetIdx));
      const target = navTargets[clamped];
      if (!target) return;
      const y = Math.max(0, target.getScrollY());
      gsap.to(window, {
        scrollTo: { y, autoKill: true },
        duration: 1.25,
        ease: 'power2.inOut',
      });
    },
    [navTargets]
  );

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
    setShowFinalReveal(false);
    setPromiseAccepted(false);
    setFlashActive(false);
    sceneStateRef.current.holdCharge = 0;
    sceneStateRef.current.promiseBurst = 0;
    sceneStateRef.current.earthExit = 0;
    sceneStateRef.current.auroraProgress = 0;
    sceneStateRef.current.ringMorph = 0;

    setZoomOutProgress(0);
    setAuroraProgress(0);
    setRingMorphProgress(0);
    setActiveStopIndex(0);

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Cálculos de visibilidad y crossfade entre Acto 1 (MapLibre) y Actos 2-3 (Three.js)
  const mapVisible = started && zoomOutProgress < 0.72;
  const mapOpacity = started
    ? zoomOutProgress < 0.38
      ? 1
      : Math.max(0, 1 - (zoomOutProgress - 0.38) / 0.34)
    : 0;

  const threeOpacity = !started
    ? 1
    : zoomOutProgress < 0.32
      ? 0
      : Math.min(1, (zoomOutProgress - 0.32) / 0.34);

  // Pausamos el loop WebGL durante el Acto 1 puro para cuidar batería y 60fps en móvil
  const threeActive = !started || zoomOutProgress > 0.25 || auroraProgress > 0 || ringMorphProgress > 0;

  const showMilestoneCard = started && zoomOutProgress < 0.36;
  const showRingHold = started && ringMorphProgress > 0.58;
  const showFloatingNav = started && !showRingHold && !showFinalReveal;

  const currentNavLabel =
    currentNavStep < stops.length
      ? `${String(currentNavStep + 1).padStart(2, '0')} / ${String(stops.length).padStart(2, '0')}`
      : navTargets[currentNavStep]?.label || 'Camino de luz';

  const nextButtonLabel =
    currentNavStep === stops.length - 1 ? 'Al universo' : 'Siguiente';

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
      {started && zoomOutProgress < 0.4 && (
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
        dimAmount={Math.min(1, zoomOutProgress * 3.2)}
      />

      {/* Superposición de frases cósmicas (Transición + Acto 2) */}
      {started && !showFinalReveal && (
        <CosmicPhrasesOverlay
          transitionCopy={storyData.cosmicTransition}
          phrases={storyData.cosmicPhrases}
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
        onChargeChange={handleRingChargeChange}
        onComplete={handlePromiseComplete}
      />

      {/* Navegación flotante Anterior / Siguiente */}
      <FloatingNav
        visible={showFloatingNav}
        label={currentNavLabel}
        canPrev={currentNavStep > 0}
        canNext={currentNavStep < navTargets.length - 1}
        nextLabel={nextButtonLabel}
        onPrev={() => scrollToNavIndex(currentNavStep - 1)}
        onNext={() => scrollToNavIndex(currentNavStep + 1)}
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

      {/* PISTA DE SCROLL VIRTUAL (impulsa todas las animaciones de ScrollTrigger estilo Apple) */}
      <main
        className="relative z-0 pointer-events-none"
        aria-label="Recorrido interactivo"
      >
        {/* Acto 1: una sección por parada del mapa */}
        {stops.map((stop, idx) => (
          <section
            key={stop.id}
            ref={(el) => {
              stopSectionRefs.current[idx] = el;
            }}
            className="h-[85dvh] w-full"
          />
        ))}

        {/* Transición: Zoom-out de la Tierra al Espacio */}
        <section
          ref={transitionSectionRef}
          className="h-[155dvh] w-full"
        />

        {/* Acto 2: Camino de luz estilo Aurora Boreal + Frases */}
        <section
          ref={auroraSectionRef}
          className="h-[430dvh] w-full"
        />

        {/* Acto 3: Convergencia del Anillo de Estrellas */}
        <section
          ref={ringSectionRef}
          className="h-[185dvh] w-full"
        />
      </main>
    </div>
  );
}
