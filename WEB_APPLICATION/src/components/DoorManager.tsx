import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';

export const SMALL_CITY_GLB_URL = '/models/GREEN_VALLEY_RESIDENCES_COMPLETE_SMALL_CITY.glb?v=7';
const DOOR_DURATION_SEC = 0.80;
const INTERACT_RANGE_M = 2.20;

export function isNewFunctionalDoorMesh(name: string): boolean {
  return name.startsWith('NEW_') && name.endsWith('_Door');
}

export interface ManagedDoor {
  id: string;
  category: string;
  floor: number;
  hingePos: [number, number, number];
  closedRotY: number;
  openRotY: number;
  width: number;
  height: number;
  mesh: THREE.Object3D;
}

export interface DoorManagerApi {
  toggleDoor: (id: string) => boolean;
  findNearestDoor: (px: number, py: number, pz: number) => { id: string; category: string; isOpen: boolean } | null;
  getDoorState: (id: string) => { isOpen: boolean; progress: number; animating: boolean } | null;
}

interface DoorManagerProps {
  apiRef: React.MutableRefObject<DoorManagerApi>;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function playWoodDoorSound(opening: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 195 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 90 : 62, now + 0.09);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // Ignore autoplay blocks
  }
}

export function DoorManager({ apiRef }: DoorManagerProps) {
  const { scene } = useGLTF(SMALL_CITY_GLB_URL);

  const doors = useMemo<ManagedDoor[]>(() => {
    scene.updateMatrixWorld(true);
    const list: ManagedDoor[] = [];
    const seen = new Set<string>();

    scene.traverse((obj) => {
      if (seen.has(obj.name)) return;
      if (!isNewFunctionalDoorMesh(obj.name) || !(obj as THREE.Mesh).isMesh) return;
      seen.add(obj.name);

      const clone = obj.clone(true);
      clone.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          ch.castShadow = true;
          ch.receiveShadow = true;
        }
      });

      const wp = new THREE.Vector3();
      obj.getWorldPosition(wp);

      const ud = (obj.userData || {}) as Record<string, unknown>;
      const closedRotY = typeof ud.closed_rot_z === 'number' ? ud.closed_rot_z : obj.rotation.y;
      const rawOpen = typeof ud.open_rot_z === 'number' ? ud.open_rot_z : closedRotY + Math.PI / 2;
      const sign = rawOpen >= closedRotY ? 1 : -1;
      const openRotY = closedRotY + sign * (Math.PI / 2); // Exact 90 deg swing around hinge
      const category = typeof ud.door_category === 'string' ? ud.door_category : 'INTERNAL_ROOM';
      const floor = typeof ud.floor_num === 'number' ? ud.floor_num : 0;
      const width = typeof ud.door_width === 'number' ? ud.door_width : 0.86;
      const height = typeof ud.door_height === 'number' ? ud.door_height : 2.06;

      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.updateMatrix();

      list.push({
        id: obj.name,
        category,
        floor,
        hingePos: [wp.x, wp.y, wp.z],
        closedRotY,
        openRotY,
        width,
        height,
        mesh: clone,
      });
    });

    return list;
  }, [scene]);

  const targetOpenRef = useRef<Record<string, boolean>>({});
  const progressRef = useRef<Record<string, number>>({});
  const lastToggleAtRef = useRef<Record<string, number>>({});
  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const bodyRefs = useRef<(RapierRigidBody | null)[]>([]);
  const tmpEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'XYZ'), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);

  useEffect(() => {
    apiRef.current = {
      toggleDoor: (id: string) => {
        const now = performance.now();
        const prevT = lastToggleAtRef.current[id] ?? 0;
        // One key press = one action, ignore accidental double triggers within 220ms
        if (now - prevT < 220) return false;
        lastToggleAtRef.current[id] = now;

        const nextOpen = !targetOpenRef.current[id];
        targetOpenRef.current[id] = nextOpen;
        playWoodDoorSound(nextOpen);
        return true;
      },
      findNearestDoor: (px: number, py: number, pz: number) => {
        let best: { id: string; category: string; isOpen: boolean; dist: number } | null = null;
        for (let i = 0; i < doors.length; i++) {
          const d = doors[i];
          if (Math.abs(py - d.hingePos[1]) > 1.65) continue;
          const cx = d.hingePos[0] + Math.cos(d.closedRotY) * (d.width * 0.5);
          const cz = d.hingePos[2] - Math.sin(d.closedRotY) * (d.width * 0.5);
          const dist = Math.hypot(px - cx, pz - cz);
          if (dist <= INTERACT_RANGE_M && (!best || dist < best.dist)) {
            best = {
              id: d.id,
              category: d.category,
              isOpen: !!targetOpenRef.current[d.id],
              dist,
            };
          }
        }
        return best ? { id: best.id, category: best.category, isOpen: best.isOpen } : null;
      },
      getDoorState: (id: string) => {
        const found = doors.find((d) => d.id === id);
        if (!found) return null;
        const isOpen = !!targetOpenRef.current[id];
        const progress = progressRef.current[id] ?? 0;
        const target = isOpen ? 1 : 0;
        return { isOpen, progress, animating: Math.abs(progress - target) > 0.001 };
      },
    };

    const byCategory: Record<string, number> = {};
    const byFloor: Record<string, number> = {};
    for (const d of doors) {
      byCategory[d.category] = (byCategory[d.category] ?? 0) + 1;
      const flKey = d.floor === 0 ? 'GF' : d.floor === 11 ? 'ROOF' : `F${String(d.floor).padStart(2, '0')}`;
      byFloor[flKey] = (byFloor[flKey] ?? 0) + 1;
    }

    (window as unknown as Record<string, unknown>).__GVR_DOOR_MANAGER__ = {
      totalNewDoors: doors.length,
      byCategory,
      byFloor,
      doorIds: doors.map((d) => d.id),
      getState: (id: string) => apiRef.current.getDoorState(id),
      toggleDoor: (id: string) => apiRef.current.toggleDoor(id),
    };
  }, [apiRef, doors]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const step = dt / DOOR_DURATION_SEC;

    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      const target = targetOpenRef.current[d.id] ? 1 : 0;
      const cur = progressRef.current[d.id] ?? 0;
      if (cur === target) continue;

      const next = target > cur ? Math.min(1, cur + step) : Math.max(0, cur - step);
      progressRef.current[d.id] = next;

      const angleY = THREE.MathUtils.lerp(d.closedRotY, d.openRotY, easeInOutCubic(next));
      const grp = groupRefs.current[i];
      if (grp) {
        grp.rotation.y = angleY;
      }
      const rb = bodyRefs.current[i];
      if (rb) {
        tmpEuler.set(0, angleY, 0);
        tmpQuat.setFromEuler(tmpEuler);
        rb.setNextKinematicTranslation({ x: d.hingePos[0], y: d.hingePos[1], z: d.hingePos[2] });
        rb.setNextKinematicRotation({ x: tmpQuat.x, y: tmpQuat.y, z: tmpQuat.z, w: tmpQuat.w });
      }
    }
  });

  return (
    <group name="NewFunctionalDoorsRoot">
      {doors.map((d, idx) => (
        <group key={d.id}>
          <group
            ref={(el) => {
              groupRefs.current[idx] = el;
            }}
            position={d.hingePos}
            rotation={[0, d.closedRotY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              apiRef.current.toggleDoor(d.id);
            }}
          >
            <primitive object={d.mesh} />
          </group>

          <RigidBody
            ref={(el) => {
              bodyRefs.current[idx] = el;
            }}
            type="kinematicPosition"
            colliders={false}
            position={d.hingePos}
            rotation={[0, d.closedRotY, 0]}
          >
            <CuboidCollider
              args={[d.width * 0.47, d.height * 0.49, 0.028]}
              position={[d.width * 0.5, 0, 0]}
            />
          </RigidBody>
        </group>
      ))}
    </group>
  );
}

useGLTF.preload(SMALL_CITY_GLB_URL);
