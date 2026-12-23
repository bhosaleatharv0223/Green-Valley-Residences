import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { ApartmentRecord } from '../config/apartments';

interface ApartmentEntryTransitionProps {
  targetApartment: ApartmentRecord | null;
  onComplete: (apt: ApartmentRecord) => void;
}

const DURATION_SEC = 2.0;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Smooth 2.0-second cinematic camera flight from the current aerial position
 * straight into the selected apartment's HALL entrance at eye height (1.65 m).
 */
export function ApartmentEntryTransition({
  targetApartment,
  onComplete,
}: ApartmentEntryTransitionProps) {
  const { camera } = useThree();
  const elapsedRef = useRef(0);
  const activeRef = useRef(false);
  const startPosRef = useRef(new THREE.Vector3());
  const startLookRef = useRef(new THREE.Vector3());
  const midPosRef = useRef(new THREE.Vector3());
  const endPosRef = useRef(new THREE.Vector3());
  const endLookRef = useRef(new THREE.Vector3());
  const tempPos = useRef(new THREE.Vector3());
  const tempLook = useRef(new THREE.Vector3());

  useEffect(() => {
    if (!targetApartment) {
      activeRef.current = false;
      return;
    }

    startPosRef.current.copy(camera.position);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    startLookRef.current.copy(camera.position).add(dir.multiplyScalar(25));

    const [ex, ey, ez] = targetApartment.entryPosition;
    const [tx, ty, tz] = targetApartment.entryTarget;
    endPosRef.current.set(ex, ey, ez);
    endLookRef.current.set(tx, ty, tz);

    // Smooth curved arc waypoint outside the flat elevation to prevent wall clipping during approach
    midPosRef.current.set(
      (startPosRef.current.x + ex) * 0.5,
      Math.max(startPosRef.current.y * 0.55 + ey * 0.45, ey + 6.0),
      (startPosRef.current.z + ez) * 0.5 + (ez >= 0 ? 12 : -12)
    );

    elapsedRef.current = 0;
    activeRef.current = true;
  }, [targetApartment, camera]);

  useFrame((_, delta) => {
    if (!activeRef.current || !targetApartment) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const rawT = Math.min(1, elapsedRef.current / DURATION_SEC);
    const t = easeInOutCubic(rawT);
    const inv = 1 - t;

    // Quadratic Bezier curve for graceful swoop into the hall
    tempPos.current
      .set(0, 0, 0)
      .addScaledVector(startPosRef.current, inv * inv)
      .addScaledVector(midPosRef.current, 2 * inv * t)
      .addScaledVector(endPosRef.current, t * t);

    tempLook.current.lerpVectors(startLookRef.current, endLookRef.current, t);

    camera.position.copy(tempPos.current);
    camera.lookAt(tempLook.current);

    if (rawT >= 1) {
      activeRef.current = false;
      onComplete(targetApartment);
    }
  });

  return null;
}
