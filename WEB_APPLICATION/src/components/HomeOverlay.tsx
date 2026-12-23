import { SPAWN_PRESETS } from '../config/zones';
import { SpawnPreset } from '../types/property';
import { Floor1ApprovalStatus } from './Floor1PreviewSection';

interface HomeOverlayProps {
  onStartExplore: (preset: SpawnPreset) => void;
  onToggleFullscreen: () => void;
  onOpenFloor1Preview: () => void;
  floor1Status: Floor1ApprovalStatus;
}

export function HomeOverlay({
  onStartExplore,
  onToggleFullscreen,
  onOpenFloor1Preview,
  floor1Status,
}: HomeOverlayProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-b from-navy-950/55 via-navy-950/45 to-navy-950/75 backdrop-blur-[2px] px-6">
      <div className="max-w-2xl w-full bg-navy-900/85 border border-champagne-400/25 rounded-2xl p-8 md:p-12 shadow-2xl text-center">
        <p className="text-xs uppercase tracking-[0.35em] text-champagne-400 mb-3">
          First-Person Property Walkthrough
        </p>
        <h1 className="font-serif text-3xl md:text-5xl tracking-wide text-stone-50 mb-3">
          GREEN VALLEY RESIDENCES
        </h1>
        <p className="text-base md:text-lg text-stone-300 font-light tracking-wide mb-8">
          Experience Your Future Home
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
          <button
            type="button"
            id="btn-home-explore-masterplan"
            onClick={() => onStartExplore(SPAWN_PRESETS.aerialMasterplan)}
            className="w-full sm:w-auto px-8 py-3.5 rounded-lg bg-champagne-400 hover:bg-champagne-300 text-navy-950 font-semibold tracking-wider text-sm transition shadow-lg"
          >
            EXPLORE MASTERPLAN
          </button>
          <button
            type="button"
            id="btn-home-walk-entrance"
            onClick={() => onStartExplore(SPAWN_PRESETS.entrancePlaza)}
            className="w-full sm:w-auto px-6 py-3.5 rounded-lg border border-champagne-400/40 hover:bg-navy-800 text-champagne-300 text-sm tracking-wider transition"
          >
            Walkthrough
          </button>
          <button
            type="button"
            id="btn-home-floor1-preview"
            onClick={onOpenFloor1Preview}
            className="w-full sm:w-auto px-6 py-3.5 rounded-lg border border-champagne-400/60 bg-navy-800/80 hover:bg-navy-800 text-champagne-200 text-sm tracking-wider transition flex items-center justify-center gap-2"
          >
            <span>Floor 1 Preview</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                floor1Status === 'approved'
                  ? 'bg-emerald-500/25 text-emerald-300'
                  : floor1Status === 'rejected'
                  ? 'bg-rose-500/25 text-rose-300'
                  : 'bg-champagne-400/20 text-champagne-300'
              }`}
            >
              {floor1Status}
            </span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="w-full sm:w-auto px-5 py-3.5 rounded-lg border border-stone-600/50 hover:bg-navy-800 text-stone-200 text-sm tracking-wider transition"
          >
            Fullscreen
          </button>
        </div>

        <div className="border-t border-stone-700/60 pt-6">
          <p className="text-xs uppercase tracking-[0.22em] text-stone-400 mb-3">
            Masterplan &amp; Property Highlights
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
            {(['aerialMasterplan', 'neighborhoodView', 'highwayEntrance', 'roadNetwork', 'towersComparison'] as const).map((key) => {
              const p = SPAWN_PRESETS[key];
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onStartExplore(p)}
                  className="px-3 py-2.5 rounded-lg bg-navy-950/70 hover:bg-navy-800 border border-stone-700/50 text-stone-200 transition text-left"
                >
                  <div className="font-medium text-champagne-300 truncate">{p.label}</div>
                  <div className="text-[11px] text-stone-400 truncate">{p.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-6 text-[11px] text-stone-400 tracking-wide">
          Orbit Mode: Drag Orbit • Scroll Zoom • Right-Drag Pan &nbsp;|&nbsp; Walk Mode: WASD Move • Mouse Look • E Interact
        </p>
      </div>
    </div>
  );
}
