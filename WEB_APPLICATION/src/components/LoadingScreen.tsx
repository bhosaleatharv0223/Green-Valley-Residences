import { useProgress } from '@react-three/drei';

export function LoadingScreen() {
  const { active, progress, item } = useProgress();

  if (!active && progress >= 100) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-navy-950 text-stone-100">
      <div className="w-full max-w-md px-8 text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-champagne-400 mb-3">
          Architectural Virtual Experience
        </p>
        <h1 className="font-serif text-3xl tracking-wide text-stone-50 mb-2">
          GREEN VALLEY RESIDENCES
        </h1>
        <p className="text-sm text-stone-400 mb-8">
          Preparing 3D environment & physics colliders...
        </p>

        <div className="h-1 w-full bg-navy-800 rounded-full overflow-hidden mb-3">
          <div
            className="h-full bg-champagne-400 transition-all duration-300"
            style={{ width: `${Math.min(100, Math.round(progress))}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-stone-400">
          <span className="truncate max-w-[260px]">{item ? item.split('/').pop() : 'Initializing scene'}</span>
          <span>{Math.round(progress)}%</span>
        </div>
      </div>
    </div>
  );
}
