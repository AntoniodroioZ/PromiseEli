import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Fingerprint, Sparkles } from 'lucide-react';

/**
 * Interacción del Acto 3:
 * - Aparece cuando el anillo de estrellas ha convergido en el centro de la pantalla.
 * - "Mantén presionado para aceptar la promesa" durante 3 segundos (configurable).
 * - Actualiza `onChargeChange(0..1)` en cada frame para acelerar y abrillantar el anillo 3D.
 * - Usa `navigator.vibrate` con fallback seguro para iOS Safari.
 */
export default function RingHoldOverlay({
  config,
  visible,
  accepted,
  onBack,
  onChargeChange,
  onComplete,
}) {
  const durationMs = config?.holdDurationMs || 3000;
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);

  const holdingRef = useRef(false);
  const progressRef = useRef(0);
  const completedRef = useRef(false);
  const rafRef = useRef(0);
  const lastFrameRef = useRef(0);
  const lastVibeBucketRef = useRef(-1);

  const triggerHaptic = (pattern) => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Fallback silencioso para iOS Safari
    }
  };

  useEffect(() => {
    if (!accepted) {
      completedRef.current = false;
    }
  }, [accepted]);

  useEffect(() => {
    const tick = (now) => {
      if (!lastFrameRef.current) lastFrameRef.current = now;
      const dt = Math.min(60, now - lastFrameRef.current);
      lastFrameRef.current = now;

      if (completedRef.current) return;

      if (holdingRef.current) {
        progressRef.current = Math.min(1, progressRef.current + dt / durationMs);

        // Vibración sutil progresiva cada ~20% de avance
        const bucket = Math.floor(progressRef.current * 5);
        if (bucket > lastVibeBucketRef.current && progressRef.current < 1) {
          lastVibeBucketRef.current = bucket;
          triggerHaptic(18 + bucket * 8);
        }

        if (progressRef.current >= 1) {
          completedRef.current = true;
          holdingRef.current = false;
          setIsHolding(false);
          setProgress(1);
          onChargeChange(1);
          triggerHaptic([40, 45, 95]);
          onComplete();
          return;
        }
      } else if (progressRef.current > 0) {
        // Retroceso suave si suelta antes de completar los 3 segundos
        progressRef.current = Math.max(0, progressRef.current - dt / 650);
        lastVibeBucketRef.current = -1;
      }

      setProgress(progressRef.current);
      onChargeChange(progressRef.current);

      if (holdingRef.current || progressRef.current > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = 0;
        lastFrameRef.current = 0;
      }
    };

    if (isHolding && !rafRef.current && !completedRef.current) {
      lastFrameRef.current = performance.now();
      rafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (!holdingRef.current && progressRef.current <= 0 && rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [isHolding, durationMs, onChargeChange, onComplete]);

  // Limpieza al desmontar
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startHold = (e) => {
    if (!visible || accepted || completedRef.current) return;
    e.preventDefault();
    holdingRef.current = true;
    setIsHolding(true);
    triggerHaptic(15);
  };

  const endHold = () => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    setIsHolding(false);
  };

  const show = visible && !accepted;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-between px-6 py-[max(24px,env(safe-area-inset-top))] pb-[max(34px,env(safe-area-inset-bottom))] transition-all duration-700"
      style={{
        opacity: show ? 1 : 0,
      }}
    >
      {/* Botón discreto para volver al camino si el usuario desea retroceder */}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          style={{ pointerEvents: show ? 'auto' : 'none' }}
          className="glass-pill fixed left-4 top-[max(14px,env(safe-area-inset-top))] z-40 inline-flex h-10 items-center gap-1 rounded-full px-3.5 text-xs font-medium text-blue-100/85 transition-transform active:scale-95 hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Volver</span>
        </button>
      )}

      {/* Encabezado superior sutil, dejando libre el centro para el anillo 3D */}
      <div className="mt-8 flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5d796]/25 bg-[#05070e]/45 px-3.5 py-1 text-[10px] uppercase tracking-[0.26em] text-[#f5d796] backdrop-blur-md">
          <Sparkles className="h-3 w-3" />
          {config.eyebrow}
        </span>
        <h2 className="font-serif-display mt-2.5 text-[30px] sm:text-[36px] font-medium text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
          {config.title}
        </h2>
      </div>

      {/* Zona inferior interactiva: Botón circular + halo de carga de 3s */}
      <div className="flex flex-col items-center gap-3.5 text-center">
        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={endHold}
          onPointerLeave={endHold}
          onPointerCancel={endHold}
          onContextMenu={(e) => e.preventDefault()}
          aria-label={config.instruction}
          style={{ pointerEvents: show ? 'auto' : 'none' }}
          className="no-select-touch group relative flex h-[106px] w-[106px] items-center justify-center rounded-full focus:outline-none"
        >
          {/* Halo difuso que crece al presionar */}
          <span
            className="pointer-events-none absolute inset-0 rounded-full transition-all duration-200"
            style={{
              background:
                'radial-gradient(circle, rgba(245,215,150,0.34) 0%, rgba(129,140,248,0.18) 55%, transparent 75%)',
              transform: `scale(${1 + progress * 0.55})`,
              opacity: 0.45 + progress * 0.55,
            }}
          />

          {/* Anillo SVG de progreso (0 -> 3 segundos) */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            viewBox="0 0 100 100"
          >
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="rgba(7, 11, 24, 0.62)"
              stroke="rgba(196, 214, 255, 0.22)"
              strokeWidth="2.5"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="url(#ringHoldGrad)"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
            <defs>
              <linearGradient id="ringHoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e2e8f0" />
                <stop offset="50%" stopColor="#f472b6" />
                <stop offset="100%" stopColor="#f5d796" />
              </linearGradient>
            </defs>
          </svg>

          {/* Núcleo del botón */}
          <span
            className={`relative z-10 flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full border transition-all duration-200 ${
              isHolding
                ? 'scale-95 border-[#f5d796]/80 bg-[#f5d796]/20 shadow-[0_0_28px_rgba(245,215,150,0.5)]'
                : 'border-white/20 bg-white/[0.06] group-hover:border-[#f5d796]/50'
            }`}
          >
            <Fingerprint
              className={`h-7 w-7 transition-colors duration-200 ${
                isHolding ? 'text-[#fef3c7]' : 'text-[#f5d796]'
              }`}
            />
            {progress > 0.02 && (
              <span className="mt-0.5 font-mono text-[10px] font-medium text-[#fef3c7]">
                {Math.round(progress * 100)}%
              </span>
            )}
          </span>
        </button>

        <p className="max-w-[270px] text-[13.5px] font-light tracking-wide text-blue-100/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
          {isHolding ? config.holdingLabel : config.instruction}
        </p>
      </div>
    </div>
  );
}
