import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { RigidBody, CapsuleCollider, RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { INTERACTION_POINTS, detectZone } from '../config/zones';
import {
  ELEVATOR_PHYSICS,
  ElevatorMotionRuntime,
  FLOOR_SPECS,
  detectLandingFloor,
  isInsideCab,
} from '../config/elevator';
import { ElevatorId, InteractionState, SpawnPreset } from '../types/property';
import { ElevatorApi } from './ElevatorSystem';

interface FirstPersonControllerProps {
  active: boolean;
  spawnTrigger: { preset: SpawnPreset; nonce: number };
  boomOpen: boolean;
  elevatorRuntimesRef: React.MutableRefObject<Record<ElevatorId, ElevatorMotionRuntime>>;
  elevatorApiRef: React.MutableRefObject<ElevatorApi>;
  onToggleBoom: () => void;
  onZoneChange: (zone: string) => void;
  onInteractionHint: (hint: InteractionState | null) => void;
  onPointerLockChange: (locked: boolean) => void;
  onCabPresenceChange: (cabId: ElevatorId | null) => void;
  onPlayerFloorChange: (floor: number) => void;
  mobileInputRef: React.MutableRefObject<{ moveX: number; moveY: number; lookDeltaX: number; lookDeltaY: number }>;
}

const WALK_SPEED = 4.2;
const SPRINT_SPEED = 7.4;
const EYE_OFFSET = 0.82; // capsule half-height (0.53) + radius (0.32) = 0.85 bottom -> 0.85 + 0.82 = 1.67m eye height

export function FirstPersonController({
  active,
  spawnTrigger,
  boomOpen,
  elevatorRuntimesRef,
  elevatorApiRef,
  onToggleBoom,
  onZoneChange,
  onInteractionHint,
  onPointerLockChange,
  onCabPresenceChange,
  onPlayerFloorChange,
  mobileInputRef,
}: FirstPersonControllerProps) {
  const { camera } = useThree();
  const bodyRef = useRef<RapierRigidBody | null>(null);

  const keys = useRef<Record<string, boolean>>({});
  const yaw = useRef(spawnTrigger.preset.yawRad);
  const pitch = useRef(spawnTrigger.preset.pitchRad ?? 0);
  const velSmooth = useRef(new THREE.Vector2(0, 0));
  const lastZone = useRef('');
  const lastHintSig = useRef('');
  const lastCabId = useRef<ElevatorId | null>(null);
  const lastPlayerFloor = useRef(0);

  const nearbyTarget = useRef<{
    type: 'main_entrance' | 'security_boom' | 'elevator_hall' | 'elevator_cab' | 'hinged_door';
    elevatorId?: ElevatorId;
    floor?: number;
    doorName?: string;
  } | null>(null);

  // Teleport cleanly whenever a walk spawn preset is chosen
  useEffect(() => {
    const rb = bodyRef.current;
    if (!rb) return;
    if (!active || spawnTrigger.preset.viewMode === 'orbit') {
      rb.setGravityScale(0, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }
    rb.setGravityScale(1, true);
    const [sx, sy, sz] = spawnTrigger.preset.position;
    rb.setTranslation({ x: sx, y: sy, z: sz }, true);
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    yaw.current = spawnTrigger.preset.yawRad;
    pitch.current = spawnTrigger.preset.pitchRad ?? 0;
    velSmooth.current.set(0, 0);
  }, [active, spawnTrigger]);

  // Keyboard & Pointer Lock listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (!active) return;

      if (e.code === 'KeyE' || e.key.toLowerCase() === 'e') {
        if (e.repeat) return;
        const tgt = nearbyTarget.current;
        if (tgt?.type === 'security_boom') {
          e.preventDefault();
          onToggleBoom();
        } else if (tgt?.type === 'elevator_hall' && tgt.elevatorId !== undefined && tgt.floor !== undefined) {
          e.preventDefault();
          elevatorApiRef.current.toggleHallDoor(tgt.elevatorId, tgt.floor);
        } else if (tgt?.type === 'elevator_cab') {
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
        }
      }
      if (e.code === 'KeyF') {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!active || document.pointerLockElement === null) return;
      const sensitivity = 0.0021;
      yaw.current -= e.movementX * sensitivity;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current - e.movementY * sensitivity,
        -Math.PI * 0.44,
        Math.PI * 0.44
      );
    };

    const onLockChange = () => {
      onPointerLockChange(document.pointerLockElement !== null);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onLockChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onLockChange);
    };
  }, [active, onToggleBoom, onPointerLockChange, elevatorApiRef]);

  useFrame((_, delta) => {
    const rb = bodyRef.current;
    if (!rb) return;
    const dt = Math.min(delta, 0.05);

    if (active && (mobileInputRef.current.lookDeltaX !== 0 || mobileInputRef.current.lookDeltaY !== 0)) {
      yaw.current -= mobileInputRef.current.lookDeltaX * 0.004;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current - mobileInputRef.current.lookDeltaY * 0.004,
        -Math.PI * 0.44,
        Math.PI * 0.44
      );
      mobileInputRef.current.lookDeltaX = 0;
      mobileInputRef.current.lookDeltaY = 0;
    }

    let forward = 0;
    let strafe = 0;
    if (active) {
      if (keys.current['KeyW'] || keys.current['ArrowUp']) forward += 1;
      if (keys.current['KeyS'] || keys.current['ArrowDown']) forward -= 1;
      if (keys.current['KeyD'] || keys.current['ArrowRight']) strafe += 1;
      if (keys.current['KeyA'] || keys.current['ArrowLeft']) strafe -= 1;
      forward += mobileInputRef.current.moveY;
      strafe += mobileInputRef.current.moveX;
    }

    const len = Math.hypot(forward, strafe);
    if (len > 1) {
      forward /= len;
      strafe /= len;
    }

    const sprint = active && (keys.current['ShiftLeft'] || keys.current['ShiftRight']);
    const speed = sprint ? SPRINT_SPEED : WALK_SPEED;

    const sinY = Math.sin(yaw.current);
    const cosY = Math.cos(yaw.current);
    const targetVx = (-sinY * forward + cosY * strafe) * speed;
    const targetVz = (-cosY * forward - sinY * strafe) * speed;

    const accel = 1 - Math.exp(-11 * dt);
    velSmooth.current.x = THREE.MathUtils.lerp(velSmooth.current.x, targetVx, accel);
    velSmooth.current.y = THREE.MathUtils.lerp(velSmooth.current.y, targetVz, accel);

    // Check whether visitor is standing inside West or East elevator cabin
    let pos = rb.translation();
    const westRt = elevatorRuntimesRef.current.west;
    const eastRt = elevatorRuntimesRef.current.east;
    let insideCabId: ElevatorId | null = null;
    if (isInsideCab(pos.x, pos.y, pos.z, 'west', westRt.cabY)) {
      insideCabId = 'west';
    } else if (isInsideCab(pos.x, pos.y, pos.z, 'east', eastRt.cabY)) {
      insideCabId = 'east';
    }

    if (insideCabId !== lastCabId.current) {
      lastCabId.current = insideCabId;
      onCabPresenceChange(insideCabId);
    }

    if (!active) {
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }

    const activeRt = insideCabId ? elevatorRuntimesRef.current[insideCabId] : null;
    const isAerial = spawnTrigger.preset.id === 'aerialOverview';
    if (activeRt && activeRt.phase === 'moving') {
      // Lock visitor capsule smoothly onto the moving cabin floor without teleportation or bounce
      const lockedY =
        activeRt.cabY + ELEVATOR_PHYSICS.cabFloorTopOffset + ELEVATOR_PHYSICS.playerCapsuleCenterOffset;
      rb.setTranslation({ x: pos.x, y: lockedY, z: pos.z }, true);
      rb.setLinvel({ x: velSmooth.current.x * 0.4, y: 0, z: velSmooth.current.y * 0.4 }, true);
      pos = rb.translation();
    } else if (isAerial) {
      rb.setLinvel({ x: velSmooth.current.x * 1.8, y: 0, z: velSmooth.current.y * 1.8 }, true);
    } else {
      const curVel = rb.linvel();
      const vy = Math.min(curVel.y, 0.5);
      rb.setLinvel({ x: velSmooth.current.x, y: vy, z: velSmooth.current.y }, true);
    }

    // Sync eye camera transform smoothly
    camera.position.set(pos.x, pos.y + EYE_OFFSET, pos.z);
    const euler = new THREE.Euler(pitch.current, yaw.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);

    // Safety floor reset if physics ever falls outside bounds
    if (pos.y < -8) {
      const [sx, sy, sz] = spawnTrigger.preset.position;
      rb.setTranslation({ x: sx, y: sy, z: sz }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Determine player's nearest floor index for dynamic corridor lighting & hall calls
    let nearestF = 0;
    let minFDiff = Infinity;
    for (const f of FLOOR_SPECS) {
      const d = Math.abs(pos.y - (f.elevationY + ELEVATOR_PHYSICS.playerCapsuleCenterOffset));
      if (d < minFDiff) {
        minFDiff = d;
        nearestF = f.index;
      }
    }
    if (nearestF !== lastPlayerFloor.current) {
      lastPlayerFloor.current = nearestF;
      onPlayerFloorChange(nearestF);
    }

    // Update current property zone indicator (ground & floors 1..10)
    const zone = detectZone(pos.x, pos.z, pos.y);
    if (zone !== lastZone.current) {
      lastZone.current = zone;
      onZoneChange(zone);
    }

    // Context interaction priority: inside cab -> hall call outside lift -> main entrance -> security boom
    let hintObj: InteractionState | null = null;
    if (insideCabId && activeRt) {
      nearbyTarget.current = { type: 'elevator_cab', elevatorId: insideCabId, floor: activeRt.currentFloor };
      if (document.pointerLockElement !== null && activeRt.phase !== 'moving') {
        hintObj = {
          id: 'elevator_cab',
          label: 'Use Elevator Panel (Release Cursor)',
          isOpen: true,
          elevatorId: insideCabId,
          floorIndex: activeRt.currentFloor,
        };
      }
    } else {
      const landing = detectLandingFloor(pos.x, pos.y, pos.z);
      if (landing) {
        const rt = elevatorRuntimesRef.current[landing.id];
        nearbyTarget.current = { type: 'elevator_hall', elevatorId: landing.id, floor: landing.floor };
        const isHere = rt.currentFloor === landing.floor && rt.phase !== 'moving';
        const isOpenHere = isHere && rt.doorProgress > 0.5;
        const label = isHere
          ? isOpenHere
            ? 'Close Elevator Doors'
            : 'Open Elevator Doors'
          : rt.phase === 'moving'
          ? `Elevator En Route (${FLOOR_SPECS[rt.displayFloor]?.code ?? 'G'})`
          : `Call Elevator to ${landing.floor === 0 ? 'Ground' : `Floor ${landing.floor}`}`;
        hintObj = {
          id: 'elevator_hall',
          label,
          isOpen: isOpenHere,
          elevatorId: landing.id,
          floorIndex: landing.floor,
        };
      } else {
        const dBoom = Math.hypot(
          pos.x - INTERACTION_POINTS.securityBoomCenter[0],
          pos.z - INTERACTION_POINTS.securityBoomCenter[2]
        );
        if (dBoom < INTERACTION_POINTS.securityBoomTriggerRadius && pos.y < 3.0) {
          nearbyTarget.current = { type: 'security_boom' };
          hintObj = {
            id: 'security_boom',
            label: boomOpen ? 'Lower Security Boom Barrier' : 'Raise Security Boom Barrier',
            isOpen: boomOpen,
          };
        } else {
          nearbyTarget.current = null;
        }
      }
    }

    const sig = hintObj ? `${hintObj.id}|${hintObj.label}|${hintObj.isOpen}` : 'null';
    if (sig !== lastHintSig.current) {
      lastHintSig.current = sig;
      onInteractionHint(hintObj);
    }
  });

  return (
    <RigidBody
      ref={bodyRef}
      colliders={false}
      mass={1}
      type="dynamic"
      position={spawnTrigger.preset.position}
      enabledRotations={[false, false, false]}
      friction={0}
      restitution={0}
      canSleep={false}
    >
      <CapsuleCollider args={[0.53, 0.32]} />
    </RigidBody>
  );
}
