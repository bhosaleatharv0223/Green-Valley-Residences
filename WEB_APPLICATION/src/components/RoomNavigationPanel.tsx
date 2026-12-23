import { ApartmentRecord } from '../config/apartments';
import { RoomWaypoint } from '../config/roomWaypoints';

interface RoomNavigationPanelProps {
  apartment: ApartmentRecord;
  waypoints: RoomWaypoint[];
  activeRoomIndex: number;
  isScrollTourActive: boolean;
  onSelectRoom: (index: number) => void;
  onPrevRoom: () => void;
  onNextRoom: () => void;
  onSwitchToWasd: () => void;
  onResumeScrollTour: () => void;
  onExitFlat: () => void;
}

/**
 * Compact dark-navy & champagne-gold "SCROLL TO EXPLORE" room navigation HUD.
 * Dynamic sequence:
 *   2 BHK: HALL -> KITCHEN -> MASTER BED -> BEDROOM 2
 *   1 BHK: HALL -> KITCHEN -> BEDROOM
 */
export function RoomNavigationPanel({
  apartment,
  waypoints,
  activeRoomIndex,
  isScrollTourActive,
  onSelectRoom,
  onPrevRoom,
  onNextRoom,
  onSwitchToWasd,
  onResumeScrollTour,
  onExitFlat,
}: RoomNavigationPanelProps) {
  const isFirst = activeRoomIndex <= 0;
  const isLast = activeRoomIndex >= waypoints.length - 1;
  const activeRoom = waypoints[activeRoomIndex];

  return (
    <div
      id="room-navigation-panel"
      style={{
        backgroundColor: 'rgba(17, 24, 39, 0.92)',
        borderColor: 'rgba(200, 169, 106, 0.40)',
      }}
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(94vw,760px)] rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2.5">
          <span
            style={{ backgroundColor: 'rgba(200, 169, 106, 0.16)', color: '#C8A96A', borderColor: 'rgba(200, 169, 106, 0.4)' }}
            className="rounded-md border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.22em]"
          >
            {isScrollTourActive ? 'Scroll to Explore' : 'WASD Walk Mode'}
          </span>
          <span style={{ color: '#F8FAFC' }} className="text-xs font-semibold">
            Floor {String(apartment.floor).padStart(2, '0')} · Flat {apartment.flatNumber} ({apartment.type === '1BHK' ? '1 BHK' : '2 BHK'})
          </span>
          {activeRoom && isScrollTourActive && (
            <span style={{ color: '#AAB4C5' }} className="hidden sm:inline text-[11px]">
              — {activeRoom.fullLabel}
            </span>
          )}
        </div>

        <span style={{ color: '#AAB4C5' }} className="text-[10px]">
          {isScrollTourActive ? 'Scroll ↓ Next Room · Scroll ↑ Previous' : 'Use WASD + Mouse Look'}
        </span>
      </div>

      {/* Room Sequence Pills */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mb-2.5">
        {waypoints.map((wp, idx) => {
          const isActive = isScrollTourActive && idx === activeRoomIndex;
          return (
            <div key={wp.id} className="flex items-center gap-1.5">
              <button
                type="button"
                id={`btn-room-step-${wp.id}`}
                onClick={() => onSelectRoom(idx)}
                style={
                  isActive
                    ? { backgroundColor: '#C8A96A', color: '#111827', borderColor: '#C8A96A' }
                    : { backgroundColor: '#172033', color: '#F8FAFC', borderColor: 'rgba(200, 169, 106, 0.22)' }
                }
                className={`rounded-lg border px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                  isActive ? 'shadow-md' : 'hover:bg-[#24324A]'
                }`}
              >
                {wp.label}
              </button>
              {idx < waypoints.length - 1 && (
                <span style={{ color: 'rgba(200, 169, 106, 0.6)' }} className="text-xs">
                  →
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            id="btn-room-prev"
            disabled={isFirst && isScrollTourActive}
            onClick={onPrevRoom}
            style={{ backgroundColor: '#172033', color: '#F8FAFC', borderColor: 'rgba(200, 169, 106, 0.30)' }}
            className="rounded-lg border px-3 py-1.5 text-[11px] font-medium transition hover:bg-[#24324A] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            ← Prev Room
          </button>
          <button
            type="button"
            id="btn-room-next"
            disabled={isLast && isScrollTourActive}
            onClick={onNextRoom}
            style={{ backgroundColor: '#172033', color: '#F8FAFC', borderColor: 'rgba(200, 169, 106, 0.30)' }}
            className="rounded-lg border px-3 py-1.5 text-[11px] font-medium transition hover:bg-[#24324A] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            Next Room →
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {isScrollTourActive ? (
            <button
              type="button"
              id="btn-switch-wasd"
              onClick={onSwitchToWasd}
              style={{ backgroundColor: '#24324A', color: '#C8A96A', borderColor: 'rgba(200, 169, 106, 0.45)' }}
              className="rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition hover:brightness-110"
            >
              Return to WASD Walk
            </button>
          ) : (
            <button
              type="button"
              id="btn-resume-scroll-tour"
              onClick={onResumeScrollTour}
              style={{ backgroundColor: '#24324A', color: '#C8A96A', borderColor: 'rgba(200, 169, 106, 0.45)' }}
              className="rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition hover:brightness-110"
            >
              Scroll to Explore
            </button>
          )}

          <button
            type="button"
            id="btn-exit-flat"
            onClick={onExitFlat}
            style={{ backgroundColor: '#111827', color: '#AAB4C5', borderColor: 'rgba(255,255,255,0.16)' }}
            className="rounded-lg border px-3 py-1.5 text-[11px] font-medium transition hover:bg-[#24324A] hover:text-[#F8FAFC]"
          >
            Exit Flat
          </button>
        </div>
      </div>
    </div>
  );
}
