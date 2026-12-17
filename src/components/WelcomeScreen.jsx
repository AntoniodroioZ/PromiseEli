import { useState } from 'react';
import { Music, Sparkles, VolumeX } from 'lucide-react';

export default function WelcomeScreen({
  welcome,
  isReady,
  onStart,
}) {
  const [enableMusic, setEnableMusic] = useState(true);
  const [isLeaving, setIsLeaving] = useState(false);

  const handleStart = () => {
    if (isLeaving) return;
    setIsLeaving(true);
    onStart(enableMusic);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ${
        isLeaving ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 35%, rgba(22, 36, 78, 0.45) 0%, rgba(5, 7, 14, 0.88) 65%, rgba(5, 7, 14, 0.96) 100%)',
      }}
    >
      {/* Halo decorativo superior */}
      <div className="pointer-events-none absolute top-[18%] h-56 w-56 rounded-full bg-[#60a5fa]/15 blur-[85px]" />
      <div className="pointer-events-none absolute bottom-[22%] h-52 w-52 rounded-full bg-[#a78bfa]/15 blur-[85px]" />

      <div className="relative z-10 flex max-w-sm flex-col items-center">
        {/* Eyebrow */}
        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.28em] text-[#f5d796]">
          <Sparkles className="h-3.5 w-3.5" />
          {welcome.eyebrow}
        </span>

        {/* Título principal */}
        <h1 className="font-serif-display text-aurora text-[42px] sm:text-[50px] font-medium leading-[1.06] tracking-tight">
          {welcome.title}
        </h1>

        <p className="mt-4 max-w-[310px] text-[14.5px] font-light leading-relaxed text-blue-100/78">
          {welcome.subtitle}
        </p>

        {/* Toggle de música opcional antes de iniciar */}
        <button
          type="button"
          onClick={() => setEnableMusic((prev) => !prev)}
          className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs text-blue-100/80 transition-colors hover:bg-white/[0.08]"
        >
          {enableMusic ? (
            <Music className="h-3.5 w-3.5 text-[#5eead4]" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-blue-200/50" />
          )}
          <span>{enableMusic ? welcome.musicHint : 'Iniciar en silencio'}</span>
        </button>

        {/* Botón Comenzar */}
        <button
          type="button"
          onClick={handleStart}
          className="group relative mt-7 inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full border border-[#f5d796]/45 bg-gradient-to-r from-[#172554]/80 via-[#312e81]/80 to-[#1e1b4b]/80 px-9 py-3.5 text-[15px] font-medium tracking-wide text-white shadow-[0_0_35px_rgba(129,140,248,0.35)] transition-all duration-300 active:scale-95 hover:border-[#f5d796]/80 hover:shadow-[0_0_45px_rgba(245,215,150,0.38)]"
        >
          <span className="relative z-10">{welcome.startButton}</span>
          <Sparkles className="relative z-10 h-4 w-4 text-[#f5d796] transition-transform duration-300 group-hover:rotate-12" />
        </button>

        {/* Estado discreto de preparación de escena */}
        <div className="mt-6 h-5 text-[11px] tracking-widest text-blue-200/50">
          {isReady ? (
            <span className="inline-flex items-center gap-1.5 text-[#99f6e4]/75">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5eead4]" />
              Escena lista
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f5d796]" />
              Preparando estrellas y mapa…
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
