import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { APARTMENTS, ApartmentRecord, ApartmentType } from '../config/apartments';

export interface ApartmentFilterState {
  tower: string; // 'ALL' | 'Tower A'
  floor: number | 'ALL';
  type: ApartmentType | 'ALL';
}

interface ApartmentExplorerOverlay3DProps {
  active: boolean;
  filters: ApartmentFilterState;
  hoveredId: string | null;
  selectedId: string | null;
  onHoverChange: (apt: ApartmentRecord | null, screenPos: { x: number; y: number } | null) => void;
  onSelectApartment: (apt: ApartmentRecord | null) => void;
}

const GOLD_HEX = 0xc8a96a;
const WARM_LIGHT_HEX = 0xffe0a3;

function matchesFilter(apt: ApartmentRecord, filters: ApartmentFilterState): boolean {
  if (filters.tower !== 'ALL' && apt.tower !== filters.tower) return false;
  if (filters.floor !== 'ALL' && apt.floor !== filters.floor) return false;
  if (filters.type !== 'ALL' && apt.type !== filters.type) return false;
  return true;
}

export function ApartmentExplorerOverlay3D({
  active,
  filters,
  hoveredId,
  selectedId,
  onHoverChange,
  onSelectApartment,
}: ApartmentExplorerOverlay3DProps) {
  const { camera, gl } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const hitMeshesRef = useRef<THREE.Mesh[]>([]);
  const downPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const highlightOpacityRef = useRef<Record<string, number>>({});

  // Build shared unit box geometry + edges geometry once
  const { unitBoxGeo, unitEdgesGeo } = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(box);
    return { unitBoxGeo: box, unitEdgesGeo: edges };
  }, []);

  // Build per-apartment invisible hit meshes and highlight materials once
  const apartmentItems = useMemo(() => {
    return APARTMENTS.map((apt) => {
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.FrontSide,
      });
      const fillMat = new THREE.MeshBasicMaterial({
        color: WARM_LIGHT_HEX,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: GOLD_HEX,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      return { apt, hitMat, fillMat, edgeMat };
    });
  }, []);

  // Clean up GPU resources on unmount
  useEffect(() => {
    return () => {
      unitBoxGeo.dispose();
      unitEdgesGeo.dispose();
      for (const item of apartmentItems) {
        item.hitMat.dispose();
        item.fillMat.dispose();
        item.edgeMat.dispose();
      }
    };
  }, [unitBoxGeo, unitEdgesGeo, apartmentItems]);

  // Real-time Raycaster pointer listeners (hover & click-to-pin)
  useEffect(() => {
    if (!active) {
      onHoverChange(null, null);
      return;
    }
    const dom = gl.domElement;

    const getIntersections = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = hitMeshesRef.current.filter((m) => m && m.visible);
      return raycaster.intersectObjects(targets, false);
    };

    const onPointerMove = (e: PointerEvent) => {
      const hits = getIntersections(e.clientX, e.clientY);
      if (hits.length > 0) {
        const data = hits[0].object.userData as ApartmentRecord;
        if (data?.apartmentId) {
          dom.style.cursor = 'pointer';
          onHoverChange(data, { x: e.clientX, y: e.clientY });
          return;
        }
      }
      dom.style.cursor = '';
      onHoverChange(null, null);
    };

    const onPointerDown = (e: PointerEvent) => {
      downPosRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      // Ignore orbit drags (> 6px movement)
      const dx = e.clientX - downPosRef.current.x;
      const dy = e.clientY - downPosRef.current.y;
      if (Math.hypot(dx, dy) > 6) return;

      const hits = getIntersections(e.clientX, e.clientY);
      if (hits.length > 0) {
        const data = hits[0].object.userData as ApartmentRecord;
        if (data?.apartmentId) {
          onSelectApartment(data);
          return;
        }
      }
      // Clicking empty space clears pinned selection
      onSelectApartment(null);
    };

    const onPointerLeave = () => {
      dom.style.cursor = '';
      onHoverChange(null, null);
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);

    return () => {
      dom.style.cursor = '';
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [active, camera, gl, pointer, raycaster, onHoverChange, onSelectApartment]);

  // Smooth highlight animation loop (subtle gold outline + slight warm illumination)
  const anyFilterActive =
    filters.tower !== 'ALL' || filters.floor !== 'ALL' || filters.type !== 'ALL';

  useFrame((_, delta) => {
    if (!active) return;
    const lerpAlpha = 1 - Math.exp(-10.0 * Math.min(delta, 0.05));

    for (const item of apartmentItems) {
      const id = item.apt.apartmentId;
      const isHovered = id === hoveredId;
      const isSelected = id === selectedId;
      const isFilteredMatch = anyFilterActive && matchesFilter(item.apt, filters);

      const targetLevel = isSelected
        ? 1.0
        : isHovered
        ? 0.92
        : isFilteredMatch
        ? 0.48
        : 0.0;

      const prev = highlightOpacityRef.current[id] ?? 0;
      const next = prev + (targetLevel - prev) * lerpAlpha;
      highlightOpacityRef.current[id] = Math.abs(next - targetLevel) < 0.002 ? targetLevel : next;

      // Subtle warm interior illumination + crisp gold outline
      item.fillMat.opacity = next * 0.16;
      item.edgeMat.opacity = Math.min(1, next * 0.95);
    }
  });

  if (!active) return null;

  return (
    <group ref={groupRef} name="APARTMENT_EXPLORER_OVERLAY_3D">
      {apartmentItems.map((item, idx) => {
        const { apt, hitMat, fillMat, edgeMat } = item;
        const visibleForRay = matchesFilter(apt, filters);
        return (
          <group
            key={apt.apartmentId}
            position={apt.boxCenter}
            scale={apt.boxSize}
          >
            {/* Invisible raycaster volume carrying exact apartment metadata */}
            <mesh
              ref={(el) => {
                if (el) hitMeshesRef.current[idx] = el;
              }}
              name={apt.apartmentId}
              geometry={unitBoxGeo}
              material={hitMat}
              visible={visibleForRay}
              userData={{
                apartmentId: apt.apartmentId,
                tower: apt.tower,
                floor: apt.floor,
                flatNumber: apt.flatNumber,
                type: apt.type,
                direction: apt.direction,
                areaSqFt: apt.areaSqFt,
                floorElevationY: apt.floorElevationY,
                boxCenter: apt.boxCenter,
                boxSize: apt.boxSize,
                entryPosition: apt.entryPosition,
                entryTarget: apt.entryTarget,
                spawnPosition: apt.spawnPosition,
                yawRad: apt.yawRad,
                pitchRad: apt.pitchRad,
              }}
            />

            {/* Subtle warm illumination box */}
            <mesh
              geometry={unitBoxGeo}
              material={fillMat}
              raycast={() => null}
              renderOrder={2}
            />

            {/* Crisp subtle gold outline */}
            <lineSegments
              geometry={unitEdgesGeo}
              material={edgeMat}
              raycast={() => null}
              renderOrder={3}
            />
          </group>
        );
      })}
    </group>
  );
}
