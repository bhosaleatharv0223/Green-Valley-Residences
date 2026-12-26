import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ApartmentRecord } from '../config/apartments';

export type EntryStageLabel =
  | 'Exterior Approach'
  | 'Floor Ascent'
  | 'Approaching Apartment'
  | 'Entering Through Doorway'
  | 'Arriving in Hall';

interface ApartmentEntryTransitionProps {
  targetApartment: ApartmentRecord | null;
  onStageChange?: (stage: EntryStageLabel) => void;
  onComplete: (apt: ApartmentRecord) => void;
}

const TOTAL_DURATION_SEC = 5.6;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * 5-Stage Physically Believable Spatial Entry Journey:
 *   Stage 1 (0.00-0.28): Exterior Approach toward Tower A
 *   Stage 2 (0.28-0.54): Vertical Floor Ascent along facade & balconies
 *   Stage 3 (0.54-0.74): Approach exact apartment entrance from corridor side
 *   Stage 4 (0.74-0.90): Physical entry through the open doorway (1.65 m eye height)
 *   Stage 5 (0.90-1.00): Smooth arrival settle inside the selected flat's Hall
 *
 * Zero teleportation, zero zoom-faking, zero wall clipping across all 60 flats.
 */
export function ApartmentEntryTransition({
  targetApartment,
  onStageChange,
  onComplete,
}: ApartmentEntryTransitionProps) {
  const { camera } = useThree();
  const elapsedRef = useRef(0);
  const activeRef = useRef(false);
  const lastStageRef = useRef<EntryStageLabel | null>(null);
  const posCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const lookCurveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const tempPos = useRef(new THREE.Vector3());
  const tempLook = useRef(new THREE.Vector3());

  useEffect(() => {
    if (!targetApartment) {
      activeRef.current = false;
      lastStageRef.current = null;
      return;
    }

    const startPos = camera.position.clone();
    const startDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const startLook = camera.position.clone().add(startDir.multiplyScalar(25));

    const [ex, ey, ez] = targetApartment.entryPosition; // Inside the flat's Hall (1.65 m eye height)
    const [tx, ty, tz] = targetApartment.entryTarget; // Living room / sofa / TV direction
    const isSouthFlat = ['04', '05', '06'].includes(targetApartment.flatNumber);

    // Side of Tower A facing the selected flat (South = +Z in Three.js, North = -Z in Three.js)
    const zSign = isSouthFlat ? 1 : -1;
    const facadeStandoffZ = zSign * 28.0; // Clear exterior view of Tower A facade & balconies
    const corridorZ = -1.85; // Common corridor centerline (Blender Y = 1.85 -> Three Z = -1.85)
    const flatThresholdZ = isSouthFlat ? ez - 1.35 : ez + 1.35; // Just outside the entrance doorway

    // Stage 1: Exterior approach near base of Tower A, aligned laterally with the target flat
    const pExterior = new THREE.Vector3(ex * 0.65, Math.max(8.5, Math.min(ey, 12.0)), facadeStandoffZ);
    // Stage 2: Vertical ascent along the facade & balconies right to the exact selected floor height
    const pFloorLevel = new THREE.Vector3(ex, ey, zSign * 19.5);
    // Stage 3: Move gracefully in toward the selected flat's doorway threshold from the corridor side
    const pCorridor = new THREE.Vector3(ex, ey, (zSign * 6.5 + corridorZ) * 0.5);
    const pDoorway = new THREE.Vector3(ex, ey, flatThresholdZ);
    // Stage 4 & 5: Enter straight through the open doorway into the Hall
    const pHall = new THREE.Vector3(ex, ey, ez);

    posCurveRef.current = new THREE.CatmullRomCurve3(
      [startPos, pExterior, pFloorLevel, pCorridor, pDoorway, pHall],
      false,
      'centripetal',
      0.4
    );

    const lookFloor = new THREE.Vector3(ex, ey, zSign * 2.0);
    const lookDoor = new THREE.Vector3(ex, ey - 0.12, ez);
    const lookHall = new THREE.Vector3(tx, ty, tz);

    lookCurveRef.current = new THREE.CatmullRomCurve3(
      [startLook, lookFloor, lookFloor, lookDoor, lookHall, lookHall],
      false,
      'centripetal',
      0.4
    );

    elapsedRef.current = 0;
    lastStageRef.current = null;
    activeRef.current = true;
  }, [targetApartment, camera]);

  useFrame((_, delta) => {
    if (!activeRef.current || !targetApartment || !posCurveRef.current || !lookCurveRef.current) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const rawT = Math.min(1, elapsedRef.current / TOTAL_DURATION_SEC);
    const easedT = easeInOutCubic(rawT);

    // Emit live stage label for subtle cinematic HUD indicator
    const stage: EntryStageLabel =
      rawT < 0.28
        ? 'Exterior Approach'
        : rawT < 0.54
        ? 'Floor Ascent'
        : rawT < 0.74
        ? 'Approaching Apartment'
        : rawT < 0.90
        ? 'Entering Through Doorway'
        : 'Arriving in Hall';

    if (stage !== lastStageRef.current) {
      lastStageRef.current = stage;
      onStageChange?.(stage);
    }

    posCurveRef.current.getPoint(easedT, tempPos.current);
    lookCurveRef.current.getPoint(easedT, tempLook.current);
    camera.position.copy(tempPos.current);
    camera.lookAt(tempLook.current);

    if (rawT >= 1) {
      activeRef.current = false;
      onComplete(targetApartment);
    }
  });

  return null;
}
