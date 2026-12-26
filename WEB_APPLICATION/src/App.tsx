import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { SPAWN_PRESETS } from './config/zones';
import { APARTMENTS, ApartmentRecord } from './config/apartments';
import { APARTMENT_ROOM_WAYPOINTS } from './config/roomWaypoints';
import {
  ElevatorMotionRuntime,
  createInitialElevatorRuntime,
  snapshotElevator,
} from './config/elevator';
import { AppMode, ElevatorId, ElevatorSnapshot, ExploreViewMode, InteractionState, SpawnPreset } from './types/property';
import { DEFAULT_TIME_HOUR } from './config/timeOfDay';
import { SceneEnvironment } from './components/SceneEnvironment';
import { ExteriorWorld } from './components/ExteriorWorld';
import { InteractiveEntrance } from './components/InteractiveEntrance';
import { ElevatorApi, ElevatorSystem } from './components/ElevatorSystem';
import { FirstPersonController } from './components/FirstPersonController';
import { OrbitMasterplanController } from './components/OrbitMasterplanController';
import { HomeOverlay } from './components/HomeOverlay';
import { HudOverlay } from './components/HudOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import {
  ApartmentExplorerOverlay3D,
  ApartmentFilterState,
} from './components/ApartmentExplorerOverlay3D';
import {
  ApartmentEntryTransition,
  EntryStageLabel,
} from './components/ApartmentEntryTransition';
import {
  CinematicCloudIntro,
  HERO_REVEAL_POS,
  HERO_REVEAL_TARGET,
} from './components/CinematicCloudIntro';
import { ApartmentInfoCard } from './components/ApartmentInfoCard';
import { RoomTourController } from './components/RoomTourController';
import { RoomNavigationPanel } from './components/RoomNavigationPanel';

function HomeHeroCamera({ active }: { active: boolean }) {
  const { camera } = useThree();
  useEffect(() => {
    if (!active) return;
    camera.position.set(-54.0, 122.0, 162.0);
    camera.lookAt(0.0, 6.0, -22.0);
  }, [active, camera]);
  return null;
}
import {
  Floor1PreviewSection,
  Floor1ReviewState,
  loadFloor1ReviewState,
} from './components/Floor1PreviewSection';

export default function App() {
  const [mode, setMode] = useState<AppMode>('home');
  const [viewMode, setViewMode] = useState<ExploreViewMode>('orbit');
  const [timeHour, setTimeHour] = useState<number>(DEFAULT_TIME_HOUR);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [currentZone, setCurrentZone] = useState('Small City Masterplan — Aerial View');
  const [boomOpen, setBoomOpen] = useState(false);
  const [interactionHint, setInteractionHint] = useState<InteractionState | null>(null);
  const [activeCabId, setActiveCabId] = useState<ElevatorId | null>(null);
  const [playerFloor, setPlayerFloor] = useState(0);
  const [showFloor1Preview, setShowFloor1Preview] = useState(false);
  const [floor1Review, setFloor1Review] = useState<Floor1ReviewState>(() => loadFloor1ReviewState());
  const [elevatorSnapshots, setElevatorSnapshots] = useState<Record<ElevatorId, ElevatorSnapshot>>(() => ({
    west: snapshotElevator(createInitialElevatorRuntime('west', false)),
    east: snapshotElevator(createInitialElevatorRuntime('east', false)),
  }));
  const [spawnTrigger, setSpawnTrigger] = useState<{ preset: SpawnPreset; nonce: number }>({
    preset: SPAWN_PRESETS.aerialMasterplan,
    nonce: 0,
  });
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileInputRef = useRef({ moveX: 0, moveY: 0, lookDeltaX: 0, lookDeltaY: 0 });
  // Interactive Aerial Flat Selection & Direct Hall Explorer state
  const [hoveredApt, setHoveredApt] = useState<ApartmentRecord | null>(null);
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [selectedApt, setSelectedApt] = useState<ApartmentRecord | null>(null);
  const [transitioningApt, setTransitioningApt] = useState<ApartmentRecord | null>(null);
  const [entryStageLabel, setEntryStageLabel] = useState<EntryStageLabel | null>(null);
  const [cloudIntroActive, setCloudIntroActive] = useState(false);
  const [activeAptInWalk, setActiveAptInWalk] = useState<ApartmentRecord | null>(null);
  const [scrollTourActive, setScrollTourActive] = useState(false);
  const [activeRoomIndex, setActiveRoomIndex] = useState(0);
  const [aptFilters, setAptFilters] = useState<ApartmentFilterState>({
    tower: 'ALL',
    floor: 'ALL',
    type: 'ALL',
  });

  const activeRoomWaypoints = useMemo(
    () => (activeAptInWalk ? APARTMENT_ROOM_WAYPOINTS[activeAptInWalk.apartmentId] ?? [] : []),
    [activeAptInWalk]
  );

  const matchingApartmentCount = useMemo(
    () =>
      APARTMENTS.filter(
        (a) =>
          (aptFilters.tower === 'ALL' || a.tower === aptFilters.tower) &&
          (aptFilters.floor === 'ALL' || a.floor === aptFilters.floor) &&
          (aptFilters.type === 'ALL' || a.type === aptFilters.type)
      ).length,
    [aptFilters]
  );

  const handleHoverApartment = useCallback(
    (apt: ApartmentRecord | null, screenPos: { x: number; y: number } | null) => {
      setHoveredApt((prev) => (prev?.apartmentId === apt?.apartmentId ? prev : apt));
      setHoverScreenPos(screenPos);
    },
    []
  );

  const handleExploreApartment = useCallback((apt: ApartmentRecord) => {
    setHoveredApt(null);
    setHoverScreenPos(null);
    setSelectedApt(null);
    setActiveAptInWalk(null);
    setEntryStageLabel('Exterior Approach');
    setCurrentZone(`Flying to ${apt.tower} · Floor ${String(apt.floor).padStart(2, '0')} · Flat ${apt.flatNumber} Hall…`);
    setTransitioningApt(apt);
  }, []);

  const handleCloudIntroComplete = useCallback(() => {
    setCloudIntroActive(false);
    setViewMode('orbit');
    setCurrentZone(`${SPAWN_PRESETS.aerialMasterplan.label} — ${SPAWN_PRESETS.aerialMasterplan.subtitle}`);
    setSpawnTrigger((prev) => ({
      preset: {
        ...SPAWN_PRESETS.aerialMasterplan,
        position: HERO_REVEAL_POS,
        target: HERO_REVEAL_TARGET,
      },
      nonce: prev.nonce + 1,
    }));
  }, []);

  const requestLock = useCallback(() => {
    const el = canvasWrapRef.current?.querySelector('canvas');
    if (el && document.pointerLockElement !== el) {
      el.requestPointerLock?.();
    }
  }, []);

  const handleEntryTransitionComplete = useCallback(
    (apt: ApartmentRecord) => {
      const wps = APARTMENT_ROOM_WAYPOINTS[apt.apartmentId] ?? [];
      const hallWp = wps[0];
      const preset: SpawnPreset = {
        id: apt.apartmentId,
        label: `Floor ${String(apt.floor).padStart(2, '0')} — Flat ${apt.flatNumber}`,
        subtitle: `${apt.type === '1BHK' ? '1 BHK' : '2 BHK'} ${apt.direction} Hall`,
        viewMode: 'walk',
        position: hallWp ? hallWp.spawnPosition : apt.spawnPosition,
        yawRad: hallWp ? hallWp.yawRad : apt.yawRad,
        pitchRad: hallWp ? hallWp.pitchRad : apt.pitchRad,
      };
      setTransitioningApt(null);
      setActiveAptInWalk(apt);
      setActiveRoomIndex(0);
      setScrollTourActive(wps.length > 0);
      setViewMode('walk');
      setCurrentZone(`${preset.label} (${preset.subtitle})`);
      setSpawnTrigger((prev) => ({ preset, nonce: prev.nonce + 1 }));
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    },
    []
  );

  const handleSelectRoom = useCallback(
    (index: number) => {
      if (!activeAptInWalk || activeRoomWaypoints.length === 0) return;
      const clamped = Math.max(0, Math.min(activeRoomWaypoints.length - 1, index));
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      setActiveRoomIndex(clamped);
      setScrollTourActive(true);
      const wp = activeRoomWaypoints[clamped];
      if (wp) {
        setCurrentZone(
          `Floor ${String(activeAptInWalk.floor).padStart(2, '0')} — Flat ${activeAptInWalk.flatNumber} (${wp.fullLabel})`
        );
      }
    },
    [activeAptInWalk, activeRoomWaypoints]
  );

  const handleSwitchToWasdFromTour = useCallback(() => {
    if (!activeAptInWalk) return;
    const wp = activeRoomWaypoints[activeRoomIndex];
    setScrollTourActive(false);
    if (wp) {
      const preset: SpawnPreset = {
        id: `${activeAptInWalk.apartmentId}_${wp.id}`,
        label: `Floor ${String(activeAptInWalk.floor).padStart(2, '0')} — Flat ${activeAptInWalk.flatNumber}`,
        subtitle: wp.fullLabel,
        viewMode: 'walk',
        position: wp.spawnPosition,
        yawRad: wp.yawRad,
        pitchRad: wp.pitchRad,
      };
      setSpawnTrigger((prev) => ({ preset, nonce: prev.nonce + 1 }));
      setCurrentZone(`${preset.label} (${wp.fullLabel})`);
    }
    setTimeout(() => requestLock(), 80);
  }, [activeAptInWalk, activeRoomWaypoints, activeRoomIndex, requestLock]);

  const handleBackToAerialMasterplan = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setScrollTourActive(false);
    setActiveRoomIndex(0);
    setActiveAptInWalk(null);
    setSelectedApt(null);
    setHoveredApt(null);
    setTransitioningApt(null);
    setViewMode('orbit');
    setCurrentZone(`${SPAWN_PRESETS.aerialMasterplan.label} — ${SPAWN_PRESETS.aerialMasterplan.subtitle}`);
    setSpawnTrigger((prev) => ({ preset: SPAWN_PRESETS.aerialMasterplan, nonce: prev.nonce + 1 }));
  }, []);

  const elevatorRuntimesRef = useRef<Record<ElevatorId, ElevatorMotionRuntime>>({
    west: createInitialElevatorRuntime('west', false),
    east: createInitialElevatorRuntime('east', false),
  });
  const elevatorApiRef = useRef<ElevatorApi>({
    selectFloor: () => {},
    callToFloor: () => {},
    openDoors: () => {},
    closeDoors: () => {},
    toggleHallDoor: () => {},
  });

  const handleStartExplore = useCallback(
    (preset: SpawnPreset) => {
      const nextView: ExploreViewMode = preset.viewMode ?? 'walk';
      setViewMode(nextView);
      setMode('exploring');
      setCurrentZone(`${preset.label} — ${preset.subtitle}`);
      if (preset.id === 'aerialMasterplan') {
        setCloudIntroActive(true);
      } else {
        setCloudIntroActive(false);
        setSpawnTrigger((prev) => ({ preset, nonce: prev.nonce + 1 }));
      }
      if (nextView === 'walk') {
        setTimeout(() => requestLock(), 80);
      } else if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    },
    [requestLock]
  );

  const handleJumpToPreset = useCallback((preset: SpawnPreset) => {
    const nextView: ExploreViewMode = preset.viewMode ?? 'walk';
    setViewMode(nextView);
    setCurrentZone(`${preset.label} — ${preset.subtitle}`);
    setSpawnTrigger((prev) => ({ preset, nonce: prev.nonce + 1 }));
    if (nextView === 'orbit' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, []);

  const handleToggleViewMode = useCallback(() => {
    setViewMode((prev) => {
      const next: ExploreViewMode = prev === 'orbit' ? 'walk' : 'orbit';
      const targetPreset = next === 'orbit' ? SPAWN_PRESETS.aerialMasterplan : SPAWN_PRESETS.entrancePlaza;
      setCurrentZone(`${targetPreset.label} — ${targetPreset.subtitle}`);
      setSpawnTrigger((s) => ({ preset: targetPreset, nonce: s.nonce + 1 }));
      if (next === 'orbit' && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      return next;
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleInteract = useCallback(() => {
    if (interactionHint?.id === 'security_boom') {
      setBoomOpen((b) => !b);
    } else if (
      interactionHint?.id === 'elevator_hall' &&
      interactionHint.elevatorId &&
      interactionHint.floorIndex !== undefined
    ) {
      elevatorApiRef.current.toggleHallDoor(interactionHint.elevatorId, interactionHint.floorIndex);
    } else if (interactionHint?.id === 'elevator_cab') {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }, [interactionHint]);

  const handleSelectFloor = useCallback((id: ElevatorId, floor: number) => {
    elevatorApiRef.current.selectFloor(id, floor);
  }, []);

  const handleOpenElevatorDoors = useCallback((id: ElevatorId) => {
    elevatorApiRef.current.openDoors(id);
  }, []);

  const handleCloseElevatorDoors = useCallback((id: ElevatorId) => {
    elevatorApiRef.current.closeDoors(id);
  }, []);

  const handleExitToHome = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setMode('home');
  }, []);

  const handleOpenFloor1Preview = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setShowFloor1Preview(true);
  }, []);

  const handleUpdateFloor1Review = useCallback((next: Floor1ReviewState) => {
    setFloor1Review(next);
    try {
      localStorage.setItem('gv_floor1_bim_review_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const activeInteriorFloor = useMemo(() => {
    if (transitioningApt) return transitioningApt.floor;
    if (activeAptInWalk) return activeAptInWalk.floor;
    if (viewMode === 'walk' && playerFloor >= 1 && playerFloor <= 10) return playerFloor;
    return null;
  }, [transitioningApt, activeAptInWalk, viewMode, playerFloor]);

  const activeCabSnapshot = activeCabId ? elevatorSnapshots[activeCabId] : null;

  return (
    <div ref={canvasWrapRef} className="relative w-full h-full bg-navy-950">
      <LoadingScreen />

      <Canvas
        shadows="percentage"
        dpr={[1, 1.25]}
        camera={{ fov: 56, near: 0.25, far: 1100, position: [-54.0, 122.0, 162.0] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        onClick={() => {
          if (mode === 'exploring' && viewMode === 'walk' && !pointerLocked && !showFloor1Preview && !scrollTourActive) {
            requestLock();
          }
        }}
      >
        <HomeHeroCamera active={mode === 'home' && !showFloor1Preview} />
        <CinematicCloudIntro
          active={mode === 'exploring' && cloudIntroActive && !showFloor1Preview}
          onComplete={handleCloudIntroComplete}
        />
        <OrbitMasterplanController
          active={mode === 'exploring' && viewMode === 'orbit' && !showFloor1Preview && !transitioningApt && !cloudIntroActive}
          cameraTrigger={spawnTrigger}
        />
        <ApartmentExplorerOverlay3D
          active={mode === 'exploring' && viewMode === 'orbit' && !showFloor1Preview && !transitioningApt && !cloudIntroActive}
          filters={aptFilters}
          hoveredId={hoveredApt?.apartmentId ?? null}
          selectedId={selectedApt?.apartmentId ?? null}
          onHoverChange={handleHoverApartment}
          onSelectApartment={setSelectedApt}
        />
        <ApartmentEntryTransition
          targetApartment={transitioningApt}
          onStageChange={setEntryStageLabel}
          onComplete={(apt) => {
            setEntryStageLabel(null);
            handleEntryTransitionComplete(apt);
          }}
        />
        <RoomTourController
          active={mode === 'exploring' && viewMode === 'walk' && scrollTourActive && !showFloor1Preview}
          waypoints={activeRoomWaypoints}
          activeRoomIndex={activeRoomIndex}
          onChangeRoomIndex={handleSelectRoom}
        />
        <SceneEnvironment timeHour={timeHour} />

        <Suspense fallback={null}>
          <Physics gravity={[0, -9.81, 0]}>
            <ExteriorWorld timeHour={timeHour} visibleInteriorFloor={activeInteriorFloor} />
            <InteractiveEntrance boomOpen={boomOpen} />
            <ElevatorSystem
              runtimesRef={elevatorRuntimesRef}
              apiRef={elevatorApiRef}
              onSnapshotChange={setElevatorSnapshots}
              activePlayerFloor={playerFloor}
            />
            <FirstPersonController
              active={mode === 'exploring' && viewMode === 'walk' && !showFloor1Preview && !scrollTourActive}
              spawnTrigger={spawnTrigger}
              boomOpen={boomOpen}
              elevatorRuntimesRef={elevatorRuntimesRef}
              elevatorApiRef={elevatorApiRef}
              onToggleBoom={() => setBoomOpen((b) => !b)}
              onZoneChange={setCurrentZone}
              onInteractionHint={setInteractionHint}
              onPointerLockChange={setPointerLocked}
              onCabPresenceChange={setActiveCabId}
              onPlayerFloorChange={setPlayerFloor}
              mobileInputRef={mobileInputRef}
            />
          </Physics>
        </Suspense>
      </Canvas>

      {mode === 'home' && !showFloor1Preview && (
        <HomeOverlay
          onStartExplore={handleStartExplore}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenFloor1Preview={handleOpenFloor1Preview}
          floor1Status={floor1Review.status}
        />
      )}

      {mode === 'exploring' && !showFloor1Preview && !cloudIntroActive && (
        <HudOverlay
          currentZone={currentZone}
          viewMode={viewMode}
          timeHour={timeHour}
          pointerLocked={pointerLocked || scrollTourActive}
          interactionHint={interactionHint}
          doorsOpen={false}
          boomOpen={boomOpen}
          activeCabSnapshot={activeCabSnapshot}
          onSelectFloor={handleSelectFloor}
          onOpenElevatorDoors={handleOpenElevatorDoors}
          onCloseElevatorDoors={handleCloseElevatorDoors}
          onJumpToPreset={handleJumpToPreset}
          onToggleViewMode={handleToggleViewMode}
          onChangeTimeHour={setTimeHour}
          onRequestLock={requestLock}
          onToggleFullscreen={handleToggleFullscreen}
          onInteract={handleInteract}
          onExitToHome={handleExitToHome}
          onOpenFloor1Preview={handleOpenFloor1Preview}
          floor1Status={floor1Review.status}
        />
      )}

      {mode === 'exploring' && cloudIntroActive && !showFloor1Preview && (
        <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-8">
          <div className="text-center mt-10">
            <div
              style={{ color: '#C8A96A' }}
              className="text-[11px] font-semibold uppercase tracking-[0.38em] drop-shadow-md"
            >
              Welcome To
            </div>
            <h2
              style={{ color: '#F8FAFC' }}
              className="mt-2 font-serif text-3xl md:text-5xl tracking-[0.14em] drop-shadow-2xl"
            >
              GREEN VALLEY RESIDENCES
            </h2>
          </div>
          <div className="flex items-center justify-end">
            <button
              type="button"
              id="btn-skip-cloud-intro"
              onClick={handleCloudIntroComplete}
              style={{
                backgroundColor: 'rgba(17, 24, 39, 0.85)',
                borderColor: 'rgba(200, 169, 106, 0.55)',
                color: '#F8FAFC',
              }}
              className="pointer-events-auto rounded-xl border px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] shadow-2xl backdrop-blur-md transition hover:bg-[#24324A]"
            >
              Skip Intro →
            </button>
          </div>
        </div>
      )}

      {mode === 'exploring' && transitioningApt && !showFloor1Preview && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 pointer-events-auto">
          <div
            style={{
              backgroundColor: 'rgba(17, 24, 39, 0.90)',
              borderColor: 'rgba(200, 169, 106, 0.55)',
            }}
            className="rounded-full border px-5 py-2 text-xs font-medium tracking-wide text-[#F8FAFC] shadow-2xl backdrop-blur-md flex items-center gap-2.5"
          >
            <span className="inline-block w-2 h-2 rounded-full bg-[#C8A96A] animate-pulse" />
            <span style={{ color: '#C8A96A' }} className="font-semibold uppercase tracking-wider text-[10px]">
              {entryStageLabel ?? 'Approaching'}
            </span>
            <span style={{ color: '#AAB4C5' }}>
              · Floor {String(transitioningApt.floor).padStart(2, '0')} · Flat {transitioningApt.flatNumber}
            </span>
          </div>
          <button
            type="button"
            id="btn-skip-entry-flight"
            onClick={() => {
              const apt = transitioningApt;
              setEntryStageLabel(null);
              handleEntryTransitionComplete(apt);
            }}
            style={{
              backgroundColor: 'rgba(23, 32, 51, 0.90)',
              borderColor: 'rgba(200, 169, 106, 0.40)',
              color: '#C8A96A',
            }}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-wider shadow-xl backdrop-blur-md transition hover:bg-[#24324A]"
          >
            Skip
          </button>
        </div>
      )}

      {mode === 'exploring' && viewMode === 'orbit' && !showFloor1Preview && !cloudIntroActive && (
        <ApartmentInfoCard
          hoveredApt={hoveredApt}
          hoverScreenPos={hoverScreenPos}
          selectedApt={selectedApt}
          filters={aptFilters}
          matchingCount={matchingApartmentCount}
          isTransitioning={Boolean(transitioningApt)}
          onChangeFilters={setAptFilters}
          onExploreApartment={handleExploreApartment}
          onCloseSelected={() => setSelectedApt(null)}
        />
      )}

      {mode === 'exploring' && viewMode === 'walk' && activeAptInWalk && activeRoomWaypoints.length > 0 && !showFloor1Preview && (
        <RoomNavigationPanel
          apartment={activeAptInWalk}
          waypoints={activeRoomWaypoints}
          activeRoomIndex={activeRoomIndex}
          isScrollTourActive={scrollTourActive}
          onSelectRoom={handleSelectRoom}
          onPrevRoom={() => handleSelectRoom(activeRoomIndex - 1)}
          onNextRoom={() => handleSelectRoom(activeRoomIndex + 1)}
          onSwitchToWasd={handleSwitchToWasdFromTour}
          onResumeScrollTour={() => handleSelectRoom(activeRoomIndex)}
          onExitFlat={handleBackToAerialMasterplan}
        />
      )}

      {showFloor1Preview && (
        <Floor1PreviewSection
          reviewState={floor1Review}
          onUpdateReview={handleUpdateFloor1Review}
          onClose={() => setShowFloor1Preview(false)}
          onWalkFloor1={() => {
            setShowFloor1Preview(false);
            handleStartExplore(SPAWN_PRESETS.floor1Structure);
          }}
        />
      )}
    </div>
  );
}
