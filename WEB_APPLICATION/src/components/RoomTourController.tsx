import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomWaypoint } from '../config/roomWaypoints';

interface RoomTourControllerProps {
  active: boolean;
  waypoints: RoomWaypoint[];
  activeRoomIndex: number;
  onChangeRoomIndex: (nextIndex: number) => void;
}

const TRANSITION_DURATION_SEC = 1.45;
const SCROLL_COOLDOWN_MS = 450;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Smooth CatmullRomCurve3 + Quaternion slerp camera controller for
 * "SCROLL TO EXPLORE" room-by-room walkthrough inside any 1BHK or 2BHK apartment.
 */
export function RoomTourController({
  active,
  waypoints,
  activeRoomIndex,
  onChangeRoomIndex,
}: RoomTourControllerProps) {
  const { camera } = useThree();
  const curveRef = useRef<THREE.CatmullRomCurve3 | null>(null);
  const startQuatRef = useRef(new THREE.Quaternion());
  const endQuatRef = useRef(new THREE.Quaternion());
  const elapsedRef = useRef(0);
  const animatingRef = useRef(false);
  const lastIndexRef = useRef<number>(-1);
  const lastScrollTimeRef = useRef(0);
  const tempPos = useRef(new THREE.Vector3());
  const lookMat = useRef(new THREE.Matrix4());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));

  // Build smooth CatmullRomCurve3 + target Quaternion whenever room index changes
  useEffect(() => {
    if (!active || waypoints.length === 0) {
      animatingRef.current = false;
      return;
    }
    const safeIdx = Math.max(0, Math.min(waypoints.length - 1, activeRoomIndex));
    const wp = waypoints[safeIdx];

    const endPos = new THREE.Vector3(...wp.position);
    const endTarget = new THREE.Vector3(...wp.target);
    lookMat.current.lookAt(endPos, endTarget, upVec.current);
    endQuatRef.current.setFromRotationMatrix(lookMat.current);

    if (lastIndexRef.current === -1 || lastIndexRef.current === safeIdx) {
      // Snap cleanly if just entering Scroll Tour from the hall entry transition
      curveRef.current = null;
      animatingRef.current = false;
      camera.position.copy(endPos);
      camera.quaternion.copy(endQuatRef.current);
    } else {
      const startPos = camera.position.clone();
      // Intermediate waypoint keeps camera strictly at eye level along a gentle arc
      const midPos = startPos.clone().lerp(endPos, 0.5);
      midPos.y = Math.max(startPos.y, endPos.y);
      curveRef.current = new THREE.CatmullRomCurve3([startPos, midPos, endPos]);
      startQuatRef.current.copy(camera.quaternion);
      elapsedRef.current = 0;
      animatingRef.current = true;
    }

    lastIndexRef.current = safeIdx;
  }, [active, waypoints, activeRoomIndex, camera]);

  // Reset tracking when leaving tour mode
  useEffect(() => {
    if (!active) {
      lastIndexRef.current = -1;
      animatingRef.current = false;
    }
  }, [active]);

  // Mouse wheel listener (Scroll Down -> Next room, Scroll Up -> Previous room)
  useEffect(() => {
    if (!active || waypoints.length === 0) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - lastScrollTimeRef.current < SCROLL_COOLDOWN_MS) return;
      if (Math.abs(e.deltaY) < 12) return;

      lastScrollTimeRef.current = now;
      if (e.deltaY > 0) {
        if (activeRoomIndex < waypoints.length - 1) {
          onChangeRoomIndex(activeRoomIndex + 1);
        }
      } else {
        if (activeRoomIndex > 0) {
          onChangeRoomIndex(activeRoomIndex - 1);
        }
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [active, waypoints.length, activeRoomIndex, onChangeRoomIndex]);

  // Delta-time smooth animation loop
  useFrame((_, delta) => {
    if (!active || !animatingRef.current || !curveRef.current) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const rawT = Math.min(1, elapsedRef.current / TRANSITION_DURATION_SEC);
    const easedT = easeInOutCubic(rawT);

    curveRef.current.getPoint(easedT, tempPos.current);
    camera.position.copy(tempPos.current);
    camera.quaternion.slerpQuaternions(startQuatRef.current, endQuatRef.current, easedT);

    if (rawT >= 1) {
      animatingRef.current = false;
      curveRef.current = null;
    }
  });

  return null;
}
