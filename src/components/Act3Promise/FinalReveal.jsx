import { useEffect, useState } from 'react';
import { Heart, RotateCcw, Sparkles } from 'lucide-react';

function calculateElapsed(startDateStr) {
  const start = new Date(startDateStr).getTime();
  const now = Date.now();
  const diffMs = Math.max(0, now - (Number.isNaN(start) ? now : start));

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}

export default function FinalReveal({
  finalPromise,
  relationshipStartDate,
  visible,
  flashActive,
  onReplay,
}) {
  const [elapsed, setElapsed] = useState(() => calculateElapsed(relationshipStartDate));

  useEffect(() => {
    if (!visible) return undefined;
    setElapsed(calculateElapsed(relationshipStartDate));
    const timer = setInterval(() => {
      setElapsed(calculateElapsed(relationshipStartDate));
    }, 1000);
    return () => clearInterval(timer);
  }, [visible, relationshipStartDate]);

  return (
    <>
      {/* Destello suave de luz estelar al completar los 3 segundos */}
      <div
        className="pointer-events-none fixed inset-0 z-50 transition-opacity duration-1000"
        style={{
          opacity: flashActive ? 1 : 0,
          background:
            'radial-gradient(circle at 50% 48%, rgba(255,252,240,0.96) 0%, rgba(245,215,150,0.65) 38%, rgba(129,140,248,0.28) 72%, rgba(5,7,14,0) 100%)',
        }}
      />

      {/* Pantalla Final: Promesa Oficial */}
      <div
        className={`fixed inset-0 z-40 flex items-center justify-center overflow-y-auto px-4 py-8 transition-all duration-1000 ${
          visible
            ? 'opacity-100 scale-100 pointer-events-auto'
            : 'opacity-0 scale-95 pointer-events-none'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(30, 41, 82, 0.36) 0%, rgba(5, 7, 14, 0.82) 70%)',
        }}
      >
        <div className="glass-card relative my-auto w-full max-w-[430px] overflow-hidden rounded-[30px] px-6 py-7 sm:px-8 sm:py-8 text-center">
          {/* Brillos sutiles en esquinas */}
          <div className="pointer-events-none absolute -top-20 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full bg-[#f5d796]/18 blur-[65px]" />
          <div className="pointer-events-none absolute -bottom-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-[#818cf8]/18 blur-[65px]" />

          {/* Insignia Promesa Oficial */}
          <div className="relative z-10 flex flex-col items-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#f5d796]/40 bg-[#f5d796]/10 px-4 py-1 text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#f5d796]">
              <Sparkles className="h-3.5 w-3.5" />
              {finalPromise.badge}
            </span>

            <h2 className="font-serif-display mt-4 text-[34px] sm:text-[40px] font-medium leading-tight text-white">
              {finalPromise.heading}
            </h2>

            <div className="my-4 h-px w-20 bg-gradient-to-r from-transparent via-[#f5d796]/60 to-transparent" />

            <p className="text-[14px] sm:text-[14.5px] font-light leading-relaxed text-blue-100/88">
              {finalPromise.message}
            </p>

            {/* Contador en vivo */}
            <div className="mt-6 w-full rounded-2xl border border-white/10 bg-[#05070e]/55 px-3.5 py-4">
              <p className="mb-3 text-[10px] uppercase tracking-[0.24em] text-blue-200/65">
                {finalPromise.counterLabel}
              </p>

              <div className="grid grid-cols-4 gap-2">
                {[
                  { value: elapsed.days, label: 'Días' },
                  { value: String(elapsed.hours).padStart(2, '0'), label: 'Horas' },
                  { value: String(elapsed.minutes).padStart(2, '0'), label: 'Min' },
                  { value: String(elapsed.seconds).padStart(2, '0'), label: 'Seg' },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="flex flex-col items-center rounded-xl border border-white/8 bg-white/[0.03] py-2.5"
                  >
                    <span className="font-mono text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#fef3c7]">
                      {unit.value}
                    </span>
                    <span className="mt-0.5 text-[10px] uppercase tracking-wider text-blue-200/55">
                      {unit.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Cierre emotivo en grande: "Ahora abre el sobre" */}
            <div className="mt-7 flex flex-col items-center">
              <p className="font-serif-display text-gold-shimmer text-[34px] sm:text-[40px] font-semibold leading-tight tracking-tight">
                {finalPromise.closingCta}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-light tracking-wider text-blue-100/65">
                <Heart className="h-3.5 w-3.5 fill-[#f5d796]/80 text-[#f5d796]" />
                {finalPromise.closingNote}
              </span>
            </div>

            {/* Botón discreto para volver a recorrer */}
            <button
              type="button"
              onClick={onReplay}
              className="mt-7 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-[11.5px] text-blue-100/70 transition-colors hover:bg-white/[0.09] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {finalPromise.replayLabel}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
