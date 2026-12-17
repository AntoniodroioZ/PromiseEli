import { useEffect, useState } from 'react';
import { Calendar, Expand, MapPin, Sparkles, X } from 'lucide-react';

function formatCoord([lng, lat]) {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'O';
  return `${Math.abs(lat).toFixed(4)}° ${latDir} · ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

export default function MilestoneCard({
  stop,
  index,
  total,
  photo,
  visible,
  dimAmount = 0,
}) {
  const [imgError, setImgError] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
    setLightboxOpen(false);
  }, [stop?.id, photo?.thumb]);

  if (!stop) return null;

  const hasPhoto = Boolean(photo?.thumb) && !imgError;
  const opacity = visible ? Math.max(0, 1 - dimAmount) : 0;
  const translateY = visible ? dimAmount * 36 : 28;

  return (
    <>
      <div
        className="fixed inset-x-0 bottom-[74px] sm:bottom-[86px] z-30 flex justify-center px-4 transition-all duration-500 ease-out"
        style={{
          opacity,
          transform: `translateY(${translateY}px)`,
          pointerEvents: opacity > 0.25 ? 'auto' : 'none',
        }}
      >
        <article
          key={stop.id}
          className="glass-card relative w-full max-w-[420px] overflow-hidden rounded-3xl p-3.5 sm:p-4"
        >
          {/* Halo sutil con el color acento de la parada */}
          <div
            className="pointer-events-none absolute -top-16 -right-12 h-36 w-36 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: stop.accent || '#60a5fa' }}
          />

          {/* Área de foto (Cloudinary o Placeholder Cósmico) */}
          <div className="relative mb-3 overflow-hidden rounded-2xl border border-white/10 bg-[#070b18]">
            {hasPhoto ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="group relative block w-full aspect-[16/9] max-h-[175px] sm:max-h-[195px] overflow-hidden focus:outline-none"
                aria-label="Ver fotografía completa"
              >
                <img
                  src={photo.thumb}
                  alt={stop.title}
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#05070e]/70 via-transparent to-transparent" />
                <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/80 backdrop-blur-md border border-white/15">
                  <Expand className="h-3.5 w-3.5" />
                </span>
              </button>
            ) : (
              <div className="relative flex aspect-[16/8.2] max-h-[145px] w-full flex-col items-center justify-center overflow-hidden px-4 text-center">
                {/* Fondo constelación minimalista */}
                <div
                  className="absolute inset-0 opacity-75"
                  style={{
                    background: `radial-gradient(circle at 25% 25%, ${stop.accent || '#60a5fa'}2e 0%, transparent 55%), radial-gradient(circle at 80% 75%, rgba(245, 215, 150, 0.16) 0%, transparent 50%), linear-gradient(160deg, #0b1228 0%, #060913 100%)`,
                  }}
                />
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
                  viewBox="0 0 320 150"
                  fill="none"
                >
                  <path
                    d="M36 112 L94 64 L164 82 L228 38 L286 72"
                    stroke="url(#constellationGrad)"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  {[
                    [36, 112],
                    [94, 64],
                    [164, 82],
                    [228, 38],
                    [286, 72],
                  ].map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r={i === 3 ? 3 : 2} fill="#f5d796" />
                  ))}
                  <defs>
                    <linearGradient id="constellationGrad" x1="36" y1="112" x2="286" y2="72">
                      <stop stopColor="#5eead4" />
                      <stop offset="0.55" stopColor="#a78bfa" />
                      <stop offset="1" stopColor="#f5d796" />
                    </linearGradient>
                  </defs>
                </svg>

                <div className="relative z-10 flex flex-col items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.2em] text-[#f5d796]/90">
                    <Sparkles className="h-3 w-3" />
                    Recuerdo {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                  </span>
                  <p className="text-[11px] font-light tracking-wider text-blue-100/60">
                    {formatCoord(stop.coordinates)}
                  </p>
                </div>
              </div>
            )}

            {/* Etiqueta de ubicación flotante */}
            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-[#05070e]/72 px-2.5 py-1 text-[11px] font-medium text-blue-100/95 backdrop-blur-md border border-white/10">
                <MapPin className="h-3 w-3 shrink-0 text-[#f5d796]" />
                <span className="truncate">{stop.location}</span>
              </span>
            </div>
          </div>

          {/* Metadatos y texto del logro */}
          <div className="space-y-1.5 px-1">
            <div className="flex items-center justify-between text-[11px] text-blue-200/70">
              <span className="inline-flex items-center gap-1.5 tracking-wide">
                <Calendar className="h-3 w-3 text-[#93c5fd]" />
                {stop.date}
              </span>
              <span className="font-mono text-[10px] tracking-widest text-[#f5d796]/80">
                {String(index + 1).padStart(2, '0')} · {String(total).padStart(2, '0')}
              </span>
            </div>

            <h2 className="font-serif-display text-[23px] sm:text-[26px] font-medium leading-[1.12] text-white">
              {stop.title}
            </h2>

            <p className="text-[13px] sm:text-[13.5px] font-light leading-relaxed text-blue-100/80">
              {stop.description}
            </p>
          </div>
        </article>
      </div>

      {/* Lightbox para ver foto de Cloudinary en alta calidad */}
      {lightboxOpen && hasPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-md"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
            aria-label="Cerrar foto"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={photo.full || photo.thumb}
            alt={stop.title}
            className="max-h-[82dvh] max-w-full rounded-2xl border border-white/15 object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
