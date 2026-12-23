import { useCallback, useEffect, useRef, useState } from 'react';

export type Floor1ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Floor1ReviewState {
  status: Floor1ApprovalStatus;
  notes: string;
  updatedAt: string | null;
  inspectedIds: string[];
}

interface Floor1RenderView {
  id: string;
  indexLabel: string;
  title: string;
  subtitle: string;
  filename: string;
  src: string;
  details: string;
}

const FLOOR1_RENDERS: Floor1RenderView[] = [
  {
    id: 'approved_isometric',
    indexLabel: 'View 01',
    title: 'Isometric View — Current Approved Building & Site',
    subtitle: 'Exported Directly From GREEN_VALLEY_FLOOR_01_APPROVED_CANDIDATE.blend',
    filename: 'approved_01_isometric.png',
    src: '/previews/approved/approved_01_isometric.png',
    details:
      'Complete approved building showing Ground Floor porte-cochere & lobby below and the 6-unit Floor 1 structure above, with unwanted upper floors removed and all site landscaping preserved.',
  },
  {
    id: 'approved_front_south',
    indexLabel: 'View 02',
    title: 'Front / South Elevation — Gate, Canopy & Floor 1',
    subtitle: 'South Approach With Main Gate, Canopy Signage & Floor 1 Facade',
    filename: 'approved_02_front_south.png',
    src: '/previews/approved/approved_02_front_south.png',
    details:
      'Front view framing the security gate & boom barrier, travertine entrance canopy ("GREEN VALLEY RESIDENCES"), Ground Floor glazing, Floor 1 facade, and Sahyadri hills.',
  },
  {
    id: 'approved_top_plan',
    indexLabel: 'View 03',
    title: 'Top Plan — Approved Floor 1 Structure (6 Units)',
    subtitle: 'Orthographic Structural & Partition Layout',
    filename: 'approved_03_top_plan.png',
    src: '/previews/approved/approved_03_top_plan.png',
    details:
      'Top orthographic view confirming Flats 01–06 (4× 2 BHK + 2× 1 BHK), 8\'6" Common Passage, Lifts 1 & 2, Ducts, Staircases 1 & 2, and projecting balconies.',
  },
];

const STORAGE_KEY = 'gv_floor1_bim_review_v1';

export function loadFloor1ReviewState(): Floor1ReviewState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Floor1ReviewState>;
      return {
        status:
          parsed.status === 'approved' || parsed.status === 'rejected'
            ? parsed.status
            : 'pending',
        notes: typeof parsed.notes === 'string' ? parsed.notes : '',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        inspectedIds: Array.isArray(parsed.inspectedIds) ? parsed.inspectedIds : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return { status: 'pending', notes: '', updatedAt: null, inspectedIds: [] };
}

interface Floor1PreviewSectionProps {
  reviewState: Floor1ReviewState;
  onUpdateReview: (next: Floor1ReviewState) => void;
  onClose: () => void;
  onWalkFloor1?: () => void;
}

export function Floor1PreviewSection({
  reviewState,
  onUpdateReview,
  onClose,
  onWalkFloor1,
}: Floor1PreviewSectionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, boolean>>({});
  const [draftNotes, setDraftNotes] = useState(reviewState.notes);

  const draggingRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    setDraftNotes(reviewState.notes);
  }, [reviewState.notes]);

  const markInspected = useCallback(
    (id: string) => {
      if (!reviewState.inspectedIds.includes(id)) {
        onUpdateReview({
          ...reviewState,
          inspectedIds: [...reviewState.inspectedIds, id],
        });
      }
    },
    [onUpdateReview, reviewState]
  );

  const openLightbox = useCallback(
    (idx: number) => {
      setActiveIndex(idx);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      markInspected(FLOOR1_RENDERS[idx].id);
    },
    [markInspected]
  );

  const closeLightbox = useCallback(() => {
    setActiveIndex(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const stepLightbox = useCallback(
    (delta: number) => {
      setActiveIndex((prev) => {
        if (prev === null) return null;
        const nextIdx = (prev + delta + FLOOR1_RENDERS.length) % FLOOR1_RENDERS.length;
        markInspected(FLOOR1_RENDERS[nextIdx].id);
        return nextIdx;
      });
      setZoom(1);
      setPan({ x: 0, y: 0 });
    },
    [markInspected]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeIndex !== null) {
          closeLightbox();
        } else {
          onClose();
        }
      } else if (activeIndex !== null) {
        if (e.key === 'ArrowRight') stepLightbox(1);
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, +(z + 0.5).toFixed(2)));
        if (e.key === '-') setZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, closeLightbox, onClose, stepLightbox]);

  const handleDecision = (decision: Floor1ApprovalStatus) => {
    onUpdateReview({
      ...reviewState,
      status: decision,
      notes: draftNotes.trim(),
      updatedAt: new Date().toLocaleString(),
    });
  };

  const activeView = activeIndex !== null ? FLOOR1_RENDERS[activeIndex] : null;
  const loadedCount = Object.values(loadedMap).filter(Boolean).length;
  const inspectedCount = reviewState.inspectedIds.length;

  return (
    <section
      id="floor-1-preview-section"
      aria-label="Floor 1 Architectural BIM Preview"
      className="fixed inset-0 z-40 overflow-y-auto bg-navy-950/95 backdrop-blur-md text-stone-100"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-700/60 pb-5 mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="text-[11px] uppercase tracking-[0.28em] text-champagne-400 font-semibold">
                Green Valley Residences • Floor 01 BIM Review
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                  reviewState.status === 'approved'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                    : reviewState.status === 'rejected'
                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                    : 'bg-champagne-400/15 text-champagne-300 border-champagne-400/35'
                }`}
              >
                {reviewState.status === 'approved'
                  ? 'Floor 1 Approved'
                  : reviewState.status === 'rejected'
                  ? 'Revisions Requested'
                  : 'Pending Approval'}
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl text-stone-50">
              Floor 1 Preview — 6-Unit Typical Structure (Neutral BIM)
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 mt-1">
              Footprint: <span className="text-champagne-300">102.00 ft × 68.75 ft</span> main block (
              <span className="text-champagne-300">78.75 ft</span> incl. balconies) • 4× 2 BHK + 2× 1 BHK • 8&apos;×10&apos; Lifts •
              6&apos;×7&apos; &amp; 12&apos;×10&apos; Ducts • 8&apos;6&quot; Common Passage
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-navy-900/90 border border-stone-700/60 text-xs text-stone-300">
              Loaded: <span className="text-stone-100 font-semibold">{loadedCount}/{FLOOR1_RENDERS.length}</span> • Zoom-Inspected:{' '}
              <span className="text-champagne-300 font-semibold">{inspectedCount}/{FLOOR1_RENDERS.length}</span>
            </div>
            {onWalkFloor1 && (
              <button
                type="button"
                id="btn-walk-floor1-3d"
                onClick={onWalkFloor1}
                className="px-4 py-2 rounded-lg bg-champagne-400 hover:bg-champagne-300 text-navy-950 font-semibold text-xs sm:text-sm tracking-wide transition shadow-lg"
              >
                Walk Inside 3D Floor 1
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-champagne-400/40 hover:bg-navy-800 text-champagne-300 text-xs sm:text-sm tracking-wide transition"
            >
              Return to 3D Walkthrough
            </button>
          </div>
        </div>

        {/* 3 High-Resolution Render Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-8">
          {FLOOR1_RENDERS.map((view, idx) => {
            const isInspected = reviewState.inspectedIds.includes(view.id);
            const hasError = !!errorMap[view.id];
            return (
              <article
                key={view.id}
                className="group rounded-xl bg-navy-900/85 border border-stone-700/60 hover:border-champagne-400/60 overflow-hidden shadow-xl flex flex-col transition"
              >
                <div className="flex items-center justify-between px-4 py-2.5 bg-navy-950/70 border-b border-stone-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded bg-champagne-400/15 text-champagne-300 text-[11px] font-semibold shrink-0">
                      {view.indexLabel}
                    </span>
                    <span className="text-xs text-stone-400 truncate font-mono">{view.filename}</span>
                  </div>
                  {isInspected && (
                    <span className="text-[11px] text-emerald-300 font-medium shrink-0">Inspected</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openLightbox(idx)}
                  className="relative w-full aspect-[3/2] bg-stone-200 overflow-hidden cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-champagne-400"
                  title={`Zoom & inspect ${view.title}`}
                >
                  {!hasError ? (
                    <img
                      src={view.src}
                      alt={view.title}
                      loading="eager"
                      onLoad={() => setLoadedMap((m) => ({ ...m, [view.id]: true }))}
                      onError={() => setErrorMap((m) => ({ ...m, [view.id]: true }))}
                      className="w-full h-full object-contain bg-[#e6e8eb] group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-navy-950 text-rose-300 text-sm p-4">
                      Failed to load {view.filename}
                    </div>
                  )}
                  <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-md bg-navy-950/85 border border-champagne-400/40 text-[11px] text-champagne-200 shadow-md">
                    Click to Zoom (1280×800)
                  </span>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-stone-50">{view.title}</h3>
                    <p className="text-xs text-champagne-300/90 mt-0.5">{view.subtitle}</p>
                    <p className="text-xs text-stone-300 mt-2 leading-relaxed">{view.details}</p>
                  </div>
                  <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => openLightbox(idx)}
                      className="px-3 py-1.5 rounded-lg bg-navy-800 hover:bg-champagne-400 hover:text-navy-950 border border-champagne-400/35 text-xs font-medium text-champagne-300 transition"
                    >
                      Zoom &amp; Inspect High-Res
                    </button>
                    <a
                      href={view.src}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-stone-400 hover:text-stone-200 underline"
                    >
                      Open Raw PNG
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Approval / Rejection Panel */}
        <div
          id="floor-1-approval-panel"
          className="rounded-2xl bg-navy-900/90 border border-champagne-400/30 p-5 sm:p-6 shadow-2xl"
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex-1">
              <p className="text-[11px] uppercase tracking-[0.25em] text-champagne-400 font-semibold">
                Stage Gate — Floor 01 Sign-Off (Before Duplicating Floors 02–10)
              </p>
              <h3 className="text-lg sm:text-xl font-semibold text-stone-50 mt-1">
                Inspection &amp; Approval Decision
              </h3>
              <p className="text-xs sm:text-sm text-stone-300 mt-1.5">
                Inspect all three views of the current approved Blender model above or walk inside the live 3D Floor 1 structure. Floors 02–10
                remain removed until you approve proceeding.
              </p>

              <label htmlFor="floor1-review-notes" className="block text-xs text-stone-300 mt-4 mb-1.5">
                Inspection Notes / Revision Instructions (optional)
              </label>
              <textarea
                id="floor1-review-notes"
                rows={2}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder="Add any comments, door/column checks, or changes needed before Floor 2–10 duplication..."
                className="w-full rounded-lg bg-navy-950/90 border border-stone-700 focus:border-champagne-400 px-3.5 py-2 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <div className="lg:w-80 flex flex-col gap-2.5 shrink-0">
              <button
                type="button"
                id="btn-approve-floor1"
                onClick={() => handleDecision('approved')}
                className={`w-full px-5 py-3 rounded-lg font-semibold text-sm tracking-wide transition shadow-lg border ${
                  reviewState.status === 'approved'
                    ? 'bg-emerald-500 text-navy-950 border-emerald-300'
                    : 'bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400/50'
                }`}
              >
                {reviewState.status === 'approved' ? '✓ Floor 1 Approved' : 'Approve Floor 1'}
              </button>

              <button
                type="button"
                id="btn-reject-floor1"
                onClick={() => handleDecision('rejected')}
                className={`w-full px-5 py-3 rounded-lg font-semibold text-sm tracking-wide transition border ${
                  reviewState.status === 'rejected'
                    ? 'bg-rose-500 text-white border-rose-300'
                    : 'bg-rose-950/70 hover:bg-rose-700/80 text-rose-200 border-rose-500/45'
                }`}
              >
                {reviewState.status === 'rejected'
                  ? '✕ Floor 1 Rejected / Revisions Needed'
                  : 'Reject / Request Revisions'}
              </button>

              {reviewState.status !== 'pending' && (
                <button
                  type="button"
                  onClick={() => handleDecision('pending')}
                  className="w-full px-4 py-2 rounded-lg border border-stone-700 hover:bg-navy-800 text-xs text-stone-300 transition"
                >
                  Reset Status to Pending
                </button>
              )}

              <div className="mt-1 rounded-lg bg-navy-950/80 border border-stone-800 px-3.5 py-2.5 text-xs text-stone-300">
                <div>
                  Current Status:{' '}
                  <strong
                    className={
                      reviewState.status === 'approved'
                        ? 'text-emerald-300'
                        : reviewState.status === 'rejected'
                        ? 'text-rose-300'
                        : 'text-champagne-300'
                    }
                  >
                    {reviewState.status.toUpperCase()}
                  </strong>
                </div>
                {reviewState.updatedAt && (
                  <div className="text-[11px] text-stone-400 mt-0.5">Recorded: {reviewState.updatedAt}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Zoom / Pan Lightbox Modal */}
      {activeView && (
        <div
          id="floor-1-zoom-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed view of ${activeView.title}`}
          className="fixed inset-0 z-50 bg-black/92 flex flex-col"
        >
          {/* Lightbox Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-navy-950/95 border-b border-stone-800">
            <div className="min-w-0">
              <div className="text-xs text-champagne-400 font-semibold">{activeView.indexLabel}</div>
              <div className="text-sm sm:text-base font-medium text-stone-100 truncate">{activeView.title}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => stepLightbox(-1)}
                className="px-2.5 py-1.5 rounded-md bg-navy-900 hover:bg-navy-800 border border-stone-700 text-xs text-stone-200"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() => stepLightbox(1)}
                className="px-2.5 py-1.5 rounded-md bg-navy-900 hover:bg-navy-800 border border-stone-700 text-xs text-stone-200"
              >
                Next →
              </button>
              <div className="h-5 w-px bg-stone-700 mx-1" />
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  setZoom((z) => {
                    const nz = Math.max(1, +(z - 0.5).toFixed(2));
                    if (nz === 1) setPan({ x: 0, y: 0 });
                    return nz;
                  })
                }
                className="px-2.5 py-1.5 rounded-md bg-navy-900 hover:bg-navy-800 border border-stone-700 text-xs font-semibold text-stone-100"
              >
                −
              </button>
              {[1, 1.5, 2.5, 4].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setZoom(preset);
                    if (preset === 1) setPan({ x: 0, y: 0 });
                  }}
                  className={`px-2 py-1.5 rounded-md text-xs border transition ${
                    Math.abs(zoom - preset) < 0.05
                      ? 'bg-champagne-400 text-navy-950 border-champagne-300 font-semibold'
                      : 'bg-navy-900 hover:bg-navy-800 text-stone-300 border-stone-700'
                  }`}
                >
                  {preset === 1 ? 'Fit' : `${Math.round(preset * 100)}%`}
                </button>
              ))}
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(2)))}
                className="px-2.5 py-1.5 rounded-md bg-navy-900 hover:bg-navy-800 border border-stone-700 text-xs font-semibold text-stone-100"
              >
                +
              </button>
              <button
                type="button"
                onClick={closeLightbox}
                className="ml-2 px-3.5 py-1.5 rounded-md bg-champagne-400 hover:bg-champagne-300 text-navy-950 text-xs font-semibold"
              >
                Close (ESC)
              </button>
            </div>
          </div>

          {/* Interactive Zoom/Pan Stage */}
          <div
            className={`flex-1 overflow-hidden flex items-center justify-center select-none ${
              zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
            }`}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.25 : -0.25;
              setZoom((z) => {
                const nz = Math.min(4, Math.max(1, +(z + delta).toFixed(2)));
                if (nz === 1) setPan({ x: 0, y: 0 });
                return nz;
              });
            }}
            onMouseDown={(e) => {
              if (zoom <= 1) return;
              draggingRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              };
            }}
            onMouseMove={(e) => {
              if (!draggingRef.current) return;
              setPan({
                x: draggingRef.current.origX + (e.clientX - draggingRef.current.startX),
                y: draggingRef.current.origY + (e.clientY - draggingRef.current.startY),
              });
            }}
            onMouseUp={() => {
              draggingRef.current = null;
            }}
            onMouseLeave={() => {
              draggingRef.current = null;
            }}
            onClick={() => {
              if (zoom === 1) setZoom(2);
            }}
          >
            <img
              src={activeView.src}
              alt={activeView.title}
              draggable={false}
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="max-w-[94vw] max-h-[84vh] object-contain transition-transform duration-75"
            />
          </div>

          <div className="px-4 py-2 bg-navy-950/90 border-t border-stone-800 text-center text-[11px] text-stone-400">
            Scroll wheel or use + / − buttons to zoom up to 400% • Drag to pan when zoomed • Arrow keys switch views
          </div>
        </div>
      )}
    </section>
  );
}
