import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { CuboidCollider, RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';

const SMALL_CITY_MODEL_URL = '/models/GREEN_VALLEY_RESIDENCES_COMPLETE_SMALL_CITY.glb?v=6';
const DOOR_ANIM_DURATION = 0.95; // 0.8–1.2s smooth realistic wooden door swing

export interface DoorEntry {
  name: string;
  label: string;
  category: string;
  position: [number, number, number];
  closedRotY: number;
  openRotY: number;
  width: number;
  object: THREE.Object3D;
}

export interface DoorsApi {
  toggleDoor: (name: string) => void;
  findNearestDoor: (px: number, py: number, pz: number) => { name: string; label: string; category: string; isOpen: boolean } | null;
}

interface InteractiveDoorsProps {
  apiRef: React.MutableRefObject<DoorsApi>;
}

/** Subtle Web Audio API synthesized solid-core wood door click & motion sound (zero external file dependency). */
function playDoorSound(opening: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Subtle latch click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 95 : 68, now + 0.08);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Subtle soft damped close thud
    if (!opening) {
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(88, now + 0.72);
      thud.frequency.exponentialRampToValueAtTime(38, now + 0.88);
      tGain.gain.setValueAtTime(0.0001, now);
      tGain.gain.setValueAtTime(0.075, now + 0.72);
      tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.90);
      thud.connect(tGain);
      tGain.connect(ctx.destination);
      thud.start(now + 0.70);
      thud.stop(now + 0.92);
    }
  } catch {
    // Audio silently skipped if blocked by browser autoplay policy
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function formatDoorLabel(name: string): string {
  if (name.includes('Mumty')) return 'Terrace Access Door';
  if (name.includes('Lift_MR')) return 'Lift Machine Room Door';
  if (name.includes('Stair1_Fire')) return 'Staircase 1 Door';
  if (name.includes('Stair2_Fire')) return 'Staircase 2 Door';
  if (name.includes('_Main_Leaf')) {
    return 'Door';
  }
  if (name.includes('MToil')) return 'Master Bathroom Door';
  if (name.includes('CToil') || name.includes('Bath')) return 'Bathroom Door';
  if (name.includes('MBed')) return 'Master Bedroom Door';
  if (name.includes('Bed')) return 'Bedroom Door';
  return 'Room Door';
}

function getCanonicalDoorId(name: string): string {
  const main = name.match(/^F(\d\d)_Door_Flat0?(\d)_Main_Leaf$/);
  if (main) return `F${main[1]}_Flat0${main[2]}_Main_Door`;
  const intr = name.match(/^F(\d\d)_Door_F0?(\d)_(.+)_Leaf$/);
  if (intr) return `F${intr[1]}_Flat0${intr[2]}_${intr[3]}_Door`;
  if (name === 'GF_Door_Stair1_Fire_Leaf') return 'GF_Staircase01_Door';
  if (name === 'GF_Door_Stair2_Fire_Leaf') return 'GF_Staircase02_Door';
  const sm = name.match(/^F(\d\d)_Door_Stair([12])_Fire_Leaf$/);
  if (sm) return `F${sm[1]}_Staircase0${sm[2]}_Door`;
  if (name === 'ROOF_Stair1_Mumty_DoorLeaf') return 'ROOF_Terrace_Stair01_Door';
  if (name === 'ROOF_Stair2_Mumty_DoorLeaf') return 'ROOF_Terrace_Stair02_Door';
  if (name === 'ROOF_Lift_MR_Door_Leaf') return 'ROOF_Lift_MachineRoom_Door';
  return name;
}

export function isHingedDoorMesh(name: string): boolean {
  if (name.startsWith('F') && name.includes('_Door_') && name.endsWith('_Leaf')) return true;
  if (name.startsWith('GF_Door_') && name.endsWith('_Leaf')) return true;
  if (name === 'ROOF_Stair1_Mumty_DoorLeaf' || name === 'ROOF_Stair2_Mumty_DoorLeaf' || name === 'ROOF_Lift_MR_Door_Leaf') {
    return true;
  }
  return false;
}

export function InteractiveDoors({ apiRef }: InteractiveDoorsProps) {
  const { scene } = useGLTF(SMALL_CITY_MODEL_URL);

  const doors = useMemo<DoorEntry[]>(() => {
    scene.updateMatrixWorld(true);
    const list: DoorEntry[] = [];
    const seen = new Set<string>();
    scene.traverse((child) => {
      if (seen.has(child.name)) return;
      if (isHingedDoorMesh(child.name) && (child as THREE.Mesh).isMesh) {
        seen.add(child.name);
        const clone = child.clone(true);
        const mesh = clone as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const worldPos = new THREE.Vector3();
        child.getWorldPosition(worldPos);

        const ud = (child.userData || {}) as Record<string, unknown>;
        const closedRotY = typeof ud.closed_rot_z === 'number' ? ud.closed_rot_z : child.rotation.y;
        const rawOpenRotY = typeof ud.open_rot_z === 'number' ? ud.open_rot_z : closedRotY + THREE.MathUtils.degToRad(90);
        const sign = rawOpenRotY >= closedRotY ? 1 : -1;
        const category = typeof ud.door_category === 'string'
          ? ud.door_category
          : child.name.includes('_Main_Leaf')
          ? 'APARTMENT_ENTRANCE'
          : 'INTERNAL_ROOM';
        // Crisp 90-degree rotation for all apartment entrance doors
        const openRotY = category === 'APARTMENT_ENTRANCE' ? closedRotY + sign * (Math.PI / 2) : rawOpenRotY;

        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.updateMatrix();

        let width = 0.86;
        if (mesh.geometry) {
          mesh.geometry.computeBoundingBox();
          const bb = mesh.geometry.boundingBox;
          if (bb) width = Math.max(0.55, bb.max.x - bb.min.x);
        }

        list.push({
          name: child.name,
          label: formatDoorLabel(child.name),
          category,
          position: [worldPos.x, worldPos.y, worldPos.z],
          closedRotY,
          openRotY,
          width,
          object: clone,
        });
      }
    });
    return list;
  }, [scene]);

  const openTargetRef = useRef<Record<string, boolean>>({});
  const progressRef = useRef<Record<string, number>>({});
  const groupRefs = useRef<(THREE.Group | null)[]>([]);
  const bodyRefs = useRef<(RapierRigidBody | null)[]>([]);
  const tempQuat = useMemo(() => new THREE.Quaternion(), []);
  const tempEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'XYZ'), []);

  useEffect(() => {
    apiRef.current = {
      toggleDoor: (name: string) => {
        const nextOpen = !openTargetRef.current[name];
        openTargetRef.current[name] = nextOpen;
        playDoorSound(nextOpen);
      },
      findNearestDoor: (px: number, py: number, pz: number) => {
        let best: { name: string; label: string; category: string; isOpen: boolean; d: number } | null = null;
        for (let i = 0; i < doors.length; i++) {
          const d = doors[i];
          if (Math.abs(py - d.position[1]) > 1.65) continue;
          // Measure distance from door CENTER (hinge + width/2 along closed leaf) for accurate approach prompting
          const cx = d.position[0] + Math.cos(d.closedRotY) * (d.width * 0.5);
          const cz = d.position[2] - Math.sin(d.closedRotY) * (d.width * 0.5);
          const dist = Math.hypot(px - cx, pz - cz);
          if (dist < 2.75 && (!best || dist < best.d)) {
            best = {
              name: d.name,
              label: d.label,
              category: d.category,
              isOpen: !!openTargetRef.current[d.name],
              d: dist,
            };
          }
        }
        return best
          ? { name: best.name, label: best.label, category: best.category, isOpen: best.isOpen }
          : null;
      },
    };
    const byCategory: Record<string, number> = {};
    const byFloor: Record<string, number> = {};
    for (const d of doors) {
      byCategory[d.category] = (byCategory[d.category] ?? 0) + 1;
      const fl = d.name.startsWith('GF_') ? 'GF' : d.name.startsWith('ROOF_') ? 'ROOF' : d.name.slice(0, 3);
      byFloor[fl] = (byFloor[fl] ?? 0) + 1;
    }
    (window as unknown as Record<string, unknown>).__GVR_DOORS__ = {
      totalHingedDoors: doors.length,
      apartmentEntranceCount: byCategory.APARTMENT_ENTRANCE ?? 0,
      staircaseDoorCount: (byCategory.STAIRCASE_ACCESS ?? 0) + doors.filter((d) => d.name.includes('Mumty')).length,
      byCategory,
      byFloor,
      allDoors: doors.map((d) => ({
        id: getCanonicalDoorId(d.name),
        mesh: d.name,
        category: d.category,
      })),
      getState: (name: string) => ({
        wantOpen: !!openTargetRef.current[name],
        progress: progressRef.current[name] ?? 0,
      }),
      toggleDoor: (name: string) => apiRef.current.toggleDoor(name),
    };
  }, [apiRef, doors]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const step = dt / DOOR_ANIM_DURATION;
    for (let i = 0; i < doors.length; i++) {
      const door = doors[i];
      const wantOpen = openTargetRef.current[door.name] ? 1 : 0;
      const cur = progressRef.current[door.name] ?? 0;
      if (cur === wantOpen) continue;

      const next = wantOpen > cur ? Math.min(1, cur + step) : Math.max(0, cur - step);
      progressRef.current[door.name] = next;

      const eased = easeInOutCubic(next);
      const angleY = THREE.MathUtils.lerp(door.closedRotY, door.openRotY, eased);
      const grp = groupRefs.current[i];
      if (grp) {
        grp.rotation.y = angleY;
      }
      const rb = bodyRefs.current[i];
      if (rb) {
        tempEuler.set(0, angleY, 0);
        tempQuat.setFromEuler(tempEuler);
        rb.setNextKinematicRotation({ x: tempQuat.x, y: tempQuat.y, z: tempQuat.z, w: tempQuat.w });
      }
    }
  });

  return (
    <group name="InteractiveDoorsRoot">
      {doors.map((d, idx) => (
        <group key={d.name}>
          <group
            ref={(el) => {
              groupRefs.current[idx] = el;
            }}
            position={d.position}
            rotation={[0, d.closedRotY, 0]}
            onClick={(e) => {
              e.stopPropagation();
              apiRef.current.toggleDoor(d.name);
            }}
          >
            <primitive object={d.object} />
          </group>

          <RigidBody
            ref={(el) => {
              bodyRefs.current[idx] = el;
            }}
            type="kinematicPosition"
            colliders={false}
            position={d.position}
            rotation={[0, d.closedRotY, 0]}
          >
            <CuboidCollider args={[d.width * 0.48, 1.02, 0.03]} position={[d.width * 0.5, 0, 0]} />
          </RigidBody>
        </group>
      ))}
    </group>
  );
}
