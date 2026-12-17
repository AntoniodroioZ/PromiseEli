import { Volume2, VolumeX } from 'lucide-react';

export default function AudioToggle({ isPlaying, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isPlaying ? 'Silenciar música' : 'Activar música'}
      className="glass-pill fixed right-4 top-[max(14px,env(safe-area-inset-top))] z-50 flex h-10 w-10 items-center justify-center rounded-full text-blue-100/85 transition-transform active:scale-90 hover:text-white"
    >
      {isPlaying ? (
        <Volume2 className="h-4 w-4 text-[#5eead4]" />
      ) : (
        <VolumeX className="h-4 w-4 text-blue-200/55" />
      )}
    </button>
  );
}
