/**
 * Superposición poética del Acto 2:
 * - Durante el despegue de la Tierra (transitionProgress 0.25 -> 0.98):
 *   muestra el encabezado de transición cósmica.
 * - A lo largo del camino de aurora boreal (auroraProgress 0.02 -> 0.98):
 *   aparece y desvanece suavemente cada frase romántica de `storyData.cosmicPhrases`.
 */
export default function CosmicPhrasesOverlay({
  transitionCopy,
  phrases,
  transitionProgress,
  auroraProgress,
  ringMorphProgress,
}) {
  // Visibilidad del título de despegue al espacio (pico en transitionProgress ≈ 0.62)
  const transitionOpacity =
    transitionProgress > 0.22 && transitionProgress < 0.98 && auroraProgress < 0.04
      ? Math.sin(
          Math.min(1, Math.max(0, (transitionProgress - 0.22) / 0.76)) * Math.PI
        )
      : 0;

  // Ventanas limpias para cada frase a lo largo del camino (auroraProgress 0.02 -> 0.98)
  const count = phrases.length;
  const startWindow = 0.02;
  const endWindow = 0.98;
  const span = (endWindow - startWindow) / Math.max(1, count);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-5">
      {/* Encabezado de transición al alejarse de la Tierra */}
      {transitionOpacity > 0.01 && (
        <div
          className="absolute inset-x-0 top-[18%] sm:top-[20%] flex flex-col items-center px-6 text-center"
          style={{
            opacity: transitionOpacity,
            transform: `translate3d(0, ${(1 - transitionOpacity) * 18}px, 0)`,
          }}
        >
          <span className="mb-2.5 text-[11px] uppercase tracking-[0.28em] text-[#5eead4]/90">
            {transitionCopy.eyebrow}
          </span>
          <h2 className="font-serif-display max-w-sm text-[32px] sm:text-[40px] font-medium leading-[1.12] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)]">
            {transitionCopy.title}
          </h2>
          <p className="mt-3 text-xs tracking-[0.2em] uppercase text-blue-100/65">
            {transitionCopy.subtitle}
          </p>
        </div>
      )}

      {/* Frases flotantes sincronizadas con el scroll sobre la aurora boreal */}
      {auroraProgress > 0.01 &&
        ringMorphProgress < 0.25 &&
        phrases.map((phrase, idx) => {
          const segStart = startWindow + idx * span;
          const local = (auroraProgress - segStart) / span;

          if (local <= 0 || local >= 1) return null;

          let alpha = 0;
          if (local < 0.22) {
            alpha = local / 0.22;
          } else if (local < 0.78) {
            alpha = 1;
          } else {
            alpha = (1 - local) / 0.22;
          }
          alpha = Math.max(0, Math.min(1, alpha)) * Math.max(0, 1 - ringMorphProgress * 4);
          if (alpha <= 0.01) return null;

          const yShift = (0.5 - local) * 28;

          let alignmentClasses = 'items-center text-center mx-auto';
          let verticalPos = 'top-[18%] sm:top-[20%]';

          if (phrase.align === 'left') {
            alignmentClasses = 'items-start text-left mr-auto ml-1 sm:ml-10';
            verticalPos = 'top-[16%] sm:top-[20%]';
          } else if (phrase.align === 'right') {
            alignmentClasses = 'items-end text-right ml-auto mr-1 sm:mr-10';
            verticalPos = 'top-[20%] sm:top-[22%]';
          }

          return (
            <div
              key={phrase.id}
              className={`absolute inset-x-5 ${verticalPos} flex flex-col max-w-[340px] sm:max-w-[440px] ${alignmentClasses}`}
              style={{
                opacity: alpha,
                transform: `translate3d(0, ${yShift}px, 0) scale(${0.96 + alpha * 0.04})`,
              }}
            >
              <div className="rounded-3xl bg-[#05070e]/42 px-5 py-4 backdrop-blur-md border border-white/12 shadow-[0_12px_40px_rgba(0,0,0,0.5)]">
                <p className="font-serif-display text-[25px] sm:text-[32px] font-medium leading-[1.18] text-white">
                  “{phrase.text}”
                </p>
                {phrase.subtext && (
                  <p className="mt-2.5 text-[12.5px] sm:text-[13.5px] font-light tracking-wide text-[#bfdbfe]/85">
                    {phrase.subtext}
                  </p>
                )}
              </div>
            </div>
          );
        })}
    </div>
  );
}
