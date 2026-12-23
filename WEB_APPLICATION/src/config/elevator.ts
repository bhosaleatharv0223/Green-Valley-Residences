import { ElevatorId, ElevatorPhase, ElevatorSnapshot } from '../types/property';

export interface FloorSpec {
  index: number;
  code: string;
  name: string;
  /** Top surface elevation in Three.js Y (= Blender Z) directly measured from STEP_07_ELEVATOR_READY.blend */
  elevationY: number;
  unitLeft: string | null;
  unitRight: string | null;
}

export const FLOOR_SPECS: FloorSpec[] = [
  { index: 0,  code: 'G',  name: 'Ground Floor — Grand Lobby',       elevationY: 0.2800,  unitLeft: null,          unitRight: null },
  { index: 1,  code: '1',  name: 'Floor 1 (6-Unit Typical Floor)',   elevationY: 3.6576,  unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 2,  code: '2',  name: 'Floor 2 (6-Unit Typical Floor)',   elevationY: 6.8580,  unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 3,  code: '3',  name: 'Floor 3 (6-Unit Typical Floor)',   elevationY: 10.0584, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 4,  code: '4',  name: 'Floor 4 (6-Unit Typical Floor)',   elevationY: 13.2588, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 5,  code: '5',  name: 'Floor 5 (6-Unit Typical Floor)',   elevationY: 16.4592, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 6,  code: '6',  name: 'Floor 6 (6-Unit Typical Floor)',   elevationY: 19.6596, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 7,  code: '7',  name: 'Floor 7 (6-Unit Typical Floor)',   elevationY: 22.8600, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 8,  code: '8',  name: 'Floor 8 (6-Unit Typical Floor)',   elevationY: 26.0604, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 9,  code: '9',  name: 'Floor 9 (6-Unit Typical Floor)',   elevationY: 29.2608, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
  { index: 10, code: '10', name: 'Floor 10 (6-Unit Typical Floor)',  elevationY: 32.4612, unitLeft: 'Flats 01–03', unitRight: 'Flats 04–06' },
];

export const SHAFT_CONFIG: Record<ElevatorId, { id: ElevatorId; label: string; x: number; cabZ: number; doorZ: number; indZ: number }> = {
  west: { id: 'west', label: 'Lift 1 (West)', x: -4.7244, cabZ: -0.9361, doorZ: -1.9389, indZ: -2.126 },
  east: { id: 'east', label: 'Lift 2 (East)', x: -2.0574, cabZ: -0.9361, doorZ: -1.9389, indZ: -2.126 },
};

export const ELEVATOR_PHYSICS = {
  /** Coplanar flush floor alignment (0.000m threshold lip) with Ground & F01..F10 corridors */
  cabFloorTopOffset: 0.0,
  /** Player capsule bottom-to-center offset (halfHeight 0.53 + radius 0.32) */
  playerCapsuleCenterOffset: 0.85,
  /** Smooth travel kinematics: acceleration (m/s^2) and cruise velocity (m/s) */
  accel: 2.2,
  maxSpeed: 3.2,
  doorSpeed: 0.95, // full open/close in ~1.05s
  doorSlideDistance: 0.54,
};

export interface ElevatorMotionRuntime {
  id: ElevatorId;
  label: string;
  phase: ElevatorPhase;
  currentFloor: number;
  targetFloor: number;
  displayFloor: number;
  direction: -1 | 0 | 1;
  cabY: number;
  prevCabY: number;
  doorProgress: number; // 0 = closed, 1 = open
  wantDoorsOpenAfterArrival: boolean;
  pendingTargetFloor: number | null;
  highlightedFloor: number | null;
  // Kinematic trip state
  tripStartY: number;
  tripEndY: number;
  tripElapsed: number;
  tripTotalTime: number;
  tripAccelTime: number;
  tripCruiseTime: number;
  tripPeakSpeed: number;
}

export function createInitialElevatorRuntime(id: ElevatorId, initialOpen = false): ElevatorMotionRuntime {
  return {
    id,
    label: SHAFT_CONFIG[id].label,
    phase: 'idle',
    currentFloor: 0,
    targetFloor: 0,
    displayFloor: 0,
    direction: 0,
    cabY: FLOOR_SPECS[0].elevationY,
    prevCabY: FLOOR_SPECS[0].elevationY,
    doorProgress: initialOpen ? 1 : 0,
    wantDoorsOpenAfterArrival: false,
    pendingTargetFloor: null,
    highlightedFloor: null,
    tripStartY: FLOOR_SPECS[0].elevationY,
    tripEndY: FLOOR_SPECS[0].elevationY,
    tripElapsed: 0,
    tripTotalTime: 0,
    tripAccelTime: 0,
    tripCruiseTime: 0,
    tripPeakSpeed: 0,
  };
}

export function computeTrapezoidProfile(distance: number, accel: number, maxSpeed: number) {
  const absD = Math.abs(distance);
  if (absD < 0.001) {
    return { tAccel: 0, tCruise: 0, tTotal: 0, vPeak: 0 };
  }
  const dMinFull = (maxSpeed * maxSpeed) / accel;
  if (absD >= dMinFull) {
    const tAccel = maxSpeed / accel;
    const dCruise = absD - dMinFull;
    const tCruise = dCruise / maxSpeed;
    return { tAccel, tCruise, tTotal: 2 * tAccel + tCruise, vPeak: maxSpeed };
  }
  // Triangular smooth accel/decel for single-floor hops
  const tAccel = Math.sqrt(absD / accel);
  return { tAccel, tCruise: 0, tTotal: 2 * tAccel, vPeak: accel * tAccel };
}

export function sampleTrapezoidPosition(rt: ElevatorMotionRuntime): number {
  const t = Math.min(Math.max(rt.tripElapsed, 0), rt.tripTotalTime);
  const sign = rt.tripEndY >= rt.tripStartY ? 1 : -1;
  const a = ELEVATOR_PHYSICS.accel;
  const { tripAccelTime: ta, tripCruiseTime: tc, tripPeakSpeed: vp, tripTotalTime: tt } = rt;
  if (tt <= 0) return rt.tripEndY;

  let dist = 0;
  if (t <= ta) {
    dist = 0.5 * a * t * t;
  } else if (t <= ta + tc) {
    dist = 0.5 * a * ta * ta + vp * (t - ta);
  } else {
    const tRem = Math.max(0, tt - t);
    const totalD = Math.abs(rt.tripEndY - rt.tripStartY);
    dist = totalD - 0.5 * a * tRem * tRem;
  }
  return rt.tripStartY + sign * dist;
}

export function nearestFloorIndex(cabY: number): number {
  let best = 0;
  let bestDiff = Infinity;
  for (const f of FLOOR_SPECS) {
    const d = Math.abs(cabY - f.elevationY);
    if (d < bestDiff) {
      bestDiff = d;
      best = f.index;
    }
  }
  return best;
}

export function isInsideCab(px: number, py: number, pz: number, id: ElevatorId, cabY: number): boolean {
  const sx = SHAFT_CONFIG[id].x;
  const insideX = Math.abs(px - sx) < 0.94;
  const insideZ = pz <= -0.16 && pz >= -1.72;
  const cabFloorWorldY = cabY + ELEVATOR_PHYSICS.cabFloorTopOffset;
  const insideY = Math.abs(py - (cabFloorWorldY + ELEVATOR_PHYSICS.playerCapsuleCenterOffset)) < 1.05;
  return insideX && insideZ && insideY;
}

export function detectLandingFloor(px: number, py: number, pz: number): { id: ElevatorId; floor: number } | null {
  if (pz > -1.90 || pz < -3.85) return null;
  // Find nearest floor by player capsule elevation
  let bestFloor: FloorSpec | null = null;
  let bestDiff = Infinity;
  for (const f of FLOOR_SPECS) {
    const expectedCenterY = f.elevationY + ELEVATOR_PHYSICS.playerCapsuleCenterOffset;
    const d = Math.abs(py - expectedCenterY);
    if (d < bestDiff) {
      bestDiff = d;
      bestFloor = f;
    }
  }
  if (!bestFloor || bestDiff > 1.25) return null;

  const dWest = Math.hypot(px - SHAFT_CONFIG.west.x, pz - SHAFT_CONFIG.west.doorZ);
  const dEast = Math.hypot(px - SHAFT_CONFIG.east.x, pz - SHAFT_CONFIG.east.doorZ);
  if (dWest < 1.65 && dWest <= dEast) return { id: 'west', floor: bestFloor.index };
  if (dEast < 1.65) return { id: 'east', floor: bestFloor.index };
  return null;
}

export function snapshotElevator(rt: ElevatorMotionRuntime): ElevatorSnapshot {
  return {
    id: rt.id,
    label: rt.label,
    currentFloor: rt.currentFloor,
    targetFloor: rt.targetFloor,
    displayFloor: rt.displayFloor,
    direction: rt.direction,
    phase: rt.phase,
    doorsOpen: rt.doorProgress > 0.75,
    doorProgress: rt.doorProgress,
    cabY: rt.cabY,
    highlightedFloor: rt.highlightedFloor,
  };
}
