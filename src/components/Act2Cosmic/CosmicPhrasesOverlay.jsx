/**
 * Superposición poética del Acto 2:
 * - Durante la salida de la Tierra: muestra el encabezado de transición cósmica.
 * - A lo largo del camino de aurora boreal (auroraProgress: 0 -> 1):
 *   aparece y desvanece suavemente cada frase romántica de `storyData.cosmicPhrases`.
 */
export default function CosmicPhrasesOverlay({
  transitionCopy,
  phrases,
  transitionProgress,
  auroraProgress,
  ringMorphProgress,
}) {
  // Visibilidad del título de despegue al espacio (pico alrededor de transitionProgress = 0.55)
  const transitionOpacity =
    transitionProgress > 0.12 && transitionProgress < 0.96 && auroraProgress < 0.1
      ? Math.sin(
          Math.min(1, Math.max(0, (transitionProgress - 0.12) / 0.84)) * Math.PI
        )
      : 0;

  // Cálculo de visibilidad individual por frase a lo largo del camino (auroraProgress 0.05 -> 0.92)
  const count = phrases.length;
  const startWindow = 0.05;
  const endWindow = 0.92;
  const span = (endWindow - startWindow) / Math.max(1, count);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center px-5">
      {/* Encabezado de transición al alejarse de la Tierra */}
      {transitionOpacity > 0.01 && (
        <div
          className="absolute inset-x-0 top-[20%] flex flex-col items-center px-6 text-center transition-transform duration-150"
          style={{
            opacity: transitionOpacity,
            transform: `translateY(${(1 - transitionOpacity) * 18}px)`,
          }}
        >
          <span className="mb-2.5 text-[11px] uppercase tracking-[0.28em] text-[#5eead4]/90">
            {transitionCopy.eyebrow}
          </span>
          <h2 className="font-serif-display max-w-xs text-[31px] sm:text-[38px] font-medium leading-[1.12] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)]">
            {transitionCopy.title}
          </h2>
          <p className="mt-3 text-xs tracking-[0.2em] uppercase text-blue-100/60">
            {transitionCopy.subtitle}
          </p>
        </div>
      )}

      {/* Frases flotantes sincronizadas con el scroll sobre la aurora boreal */}
      {ringMorphProgress < 0.35 &&
        phrases.map((phrase, idx) => {
          const segStart = startWindow + idx * span;
          const segEnd = segStart + span;
          const local = (auroraProgress - segStart) / span;

          if (local <= 0 || local >= 1) return null;

          // Curva suave: aparece rápido, se sostiene legible y se desvanece delicadamente
          let alpha = 0;
          if (local < 0.24) {
            alpha = local / 0.24;
          } else if (local < 0.76) {
            alpha = 1;
          } else {
            alpha = (1 - local) / 0.24;
          }
          alpha = Math.max(0, Math.min(1, alpha)) * (1 - ringMorphProgress * 2.5);
          if (alpha <= 0.01) return null;

          const yShift = (0.5 - local) * 34;

          // Posicionamiento elegante a los lados del camino respetando pantallas móviles estrechas
          let alignmentClasses = 'items-center text-center mx-auto';
          let verticalPos = 'top-[22%] sm:top-[24%]';

          if (phrase.align === 'left') {
            alignmentClasses = 'items-start text-left mr-auto ml-1 sm:ml-8';
            verticalPos = 'top-[20%] sm:top-[25%]';
          } else if (phrase.align === 'right') {
            alignmentClasses = 'items-end text-right ml-auto mr-1 sm:mr-8';
            verticalPos = 'top-[26%] sm:top-[28%]';
          }

          return (
            <div
              key={phrase.id}
              className={`absolute inset-x-5 ${verticalPos} flex flex-col max-w-[330px] sm:max-w-[410px] ${alignmentClasses}`}
              style={{
                opacity: alpha,
                transform: `translate3d(0, ${yShift}px, 0) scale(${0.96 + alpha * 0.04})`,
              }}
            >
              <div className="rounded-3xl bg-[#05070e]/35 px-5 py-4 backdrop-blur-md border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
                <p className="font-serif-display text-[26px] sm:text-[32px] font-medium leading-[1.18] text-white">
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
