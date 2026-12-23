import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import {
  ELEVATOR_PHYSICS,
  ElevatorMotionRuntime,
  FLOOR_SPECS,
  SHAFT_CONFIG,
  computeTrapezoidProfile,
  nearestFloorIndex,
  sampleTrapezoidPosition,
  snapshotElevator,
} from '../config/elevator';
import { ElevatorId, ElevatorSnapshot } from '../types/property';

const SMALL_CITY_MODEL_URL = '/models/GREEN_VALLEY_RESIDENCES_COMPLETE_SMALL_CITY.glb?v=8';
useGLTF.setDecoderPath('/draco/');

export interface ElevatorApi {
  selectFloor: (id: ElevatorId, targetFloor: number) => void;
  callToFloor: (id: ElevatorId, floor: number) => void;
  openDoors: (id: ElevatorId) => void;
  closeDoors: (id: ElevatorId) => void;
  toggleHallDoor: (id: ElevatorId, floor: number) => void;
}

interface ElevatorSystemProps {
  runtimesRef: React.MutableRefObject<Record<ElevatorId, ElevatorMotionRuntime>>;
  apiRef: React.MutableRefObject<ElevatorApi>;
  onSnapshotChange: (snapshots: Record<ElevatorId, ElevatorSnapshot>) => void;
  activePlayerFloor: number;
}

function makeDigitalDisplayTexture(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function paintDisplay(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  floorCode: string,
  direction: -1 | 0 | 1,
  doorOpen: boolean
) {
  ctx.fillStyle = '#121114';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#9c7d49';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  const arrow = direction === 1 ? '▲' : direction === -1 ? '▼' : doorOpen ? '◀▶' : '●';
  ctx.fillStyle = direction !== 0 ? '#fbbf24' : '#e5c17d';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${arrow}  ${floorCode}`, 128, 66);
  tex.needsUpdate = true;
}

function startTrip(rt: ElevatorMotionRuntime, targetFloor: number) {
  const targetY = FLOOR_SPECS[targetFloor].elevationY;
  const dist = targetY - rt.cabY;
  if (Math.abs(dist) < 0.002) {
    rt.phase = 'door_opening';
    rt.currentFloor = targetFloor;
    rt.displayFloor = targetFloor;
    rt.direction = 0;
    rt.highlightedFloor = null;
    return;
  }
  const prof = computeTrapezoidProfile(dist, ELEVATOR_PHYSICS.accel, ELEVATOR_PHYSICS.maxSpeed);
  rt.phase = 'moving';
  rt.targetFloor = targetFloor;
  rt.direction = dist > 0 ? 1 : -1;
  rt.tripStartY = rt.cabY;
  rt.tripEndY = targetY;
  rt.tripElapsed = 0;
  rt.tripAccelTime = prof.tAccel;
  rt.tripCruiseTime = prof.tCruise;
  rt.tripTotalTime = prof.tTotal;
  rt.tripPeakSpeed = prof.vPeak;
  rt.wantDoorsOpenAfterArrival = true;
  rt.pendingTargetFloor = null;
}

function floorPrefix(idx: number): string {
  return idx === 0 ? 'GF' : `F${String(idx).padStart(2, '0')}`;
}

interface ElevatorShaftUnitProps {
  id: ElevatorId;
  runtimeRef: React.MutableRefObject<Record<ElevatorId, ElevatorMotionRuntime>>;
  apiRef: React.MutableRefObject<ElevatorApi>;
  cityScene: THREE.Group;
}

function ElevatorShaftUnit({ id, runtimeRef, apiRef, cityScene }: ElevatorShaftUnitProps) {
  const cfg = SHAFT_CONFIG[id];
  const liftTag = id === 'west' ? 'LIFT_01' : 'LIFT_02';
  const doorLiftTag = id === 'west' ? 'Lift1' : 'Lift2';

  // Extract the exact Blender-modeled cab root (contains 30 parts including mirrors, handrails & 13-button COP)
  const { cabScene, cabDoorLObj, cabDoorRObj, copButtons } = useMemo(() => {
    const srcRoot = cityScene.getObjectByName(`${liftTag}_CabRoot`);
    const cloned = srcRoot ? srcRoot.clone(true) : new THREE.Group();
    cloned.position.set(0, 0, 0);
    cloned.rotation.set(0, 0, 0);

    let dL: THREE.Object3D | null = null;
    let dR: THREE.Object3D | null = null;
    const btns = new Map<string, THREE.Mesh>();

    cloned.traverse((child) => {
      if (child.name === `${liftTag}_Cab_Door_L`) dL = child;
      if (child.name === `${liftTag}_Cab_Door_R`) dR = child;

      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = true;

        if (mesh.name.includes('COP_Btn_')) {
          // Clone button material so highlighted floor illuminates independently
          if (!Array.isArray(mesh.material) && mesh.material) {
            mesh.material = mesh.material.clone();
          }
          btns.set(mesh.name, mesh);
        }
      }
    });

    return {
      cabScene: cloned,
      cabDoorLObj: dL as THREE.Object3D | null,
      cabDoorRObj: dR as THREE.Object3D | null,
      copButtons: btns,
    };
  }, [cityScene, liftTag]);

  // Extract all 11 Blender-modeled landing door pairs (GF .. F10)
  const landingDoorPairs = useMemo(() => {
    return FLOOR_SPECS.map((f) => {
      const pref = floorPrefix(f.index);
      const srcL = cityScene.getObjectByName(`${pref}_${doorLiftTag}_Door_L`);
      const srcR = cityScene.getObjectByName(`${pref}_${doorLiftTag}_Door_R`);
      const left = srcL ? srcL.clone(true) : new THREE.Group();
      const right = srcR ? srcR.clone(true) : new THREE.Group();
      return { left, right };
    });
  }, [cityScene, doorLiftTag]);

  const cabBodyRef = useRef<RapierRigidBody | null>(null);
  const cabVisualRef = useRef<THREE.Group>(null);
  const cabDoorColliderLRef = useRef<RapierRigidBody | null>(null);
  const cabDoorColliderRRef = useRef<RapierRigidBody | null>(null);

  const landingLeftRefs = useRef<(THREE.Group | null)[]>([]);
  const landingRightRefs = useRef<(THREE.Group | null)[]>([]);
  const landingBarrierRefs = useRef<(RapierRigidBody | null)[]>([]);

  const digitalDisplay = useMemo(() => {
    const d = makeDigitalDisplayTexture();
    paintDisplay(d.ctx, d.tex, 'G', 0, false);
    return d;
  }, []);
  const lastPaintedKey = useRef('G|0|0');
  const lastHighlightedRef = useRef<number | null>(null);

  const handleCabClick = (e: ThreeEvent<MouseEvent>) => {
    const name = e.object?.name || '';
    if (!name.includes('COP_Btn_')) return;
    e.stopPropagation();
    const token = name.split('COP_Btn_')[1] || '';
    if (token === 'G') {
      apiRef.current.selectFloor(id, 0);
    } else if (token === 'OPEN') {
      apiRef.current.openDoors(id);
    } else if (token === 'CLOSE') {
      apiRef.current.closeDoors(id);
    } else {
      const num = parseInt(token, 10);
      if (!Number.isNaN(num) && num >= 1 && num < FLOOR_SPECS.length) {
        apiRef.current.selectFloor(id, num);
      }
    }
  };

  useFrame(() => {
    const rt = runtimeRef.current[id];
    const cabY = rt.cabY;

    // 1. Move visual & kinematic physics cab vertically in lockstep
    if (cabVisualRef.current) {
      cabVisualRef.current.position.set(cfg.x, cabY, cfg.cabZ);
    }
    if (cabBodyRef.current) {
      cabBodyRef.current.setNextKinematicTranslation({ x: cfg.x, y: cabY, z: cfg.cabZ });
    }

    // 2. Slide cab doors visually (none left after door removal — open cab walkthrough!)
    if (cabDoorLObj) cabDoorLObj.visible = false;
    if (cabDoorRObj) cabDoorRObj.visible = false;

    if (cabDoorColliderLRef.current) {
      cabDoorColliderLRef.current.setNextKinematicTranslation({ x: cfg.x, y: -30, z: cfg.cabZ });
    }
    if (cabDoorColliderRRef.current) {
      cabDoorColliderRRef.current.setNextKinematicTranslation({ x: cfg.x, y: -30, z: cfg.cabZ });
    }

    // 3. Synchronize shaft safety barriers across all 11 levels (G..10) — zero landing door panels!
    for (let fi = 0; fi < FLOOR_SPECS.length; fi++) {
      const f = FLOOR_SPECS[fi];
      const activeHere = rt.phase !== 'moving' && rt.currentFloor === fi;
      const barrier = landingBarrierRefs.current[fi];
      if (barrier) {
        barrier.setNextKinematicTranslation({
          x: cfg.x,
          y: activeHere ? f.elevationY - 4.0 : f.elevationY + 1.08,
          z: cfg.doorZ,
        });
      }
    }

    // 4. Refresh 3D COP button illumination if highlighted floor changed
    if (lastHighlightedRef.current !== rt.highlightedFloor) {
      lastHighlightedRef.current = rt.highlightedFloor;
      copButtons.forEach((btn, btnName) => {
        const mat = btn.material as THREE.MeshStandardMaterial;
        if (!mat || !('emissive' in mat)) return;
        const token = btnName.split('COP_Btn_')[1] || '';
        const targetToken =
          rt.highlightedFloor === null ? '' : rt.highlightedFloor === 0 ? 'G' : String(rt.highlightedFloor);
        if (token === targetToken) {
          mat.emissive.set('#f59e0b');
          mat.emissiveIntensity = 1.8;
        } else {
          mat.emissive.set('#000000');
          mat.emissiveIntensity = 0;
        }
      });
    }

    // 5. Refresh digital display CanvasTexture only on state change
    const fSpec = FLOOR_SPECS[rt.displayFloor] ?? FLOOR_SPECS[0];
    const key = `${fSpec.code}|${rt.direction}|${rt.doorProgress > 0.5 ? 1 : 0}`;
    if (key !== lastPaintedKey.current) {
      lastPaintedKey.current = key;
      paintDisplay(digitalDisplay.ctx, digitalDisplay.tex, fSpec.code, rt.direction, rt.doorProgress > 0.5);
    }
  });

  return (
    <group>
      {/* Movable Elevator Cabin Visual Group */}
      <group ref={cabVisualRef} position={[cfg.x, FLOOR_SPECS[0].elevationY, cfg.cabZ]} onClick={handleCabClick}>
        <primitive object={cabScene} />
        <pointLight position={[0, 2.24, 0]} intensity={4.8} distance={5.0} decay={2} color="#ffe4be" />

        {/* Interior COP Live Digital Floor Indicator (just in front of COP_Display at [0.81, 1.74, -0.695], facing +Z into cab) */}
        <mesh position={[0.81, 1.74, -0.684]}>
          <planeGeometry args={[0.145, 0.088]} />
          <meshBasicMaterial map={digitalDisplay.tex} toneMapped={false} />
        </mesh>
      </group>

      {/* Kinematic Cabin Envelope Colliders (floor top at y=0, 3 walls, front jambs, ceiling) */}
      <RigidBody ref={cabBodyRef} type="kinematicPosition" colliders={false} position={[cfg.x, FLOOR_SPECS[0].elevationY, cfg.cabZ]}>
        <CuboidCollider args={[1.00, 0.04, 0.78]} position={[0, -0.04, 0]} />
        <CuboidCollider args={[0.04, 1.19, 0.78]} position={[-1.00, 1.19, 0]} />
        <CuboidCollider args={[0.04, 1.19, 0.78]} position={[1.00, 1.19, 0]} />
        <CuboidCollider args={[1.00, 1.19, 0.04]} position={[0, 1.19, 0.79]} />
        <CuboidCollider args={[0.20, 1.19, 0.04]} position={[-0.805, 1.19, -0.78]} />
        <CuboidCollider args={[0.20, 1.19, 0.04]} position={[0.805, 1.19, -0.78]} />
        <CuboidCollider args={[1.00, 0.04, 0.78]} position={[0, 2.38, 0]} />
      </RigidBody>

      {/* Dynamic Cab Door Leaf Colliders */}
      <RigidBody
        ref={cabDoorColliderLRef}
        type="kinematicPosition"
        colliders={false}
        position={[cfg.x - 0.3075, FLOOR_SPECS[0].elevationY + 1.07, cfg.cabZ - 0.77]}
      >
        <CuboidCollider args={[0.29, 1.07, 0.03]} />
      </RigidBody>
      <RigidBody
        ref={cabDoorColliderRRef}
        type="kinematicPosition"
        colliders={false}
        position={[cfg.x + 0.3075, FLOOR_SPECS[0].elevationY + 1.07, cfg.cabZ - 0.77]}
      >
        <CuboidCollider args={[0.29, 1.07, 0.03]} />
      </RigidBody>

      {/* Landing Doors, Hall Digital Indicators & Shaft Safety Barriers on All 11 Floors (G..10) */}
      {FLOOR_SPECS.map((f, fi) => (
        <group key={f.index}>
          <primitive
            ref={(el: THREE.Group | null) => {
              landingLeftRefs.current[fi] = el;
            }}
            object={landingDoorPairs[fi].left}
            position={[cfg.x - 0.2804, f.elevationY + 1.05, cfg.doorZ]}
          />
          <primitive
            ref={(el: THREE.Group | null) => {
              landingRightRefs.current[fi] = el;
            }}
            object={landingDoorPairs[fi].right}
            position={[cfg.x + 0.2804, f.elevationY + 1.05, cfg.doorZ]}
          />

          {/* Hall Digital Indicator Screen facing -Z into corridor/lobby */}
          <mesh position={[cfg.x, f.elevationY + 2.37, cfg.indZ]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.31, 0.13]} />
            <meshBasicMaterial map={digitalDisplay.tex} toneMapped={false} />
          </mesh>

          {/* Shaft Safety Barrier Collider (blocks shaft entry when landing doors are closed) */}
          <RigidBody
            ref={(el) => {
              landingBarrierRefs.current[fi] = el;
            }}
            type="kinematicPosition"
            colliders={false}
            position={[cfg.x, f.elevationY + 1.08, cfg.doorZ]}
          >
            <CuboidCollider args={[0.58, 1.08, 0.04]} />
          </RigidBody>
        </group>
      ))}
    </group>
  );
}

export function ElevatorSystem({ runtimesRef, apiRef, onSnapshotChange, activePlayerFloor }: ElevatorSystemProps) {
  const { scene: cityScene } = useGLTF(SMALL_CITY_MODEL_URL);
  const lastSnapshotBroadcast = useRef('');

  useEffect(() => {
    apiRef.current = {
      selectFloor: (id, targetFloor) => {
        const rt = runtimesRef.current[id];
        if (!rt || rt.phase === 'moving') return;
        if (targetFloor < 0 || targetFloor >= FLOOR_SPECS.length) return;
        if (targetFloor === rt.currentFloor && rt.phase === 'idle') {
          if (rt.doorProgress < 0.99) {
            rt.phase = 'door_opening';
          }
          return;
        }
        rt.highlightedFloor = targetFloor;
        rt.pendingTargetFloor = targetFloor;
        rt.wantDoorsOpenAfterArrival = true;
        if (rt.doorProgress > 0.02) {
          rt.phase = 'door_closing';
        } else {
          rt.doorProgress = 0;
          startTrip(rt, targetFloor);
        }
      },
      callToFloor: (id, floor) => {
        const rt = runtimesRef.current[id];
        if (!rt || rt.phase === 'moving') return;
        if (rt.currentFloor === floor) {
          rt.phase = rt.doorProgress > 0.5 ? 'door_closing' : 'door_opening';
          return;
        }
        rt.highlightedFloor = floor;
        rt.pendingTargetFloor = floor;
        rt.wantDoorsOpenAfterArrival = true;
        if (rt.doorProgress > 0.02) {
          rt.phase = 'door_closing';
        } else {
          rt.doorProgress = 0;
          startTrip(rt, floor);
        }
      },
      openDoors: (id) => {
        const rt = runtimesRef.current[id];
        if (!rt || rt.phase === 'moving') return;
        rt.pendingTargetFloor = null;
        rt.phase = 'door_opening';
      },
      closeDoors: (id) => {
        const rt = runtimesRef.current[id];
        if (!rt || rt.phase === 'moving') return;
        rt.pendingTargetFloor = null;
        rt.phase = 'door_closing';
      },
      toggleHallDoor: (id, floor) => {
        const rt = runtimesRef.current[id];
        if (!rt || rt.phase === 'moving') return;
        if (rt.currentFloor === floor) {
          rt.pendingTargetFloor = null;
          rt.phase = rt.doorProgress > 0.5 ? 'door_closing' : 'door_opening';
        } else {
          rt.highlightedFloor = floor;
          rt.pendingTargetFloor = floor;
          rt.wantDoorsOpenAfterArrival = true;
          if (rt.doorProgress > 0.02) {
            rt.phase = 'door_closing';
          } else {
            rt.doorProgress = 0;
            startTrip(rt, floor);
          }
        }
      },
    };
  }, [apiRef, runtimesRef]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const ids: ElevatorId[] = ['west', 'east'];

    for (const id of ids) {
      const rt = runtimesRef.current[id];
      rt.prevCabY = rt.cabY;

      if (rt.phase === 'door_opening') {
        rt.doorProgress = Math.min(1, rt.doorProgress + ELEVATOR_PHYSICS.doorSpeed * dt);
        if (rt.doorProgress >= 1) {
          rt.doorProgress = 1;
          rt.phase = 'idle';
          rt.highlightedFloor = null;
        }
      } else if (rt.phase === 'door_closing') {
        rt.doorProgress = Math.max(0, rt.doorProgress - ELEVATOR_PHYSICS.doorSpeed * dt);
        if (rt.doorProgress <= 0) {
          rt.doorProgress = 0;
          if (rt.pendingTargetFloor !== null) {
            startTrip(rt, rt.pendingTargetFloor);
          } else {
            rt.phase = 'idle';
          }
        }
      } else if (rt.phase === 'moving') {
        rt.tripElapsed += dt;
        rt.cabY = sampleTrapezoidPosition(rt);
        rt.displayFloor = nearestFloorIndex(rt.cabY);

        if (rt.tripElapsed >= rt.tripTotalTime) {
          rt.cabY = rt.tripEndY;
          rt.currentFloor = rt.targetFloor;
          rt.displayFloor = rt.targetFloor;
          rt.direction = 0;
          rt.highlightedFloor = null;
          rt.phase = rt.wantDoorsOpenAfterArrival ? 'door_opening' : 'idle';
        }
      }
    }

    const w = runtimesRef.current.west;
    const e = runtimesRef.current.east;
    const sig = [
      w.phase, w.currentFloor, w.displayFloor, w.targetFloor, w.direction, w.highlightedFloor, w.doorProgress > 0.5,
      e.phase, e.currentFloor, e.displayFloor, e.targetFloor, e.direction, e.highlightedFloor, e.doorProgress > 0.5,
    ].join('|');

    if (sig !== lastSnapshotBroadcast.current) {
      lastSnapshotBroadcast.current = sig;
      onSnapshotChange({
        west: snapshotElevator(w),
        east: snapshotElevator(e),
      });
    }
  }, -1);

  const handleCallPanelClick = (floorIndex: number, e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const w = runtimesRef.current.west;
    const eRt = runtimesRef.current.east;
    const dW = w.phase === 'moving' ? 999 : Math.abs(w.currentFloor - floorIndex);
    const dE = eRt.phase === 'moving' ? 999 : Math.abs(eRt.currentFloor - floorIndex);
    const chosen: ElevatorId = dW <= dE ? 'west' : 'east';
    apiRef.current.toggleHallDoor(chosen, floorIndex);
  };

  const upperLightY = activePlayerFloor >= 1 ? FLOOR_SPECS[activePlayerFloor].elevationY + 2.65 : -20;

  return (
    <group>
      {/* Dynamic warm 3000K common-passage illumination on the active residential floor (1..10) */}
      {activePlayerFloor >= 1 && (
        <>
          <pointLight position={[-4.5, upperLightY, -2.8]} intensity={14} distance={15} decay={2} color="#ffe3bd" />
          <pointLight position={[3.0, upperLightY, -2.8]} intensity={14} distance={15} decay={2} color="#ffe3bd" />
        </>
      )}

      {/* Clickable transparent hitboxes over the central pillar Hall Call Panels (G..10) at X=-3.3909, Z=-2.125 */}
      {FLOOR_SPECS.map((f) => (
        <mesh
          key={`call-${f.index}`}
          position={[-3.3909, f.elevationY + 1.21, -2.125]}
          rotation={[0, Math.PI, 0]}
          onClick={(e) => handleCallPanelClick(f.index, e)}
        >
          <planeGeometry args={[0.16, 0.28]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}

      <ElevatorShaftUnit id="west" runtimeRef={runtimesRef} apiRef={apiRef} cityScene={cityScene} />
      <ElevatorShaftUnit id="east" runtimeRef={runtimesRef} apiRef={apiRef} cityScene={cityScene} />
    </group>
  );
}
