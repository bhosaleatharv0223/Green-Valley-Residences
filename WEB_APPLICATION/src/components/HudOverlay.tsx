import { SPAWN_PRESETS } from '../config/zones';
import { ElevatorId, ElevatorSnapshot, ExploreViewMode, InteractionState, LightingMood, SpawnPreset } from '../types/property';
import { ElevatorControlPanel } from './ElevatorControlPanel';
import { Floor1ApprovalStatus } from './Floor1PreviewSection';

interface HudOverlayProps {
  currentZone: string;
  viewMode: ExploreViewMode;
  lightingMood: LightingMood;
  pointerLocked: boolean;
  interactionHint: InteractionState | null;
  doorsOpen: boolean;
  boomOpen: boolean;
  activeCabSnapshot: ElevatorSnapshot | null;
  onSelectFloor: (id: ElevatorId, floor: number) => void;
  onOpenElevatorDoors: (id: ElevatorId) => void;
  onCloseElevatorDoors: (id: ElevatorId) => void;
  onJumpToPreset: (preset: SpawnPreset) => void;
  onToggleViewMode: () => void;
  onChangeMood: (mood: LightingMood) => void;
  onRequestLock: () => void;
  onToggleFullscreen: () => void;
  onInteract: () => void;
  onExitToHome: () => void;
  onOpenFloor1Preview: () => void;
  floor1Status: Floor1ApprovalStatus;
}

export function HudOverlay({
  currentZone,
  viewMode,
  lightingMood,
  pointerLocked,
  interactionHint,
  activeCabSnapshot,
  onSelectFloor,
  onOpenElevatorDoors,
  onCloseElevatorDoors,
  onJumpToPreset,
  onToggleViewMode,
  onChangeMood,
  onRequestLock,
  onToggleFullscreen,
  onInteract,
  onExitToHome,
  onOpenFloor1Preview,
  floor1Status,
}: HudOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between p-4 md:p-6 gap-4">
        <div className="pointer-events-auto bg-navy-900/80 backdrop-blur-md border border-champagne-400/25 rounded-xl px-4 py-2.5 shadow-lg">
          <div className="text-[10px] uppercase tracking-[0.28em] text-champagne-400">
            Green Valley Residences
          </div>
          <div className="text-sm font-medium text-stone-100 mt-0.5">{currentZone}</div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
          <div className="hidden xl:flex items-center gap-1 bg-navy-900/80 backdrop-blur-md border border-stone-700/60 rounded-xl p-1 max-w-[840px] flex-wrap justify-end">
            {Object.values(SPAWN_PRESETS).map((p) => (
              <button
                key={p.id}
                type="button"
                id={`btn-preset-${p.id}`}
                onClick={() => onJumpToPreset(p)}
                className="px-2.5 py-1.5 rounded-lg text-[11px] text-stone-200 hover:bg-navy-800 hover:text-champagne-300 transition"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 bg-navy-900/85 backdrop-blur-md border border-stone-700/60 rounded-xl p-1">
            {([
              { id: 'day', label: 'Day' },
              { id: 'blue_hour', label: 'Blue Hour' },
              { id: 'night', label: 'Night' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                id={`btn-mood-${m.id}`}
                onClick={() => onChangeMood(m.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition ${
                  lightingMood === m.id
                    ? 'bg-champagne-400 text-navy-950 font-semibold'
                    : 'text-stone-300 hover:bg-navy-800 hover:text-champagne-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            id="btn-hud-toggle-mode"
            onClick={onToggleViewMode}
            className="px-3 py-2 rounded-xl bg-champagne-400/90 hover:bg-champagne-300 text-navy-950 font-semibold text-xs transition"
          >
            {viewMode === 'orbit' ? 'Switch to Walk (WASD)' : 'Switch to Orbit Aerial'}
          </button>
          <button
            type="button"
            id="btn-hud-floor1-preview"
            onClick={onOpenFloor1Preview}
            className="px-3 py-2 rounded-xl bg-navy-900/85 backdrop-blur-md border border-champagne-400/50 hover:bg-navy-800 text-xs text-champagne-200 transition flex items-center gap-1.5"
          >
            <span>Floor 1 Preview</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${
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
            className="px-3 py-2 rounded-xl bg-navy-900/80 backdrop-blur-md border border-stone-700/60 hover:border-champagne-400/50 text-xs text-stone-200 transition"
          >
            Fullscreen (F)
          </button>
          <button
            type="button"
            onClick={onExitToHome}
            className="px-3 py-2 rounded-xl bg-navy-900/80 backdrop-blur-md border border-champagne-400/30 hover:bg-navy-800 text-xs text-champagne-300 transition"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Minimal Center Crosshair */}
      {pointerLocked && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full border border-champagne-300/80 bg-white/30" />
      )}

      {/* Unlock / Resume Mouse Look Banner (shown only in Walk mode when cursor unlocked) */}
      {viewMode === 'walk' && !pointerLocked && !activeCabSnapshot && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onRequestLock}
            className="px-6 py-3 rounded-xl bg-navy-900/90 hover:bg-navy-800 border border-champagne-400/50 text-stone-100 text-sm tracking-wide shadow-2xl backdrop-blur-md transition"
          >
            Click to Enable Mouse Look
          </button>
        </div>
      )}

      {/* Interactive In-Cab Elevator Control Panel */}
      {activeCabSnapshot && (
        <ElevatorControlPanel
          elevator={activeCabSnapshot}
          pointerLocked={pointerLocked}
          onSelectFloor={onSelectFloor}
          onOpenDoors={onOpenElevatorDoors}
          onCloseDoors={onCloseElevatorDoors}
          onResumeMouseLook={onRequestLock}
        />
      )}

      {/* Context Interaction Prompt (Bottom Center) */}
      {interactionHint && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={onInteract}
            className="flex items-center gap-3 px-5 py-2.5 rounded-full bg-navy-900/90 border border-champagne-400/60 text-stone-100 text-sm shadow-xl backdrop-blur-md"
          >
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-champagne-400 text-navy-950 font-bold text-xs">
              E
            </span>
            <span>{interactionHint.label}</span>
          </button>
        </div>
      )}

      {/* Controls Legend (Bottom Left) */}
      <div className="fixed bottom-4 left-4 hidden sm:block bg-navy-900/75 backdrop-blur-md border border-stone-700/50 rounded-xl px-3.5 py-2 text-[11px] text-stone-300">
        {viewMode === 'orbit' ? (
          <>
            <span className="text-champagne-300 font-medium">Drag</span> Orbit •{' '}
            <span className="text-champagne-300 font-medium">Scroll</span> Zoom •{' '}
            <span className="text-champagne-300 font-medium">Right-Drag</span> Pan •{' '}
            <span className="text-champagne-300 font-medium">F</span> Fullscreen
          </>
        ) : (
          <>
            <span className="text-champagne-300 font-medium">WASD</span> Move •{' '}
            <span className="text-champagne-300 font-medium">Mouse</span> Look •{' '}
            <span className="text-champagne-300 font-medium">Shift</span> Walk Faster •{' '}
            <span className="text-champagne-300 font-medium">E</span> Interact •{' '}
            <span className="text-champagne-300 font-medium">ESC</span> Cursor
          </>
        )}
      </div>
    </div>
  );
}
