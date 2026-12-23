import { FLOOR_SPECS } from '../config/elevator';
import { ElevatorId, ElevatorSnapshot } from '../types/property';

interface ElevatorControlPanelProps {
  elevator: ElevatorSnapshot;
  pointerLocked: boolean;
  onSelectFloor: (id: ElevatorId, floor: number) => void;
  onOpenDoors: (id: ElevatorId) => void;
  onCloseDoors: (id: ElevatorId) => void;
  onResumeMouseLook: () => void;
}

export function ElevatorControlPanel({
  elevator,
  pointerLocked,
  onSelectFloor,
  onOpenDoors,
  onCloseDoors,
  onResumeMouseLook,
}: ElevatorControlPanelProps) {
  const isMoving = elevator.phase === 'moving';
  const displaySpec = FLOOR_SPECS[elevator.displayFloor] ?? FLOOR_SPECS[0];
  const targetSpec = FLOOR_SPECS[elevator.targetFloor] ?? FLOOR_SPECS[0];

  const dirSymbol =
    elevator.direction === 1 ? '▲' : elevator.direction === -1 ? '▼' : elevator.doorsOpen ? '◀ ▶' : '●';

  const statusText = isMoving
    ? `${elevator.direction === 1 ? 'Ascending' : 'Descending'} to ${targetSpec.code === 'G' ? 'Ground' : `Floor ${targetSpec.code}`}`
    : elevator.phase === 'door_closing'
    ? 'Closing Doors...'
    : elevator.phase === 'door_opening'
    ? 'Opening Doors...'
    : elevator.doorsOpen
    ? `At ${displaySpec.code === 'G' ? 'Ground Lobby' : `Floor ${displaySpec.code}`} — Doors Open`
    : `At ${displaySpec.code === 'G' ? 'Ground Lobby' : `Floor ${displaySpec.code}`}`;

  // Order rows cleanly: 10..1 in 2-column grid + wide G Ground Return button
  const upperRows = [
    [9, 10],
    [7, 8],
    [5, 6],
    [3, 4],
    [1, 2],
  ];

  return (
    <div
      data-testid="elevator-control-panel"
      onClick={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed right-4 md:right-6 top-1/2 -translate-y-1/2 w-60 rounded-2xl bg-navy-950/92 border border-champagne-400/40 shadow-2xl backdrop-blur-lg p-3.5 text-stone-100 select-none"
    >
      {/* Header & Digital Floor Indicator */}
      <div className="flex items-center justify-between border-b border-stone-700/70 pb-2.5 mb-2.5">
        <div>
          <div className="text-[10px] uppercase tracking-[0.22em] text-champagne-400">
            {elevator.label}
          </div>
          <div className="text-[11px] text-stone-300 mt-0.5" data-testid="elevator-status">
            {statusText}
          </div>
        </div>
        <div
          data-testid="elevator-digital-indicator"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/80 border border-champagne-400/50 text-amber-300 font-mono font-bold text-sm"
        >
          <span>{dirSymbol}</span>
          <span>{displaySpec.code}</span>
        </div>
      </div>

      {/* Floor Selection Buttons 1..10 */}
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        {upperRows.flat().map((floorNum) => {
          const isCurrent = elevator.currentFloor === floorNum && !isMoving;
          const isSelected = elevator.highlightedFloor === floorNum || (isMoving && elevator.targetFloor === floorNum);
          return (
            <button
              key={floorNum}
              type="button"
              data-testid={`floor-btn-${floorNum}`}
              disabled={isMoving}
              onClick={() => onSelectFloor(elevator.id, floorNum)}
              className={`h-9 rounded-lg font-medium text-xs tracking-wide border transition flex items-center justify-center ${
                isSelected
                  ? 'bg-amber-400/90 text-navy-950 border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.65)] font-bold'
                  : isCurrent
                  ? 'bg-champagne-400/25 text-champagne-200 border-champagne-400/70'
                  : isMoving
                  ? 'bg-navy-900/50 text-stone-500 border-stone-800 cursor-not-allowed'
                  : 'bg-navy-900/80 text-stone-200 border-stone-700/70 hover:border-champagne-400/70 hover:bg-navy-800'
              }`}
            >
              Floor {floorNum}
            </button>
          );
        })}
      </div>

      {/* Dedicated Ground Floor Return Button */}
      <button
        type="button"
        data-testid="floor-btn-G"
        disabled={isMoving}
        onClick={() => onSelectFloor(elevator.id, 0)}
        className={`w-full h-9 rounded-lg font-medium text-xs tracking-wide border transition mb-2.5 flex items-center justify-center gap-1.5 ${
          elevator.highlightedFloor === 0 || (isMoving && elevator.targetFloor === 0)
            ? 'bg-amber-400/90 text-navy-950 border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.65)] font-bold'
            : elevator.currentFloor === 0 && !isMoving
            ? 'bg-champagne-400/25 text-champagne-200 border-champagne-400/70'
            : isMoving
            ? 'bg-navy-900/50 text-stone-500 border-stone-800 cursor-not-allowed'
            : 'bg-navy-900/80 text-champagne-200 border-champagne-400/35 hover:border-champagne-400/80 hover:bg-navy-800'
        }`}
      >
        <span>G</span>
        <span className="text-[11px] opacity-85">• Ground Lobby</span>
      </button>

      {/* Door Open / Close Controls */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="elev-open-btn"
          disabled={isMoving}
          onClick={() => onOpenDoors(elevator.id)}
          className={`h-8 rounded-lg text-[11px] font-medium border transition ${
            isMoving
              ? 'bg-navy-900/50 text-stone-500 border-stone-800 cursor-not-allowed'
              : 'bg-navy-900/80 text-stone-200 border-stone-700 hover:border-champagne-400/60 hover:bg-navy-800'
          }`}
        >
          ◀|▶ Open
        </button>
        <button
          type="button"
          data-testid="elev-close-btn"
          disabled={isMoving}
          onClick={() => onCloseDoors(elevator.id)}
          className={`h-8 rounded-lg text-[11px] font-medium border transition ${
            isMoving
              ? 'bg-navy-900/50 text-stone-500 border-stone-800 cursor-not-allowed'
              : 'bg-navy-900/80 text-stone-200 border-stone-700 hover:border-champagne-400/60 hover:bg-navy-800'
          }`}
        >
          ▶|◀ Close
        </button>
      </div>

      {!pointerLocked && (
        <button
          type="button"
          onClick={onResumeMouseLook}
          className="w-full mt-2 py-1.5 rounded-lg bg-champagne-400/15 border border-champagne-400/35 text-[10px] text-champagne-200 hover:bg-champagne-400/25 transition"
        >
          Resume Mouse Look (Walk Out)
        </button>
      )}
    </div>
  );
}
