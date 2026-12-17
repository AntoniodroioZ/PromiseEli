import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

export default function FloatingNav({
  visible,
  label,
  canPrev,
  canNext,
  nextLabel = 'Siguiente',
  onPrev,
  onNext,
  showScrollHint = false,
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-40 flex flex-col items-center gap-1.5 px-4 transition-all duration-500"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0px)' : 'translateY(20px)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      {showScrollHint && (
        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.22em] text-blue-100/50 animate-pulse">
          <ChevronDown className="h-3 w-3" />
          Desliza o usa los botones
        </span>
      )}

      <div className="glass-pill flex items-center gap-2 rounded-full px-2 py-1.5">
        <button
          type="button"
          onClick={onPrev}
          disabled={!canPrev}
          aria-label="Anterior"
          className="flex h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-blue-100/90 transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none hover:bg-white/10"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="hidden xs:inline sm:inline">Anterior</span>
        </button>

        <span className="min-w-[108px] text-center text-[11px] font-medium tracking-[0.16em] uppercase text-[#f5d796]/90">
          {label}
        </span>

        <button
          type="button"
          onClick={onNext}
          disabled={!canNext}
          aria-label={nextLabel}
          className="flex h-9 items-center gap-1 rounded-full bg-white/10 px-3.5 text-xs font-medium text-white transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none hover:bg-white/20"
        >
          <span>{nextLabel}</span>
          <ChevronRight className="h-4 w-4 text-[#f5d796]" />
        </button>
      </div>
    </div>
  );
}
