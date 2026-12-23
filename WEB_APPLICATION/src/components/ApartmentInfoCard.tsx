import { ApartmentRecord, ApartmentType, FLOOR_LIST, TOWER_LIST } from '../config/apartments';
import { ApartmentFilterState } from './ApartmentExplorerOverlay3D';

interface ApartmentInfoCardProps {
  hoveredApt: ApartmentRecord | null;
  hoverScreenPos: { x: number; y: number } | null;
  selectedApt: ApartmentRecord | null;
  filters: ApartmentFilterState;
  matchingCount: number;
  isTransitioning: boolean;
  onChangeFilters: (next: ApartmentFilterState) => void;
  onExploreApartment: (apt: ApartmentRecord) => void;
  onCloseSelected: () => void;
}

/**
 * Dark navy & champagne-gold floating flat card + compact aerial filter bar.
 * Exact requested palette:
 *   Navy: #111827 | Card: #172033 | Gold: #C8A96A
 *   White: #F8FAFC | Secondary: #AAB4C5 | Hover: #24324A
 */
export function ApartmentInfoCard({
  hoveredApt,
  hoverScreenPos,
  selectedApt,
  filters,
  matchingCount,
  isTransitioning,
  onChangeFilters,
  onExploreApartment,
  onCloseSelected,
}: ApartmentInfoCardProps) {
  const showFloating = Boolean(hoveredApt && hoverScreenPos && !selectedApt && !isTransitioning);

  // Keep floating tooltip comfortably inside the viewport
  const cardW = 248;
  const cardH = 196;
  const tx = hoverScreenPos
    ? Math.min(window.innerWidth - cardW - 18, Math.max(16, hoverScreenPos.x + 20))
    : 0;
  const ty = hoverScreenPos
    ? Math.min(window.innerHeight - cardH - 18, Math.max(16, hoverScreenPos.y - 24))
    : 0;

  return (
    <>
      {/* Floating Cursor Hover Card (disappears when cursor leaves the apartment) */}
      {showFloating && hoveredApt && (
        <div
          id="apartment-hover-card"
          style={{
            left: `${tx}px`,
            top: `${ty}px`,
            width: `${cardW}px`,
            backgroundColor: '#172033',
            borderColor: 'rgba(200, 169, 106, 0.55)',
          }}
          className="fixed z-30 pointer-events-none rounded-xl border p-4 shadow-2xl backdrop-blur-md transition-opacity duration-150"
        >
          <div
            style={{ color: '#C8A96A' }}
            className="text-[9px] font-semibold uppercase tracking-[0.26em]"
          >
            Green Valley Residences
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div style={{ color: '#F8FAFC' }} className="text-lg font-semibold tracking-tight">
              Flat {hoveredApt.flatNumber}
            </div>
            <span
              style={{
                backgroundColor: 'rgba(200, 169, 106, 0.16)',
                color: '#C8A96A',
                borderColor: 'rgba(200, 169, 106, 0.35)',
              }}
              className="rounded-md border px-2 py-0.5 text-[10px] font-semibold"
            >
              {hoveredApt.type === '1BHK' ? '1 BHK' : '2 BHK'}
            </span>
          </div>
          <div style={{ color: '#AAB4C5' }} className="mt-1.5 space-y-0.5 text-xs">
            <div>
              {hoveredApt.tower} · Floor {String(hoveredApt.floor).padStart(2, '0')}
            </div>
            <div>
              {hoveredApt.direction} · {hoveredApt.areaSqFt.toLocaleString()} sq.ft
            </div>
          </div>
          <div
            style={{
              borderColor: 'rgba(200, 169, 106, 0.28)',
              color: '#C8A96A',
            }}
            className="mt-3 rounded-lg border px-3 py-1.5 text-center text-[11px] font-semibold tracking-wider"
          >
            CLICK TO EXPLORE FLAT →
          </div>
        </div>
      )}

      {/* Pinned Selected Apartment Information Panel (Dark Navy + Gold) */}
      {selectedApt && !isTransitioning && (
        <div
          id="apartment-selected-panel"
          style={{
            backgroundColor: '#172033',
            borderColor: 'rgba(200, 169, 106, 0.65)',
          }}
          className="fixed right-5 top-24 z-30 w-72 pointer-events-auto rounded-2xl border p-5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div
                style={{ color: '#C8A96A' }}
                className="text-[10px] font-semibold uppercase tracking-[0.26em]"
              >
                Green Valley Residences
              </div>
              <div style={{ color: '#F8FAFC' }} className="mt-1 text-2xl font-semibold tracking-tight">
                Flat {selectedApt.flatNumber}
              </div>
            </div>
            <button
              type="button"
              id="btn-close-apt-panel"
              onClick={onCloseSelected}
              style={{ color: '#AAB4C5', backgroundColor: '#111827' }}
              className="rounded-lg px-2 py-1 text-xs hover:bg-[#24324A] transition"
              aria-label="Close apartment panel"
            >
              ✕
            </button>
          </div>

          <div
            style={{ backgroundColor: '#111827', borderColor: 'rgba(200, 169, 106, 0.2)' }}
            className="mt-4 grid grid-cols-2 gap-3 rounded-xl border p-3 text-xs"
          >
            <div>
              <div style={{ color: '#AAB4C5' }} className="text-[10px] uppercase tracking-wider">
                Tower
              </div>
              <div style={{ color: '#F8FAFC' }} className="mt-0.5 font-medium">
                {selectedApt.tower}
              </div>
            </div>
            <div>
              <div style={{ color: '#AAB4C5' }} className="text-[10px] uppercase tracking-wider">
                Floor
              </div>
              <div style={{ color: '#F8FAFC' }} className="mt-0.5 font-medium">
                Floor {String(selectedApt.floor).padStart(2, '0')}
              </div>
            </div>
            <div>
              <div style={{ color: '#AAB4C5' }} className="text-[10px] uppercase tracking-wider">
                Configuration
              </div>
              <div style={{ color: '#C8A96A' }} className="mt-0.5 font-semibold">
                {selectedApt.type === '1BHK' ? '1 BHK' : '2 BHK'}
              </div>
            </div>
            <div>
              <div style={{ color: '#AAB4C5' }} className="text-[10px] uppercase tracking-wider">
                Facing
              </div>
              <div style={{ color: '#F8FAFC' }} className="mt-0.5 font-medium">
                {selectedApt.direction}
              </div>
            </div>
          </div>

          <div style={{ color: '#AAB4C5' }} className="mt-2.5 flex items-center justify-between text-[11px]">
            <span>ID: {selectedApt.apartmentId}</span>
          </div>

          <button
            type="button"
            id="btn-explore-selected-flat"
            onClick={() => onExploreApartment(selectedApt)}
            style={{
              backgroundColor: '#C8A96A',
              color: '#111827',
            }}
            className="mt-4 w-full rounded-xl py-2.5 text-xs font-bold uppercase tracking-[0.16em] shadow-lg transition hover:brightness-110 active:scale-[0.98]"
          >
            Explore This Home →
          </button>
        </div>
      )}

      {/* Optional Compact Tower / Floor / Type Filter Bar (bottom-left in Orbit Aerial mode) */}
      {!isTransitioning && (
        <div
          id="aerial-flat-filters"
          style={{
            backgroundColor: 'rgba(17, 24, 39, 0.90)',
            borderColor: 'rgba(200, 169, 106, 0.30)',
          }}
          className="fixed bottom-5 left-5 z-20 pointer-events-auto rounded-2xl border p-3.5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-4 mb-2.5">
            <span
              style={{ color: '#C8A96A' }}
              className="text-[10px] font-semibold uppercase tracking-[0.22em]"
            >
              Interactive Flat Finder
            </span>
            <span style={{ color: '#AAB4C5' }} className="text-[10px] font-medium">
              {matchingCount} Units Highlighted
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Tower selector */}
            <select
              id="filter-tower"
              value={filters.tower}
              onChange={(e) => onChangeFilters({ ...filters, tower: e.target.value })}
              style={{ backgroundColor: '#172033', color: '#F8FAFC', borderColor: 'rgba(200,169,106,0.28)' }}
              className="rounded-lg border px-2.5 py-1.5 text-[11px] outline-none hover:bg-[#24324A] transition"
            >
              <option value="ALL">All Towers</option>
              {TOWER_LIST.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Floor selector */}
            <select
              id="filter-floor"
              value={filters.floor === 'ALL' ? 'ALL' : String(filters.floor)}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  floor: e.target.value === 'ALL' ? 'ALL' : Number(e.target.value),
                })
              }
              style={{ backgroundColor: '#172033', color: '#F8FAFC', borderColor: 'rgba(200,169,106,0.28)' }}
              className="rounded-lg border px-2.5 py-1.5 text-[11px] outline-none hover:bg-[#24324A] transition"
            >
              <option value="ALL">All Floors (1–10)</option>
              {FLOOR_LIST.map((f) => (
                <option key={f} value={String(f)}>
                  Floor {String(f).padStart(2, '0')}
                </option>
              ))}
            </select>

            {/* Apartment Type toggle pills */}
            <div
              style={{ backgroundColor: '#172033', borderColor: 'rgba(200,169,106,0.25)' }}
              className="flex items-center rounded-lg border p-0.5"
            >
              {(['ALL', '1BHK', '2BHK'] as Array<ApartmentType | 'ALL'>).map((t) => {
                const active = filters.type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    id={`filter-type-${t.toLowerCase()}`}
                    onClick={() => onChangeFilters({ ...filters, type: t })}
                    style={
                      active
                        ? { backgroundColor: '#C8A96A', color: '#111827' }
                        : { color: '#AAB4C5' }
                    }
                    className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                      active ? '' : 'hover:bg-[#24324A]'
                    }`}
                  >
                    {t === 'ALL' ? 'All' : t === '1BHK' ? '1 BHK' : '2 BHK'}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ color: '#AAB4C5' }} className="mt-2 text-[10px]">
            Hover over Tower A to preview flats · Click any flat to enter its Hall directly
          </div>
        </div>
      )}

      {/* Subtle transition banner while flying into the selected hall */}
      {isTransitioning && (
        <div
          style={{ backgroundColor: 'rgba(17, 24, 39, 0.85)', borderColor: 'rgba(200, 169, 106, 0.5)' }}
          className="fixed bottom-10 left-1/2 -translate-x-1/2 z-30 rounded-full border px-5 py-2 text-xs font-medium tracking-wide text-[#F8FAFC] shadow-2xl backdrop-blur-md"
        >
          Entering apartment hall…
        </div>
      )}
    </>
  );
}
