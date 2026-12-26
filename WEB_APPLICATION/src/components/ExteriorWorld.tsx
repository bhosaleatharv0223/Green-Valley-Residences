import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import * as THREE from 'three';

import { evaluateSolarState } from '../config/timeOfDay';
import { applyRealisticAsphalt } from '../config/asphaltMaterial';

useGLTF.setDecoderPath('/draco/');

const SMALL_CITY_MODEL_URL = '/models/GREEN_VALLEY_RESIDENCES_COMPLETE_SMALL_CITY.glb?v=22';

const DYNAMIC_INTERACTIVE_PREFIXES = [
  'ENT_DoorLeaf_',
  'ENT_DoorHandle_',
  'ENT_Door_Pivot_',
  'ENT_Slide_Door_',
  'ENT_Slide_Leaf_',
  'DOOR_GF_Grand_Lobby_Entrance_',
  'BOOM_Entry_Arm',
  'LIFT_01_',
  'LIFT_02_',
  'GF_Lift1_Door_',
  'GF_Lift2_Door_',
  'F01_Lift1_Door_',
  'F01_Lift2_Door_',
  'F02_Lift1_Door_',
  'F02_Lift2_Door_',
  'F03_Lift1_Door_',
  'F03_Lift2_Door_',
  'F04_Lift1_Door_',
  'F04_Lift2_Door_',
  'F05_Lift1_Door_',
  'F05_Lift2_Door_',
  'F06_Lift1_Door_',
  'F06_Lift2_Door_',
  'F07_Lift1_Door_',
  'F07_Lift2_Door_',
  'F08_Lift1_Door_',
  'F08_Lift2_Door_',
  'F09_Lift1_Door_',
  'F09_Lift2_Door_',
  'F10_Lift1_Door_',
  'F10_Lift2_Door_',
];

const VISUAL_ONLY_KEYWORDS = [
  'Distant_Hills',
  'Sahyadri_',
  'Green_Fields',
  'CITY_Tree_',
  'CITY_Streetlight_',
  'CITY_Person_',
  'CITY_Vehicle_',
  'CITY_Fire_Tender_',
  'ENV_Surround_Tree_',
  '_Canopy',
  'Shrub',
  'Bush',
  'Grass_Tuft',
  'Planter_Plant',
  'Ornamental',
  'Palm_Leaf',
  'Leaves',
  'ROOF_',
  'PT_Bot_',
  'PT_HwyPole_',
  'PT_HwyArm_',
  'PT_HwyLamp',
  'PT_BalcLED_',
  'PT_CrownLED_',
  'PT_VLED_',
  'PT_BUILDING_',
  'PT_Pavilion_Halo',
  'PT_Bollard_Lamp',
  'PT_Ent_Fountain_Jet',
  'RUG_2BHK_',
  'DECOR_',
  'LED_',
  'SOFA_Pillow_',
  'SOFA_ThrowBlanket_',
  'BED_Area_Rug',
  'BED_Cove_Lighting',
  'BED_Ceiling_Spotlights',
  'BED_Pillows',
  'BED_Decorative_Cushions',
  'BED_Blanket',
  'BED_Bedsheet',
  'BED_Shelf_Trailing_Plant',
  'BED_LeftTable_Plant',
  'HK_Floor_',
  'HK_Hall_AreaRug',
  'HK_Skirting_',
  'HK_Spot_',
  'HK_CoveLED_',
  'HK_OakShelf_LED_',
  'HK_Kitchen_UnderLED',
  'HK_Sofa_Pillow_',
  'HK_Hall_Plant',
  'HK_Kitchen_Plant',
  'HK_Kitchen_Spice',
  'HK_Kitchen_ChopBoard',
  'BED2_Area_Rug',
  'BED2_Cove_Lighting',
  'BED2_Pillows',
  'BED2_Decorative_Cushions',
  'HALL_TV_LED_',
  'HALL_CompactSofa_Pillow',
  'FLR_LED_',
  'FLR_Decor_',
  '1BHK_Floor_',
  '1BHK_Hall_Rug',
  '1BHK_Skirt_',
  '1BHK_Spot_',
  '1BHK_Cove_',
  '1BHK_TV_LED_',
  '1BHK_TV_Console_LED',
  '1BHK_K_UnderLED',
  '1BHK_Sofa_Pillow_',
  '1BHK_Decor_',
  '1BHK_K_Plant',
  '1BHK_K_ChopBoard',
  'F02B_Rug',
  'F02B_Skirt_',
  'F02B_Cove_',
  'F02B_Spot_',
  'F02B_Headboard_LED',
  'F02B_Balc_FloorLED',
  'F02B_Balc_WallLight',
  'F02B_Pillow_',
  'F02B_Cushion_',
  'F02B_BalcPlant_',
];

const UPPER_FLOOR_PROP_PREFIXES = ['F02_', 'F03_', 'F04_', 'F05_', 'F06_', 'F07_', 'F08_', 'F09_', 'F10_'];
const UPPER_PROP_TOKENS = [
  '_Bed', '_Sofa', '_Table', '_Chair', '_Wardrobe', '_Cabinet', '_Sink', '_Toilet',
  '_Plant', '_Lamp', '_Rug', '_Tv', '_Kitchen_', '_Cupboard', '_Mirror', '_Shower',
  '_Pillow', '_Blanket', '_Shelf', '_Balcony_Pot', '_Light',
];

function isVisualOnlyMesh(name: string): boolean {
  if (matchesAny(name, VISUAL_ONLY_KEYWORDS, false)) return true;
  if (matchesAny(name, UPPER_FLOOR_PROP_PREFIXES, true) && matchesAny(name, UPPER_PROP_TOKENS, false)) {
    return true;
  }
  return false;
}

function matchesAny(name: string, list: string[], prefixMode = false): boolean {
  for (const token of list) {
    if (prefixMode ? name.startsWith(token) : name.includes(token)) {
      return true;
    }
  }
  return false;
}

const INTERIOR_FLOOR_RE = /^F(\d\d)_Flat\d\d_/;

function setupSceneOnce(root: THREE.Object3D, timeHour: number) {
  const emissiveMul = evaluateSolarState(timeHour).emissiveMul;
  const emissiveMats = new Set<THREE.MeshStandardMaterial>();
  const floorInteriors = new Map<number, THREE.Mesh[]>();

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const nm = mesh.name;

    // Freeze static world transform matrix once (saves ~20,414 CPU mat4 muls/frame)
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();

    // Bucket apartment interior meshes by floor for zero-pop visibility culling (-11,136 draw calls!)
    const m = INTERIOR_FLOOR_RE.exec(nm);
    if (m) {
      const fl = parseInt(m[1], 10);
      let bucket = floorInteriors.get(fl);
      if (!bucket) {
        bucket = [];
        floorInteriors.set(fl, bucket);
      }
      bucket.push(mesh);
      // Interior furniture/decor never needs to render into the outdoor sunlight shadow map!
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    } else {
      const isDistantRidge =
        nm.includes('Distant_Hills') || nm.includes('Sahyadri_') || nm.includes('Green_Fields');
      const isSmallOrFlat =
        nm.includes('_LED') ||
        nm.includes('BalcLED') ||
        nm.includes('RoadMark') ||
        nm.includes('Line_') ||
        nm.includes('Skirt') ||
        nm.includes('Glass') ||
        nm.includes('Rug') ||
        nm.includes('Tile_') ||
        nm.includes('Marble') ||
        nm.includes('Patch');
      mesh.castShadow = !isDistantRidge && !isSmallOrFlat;
      mesh.receiveShadow = true;
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const rawMat of mats) {
      const mat = rawMat as THREE.MeshStandardMaterial | undefined;
      if (!mat) continue;

      if (!mat.userData.__asphaltApplied && applyRealisticAsphalt(mat, nm)) {
        mat.userData.__asphaltApplied = true;
        continue;
      }

      if (mat.map) mat.map.anisotropy = 4;
      if (mat.normalMap) mat.normalMap.anisotropy = 4;
      if (mat.roughnessMap) mat.roughnessMap.anisotropy = 4;

      const isFoliage =
        mat.alphaTest > 0 ||
        mat.name.includes('Foliage') ||
        mat.name.includes('Ornamental_Leaf') ||
        mat.name.startsWith('BOT_Mat_');

      if (isFoliage) {
        if (mat.map) mat.alphaTest = 0.45;
        mat.transparent = false;
        mat.depthWrite = true;
        mat.side = THREE.DoubleSide;
        mat.needsUpdate = true;
      } else if (nm.includes('Glass') || mat.name.includes('Glass')) {
        mat.transparent = true;
        mat.opacity = mat.name.includes('Shell') ? 0.92 : Math.min(mat.opacity || 0.36, 0.42);
        mat.roughness = 0.08;
        mat.metalness = 0.12;
        mat.depthWrite = mat.name.includes('Shell');
        if (mat.userData.__baseEmissive === undefined) {
          mat.userData.__baseEmissive = mat.emissiveIntensity || 0;
        }
        mat.emissiveIntensity = (mat.userData.__baseEmissive as number) * emissiveMul;
        emissiveMats.add(mat);
        mat.needsUpdate = true;
      } else if (
        mat.name.startsWith('PT_Mat_LED') ||
        mat.name.startsWith('PT_Mat_Signage_Gold') ||
        mat.name.startsWith('PT_Mat_Streetlight') ||
        mat.name.startsWith('PT_Mat_Fountain_Water') ||
        mat.name.startsWith('PT_Mat_Brand_Leaf')
      ) {
        if (mat.userData.__baseEmissive === undefined) {
          mat.userData.__baseEmissive = mat.emissiveIntensity || 1.0;
        }
        mat.emissiveIntensity = (mat.userData.__baseEmissive as number) * emissiveMul;
        emissiveMats.add(mat);
        mat.needsUpdate = true;
      }
    }
  });

  return { emissiveMats: Array.from(emissiveMats), floorInteriors };
}

function ApprovedBlenderScene({
  timeHour,
  visibleInteriorFloor,
}: {
  timeHour: number;
  visibleInteriorFloor: number | null;
}) {
  const { scene } = useGLTF(SMALL_CITY_MODEL_URL);

  const { collidableScene, visualOnlyScene, emissiveMats, floorInteriors } = useMemo(() => {
    const colRoot = scene.clone(true);
    const visRoot = scene.clone(true);

    const dropFromCol: THREE.Object3D[] = [];
    colRoot.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const nm = child.name;
        if (matchesAny(nm, DYNAMIC_INTERACTIVE_PREFIXES, true) || isVisualOnlyMesh(nm)) {
          dropFromCol.push(child);
        }
      }
    });
    for (const o of dropFromCol) o.removeFromParent();

    const dropFromVis: THREE.Object3D[] = [];
    visRoot.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const nm = child.name;
        if (matchesAny(nm, DYNAMIC_INTERACTIVE_PREFIXES, true) || !isVisualOnlyMesh(nm)) {
          dropFromVis.push(child);
        }
      }
    });
    for (const o of dropFromVis) o.removeFromParent();

    const colMeta = setupSceneOnce(colRoot, timeHour);
    const visMeta = setupSceneOnce(visRoot, timeHour);

    // Merge floor interior buckets & emissive material caches
    const mergedFloors = new Map<number, THREE.Mesh[]>();
    for (const src of [colMeta.floorInteriors, visMeta.floorInteriors]) {
      src.forEach((meshes, fl) => {
        const existing = mergedFloors.get(fl) ?? [];
        existing.push(...meshes);
        mergedFloors.set(fl, existing);
      });
    }
    const mergedEmissive = Array.from(new Set([...colMeta.emissiveMats, ...visMeta.emissiveMats]));

    return {
      collidableScene: colRoot,
      visualOnlyScene: visRoot,
      emissiveMats: mergedEmissive,
      floorInteriors: mergedFloors,
    };
  }, [scene]);

  // O(25) fast emissive update when dragging Time-of-Day slider (down from O(40,000)!)
  useEffect(() => {
    const emissiveMul = evaluateSolarState(timeHour).emissiveMul;
    for (const mat of emissiveMats) {
      const base = (mat.userData.__baseEmissive as number) ?? 0;
      mat.emissiveIntensity = base * emissiveMul;
    }
  }, [emissiveMats, timeHour]);

  // Smart Interior Visibility Culling: hides 11,136 interior meshes outside, or shows only active floor inside!
  useEffect(() => {
    floorInteriors.forEach((meshes, fl) => {
      const shouldShow =
        visibleInteriorFloor !== null && Math.abs(fl - visibleInteriorFloor) <= 0;
      for (let i = 0; i < meshes.length; i++) {
        meshes[i].visible = shouldShow;
      }
    });
  }, [floorInteriors, visibleInteriorFloor]);

  return (
    <>
      <RigidBody type="fixed" colliders="trimesh">
        <primitive object={collidableScene} />
      </RigidBody>
      <primitive object={visualOnlyScene} />
    </>
  );
}

export function ExteriorWorld({
  timeHour = 17.5,
  visibleInteriorFloor = null,
}: {
  timeHour?: number;
  visibleInteriorFloor?: number | null;
}) {
  return (
    <group name="GreenValleyWorld">
      {/* Unified authoritative export directly from GREEN_VALLEY_RESIDENCES_2BHK_OPEN_BALCONY_DOORS.blend */}
      <ApprovedBlenderScene timeHour={timeHour} visibleInteriorFloor={visibleInteriorFloor} />

      {/* Smooth invisible entrance ramp over front lobby threshold steps (Z=10.85 -> Z=8.35, Y=0.0 -> 0.28) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[3.2, 0.06, 1.38]}
          position={[0, 0.11, 9.65]}
          rotation={[0.105, 0, 0]}
        />
      </RigidBody>

      {/* Smooth invisible entrance ramp over temple front steps (Three X=-21.2..-23.2, Z=+15.7, Y=0.04..1.12) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[1.15, 0.06, 1.55]}
          position={[-22.2, 0.56, 15.7]}
          rotation={[0, 0, -0.495]}
        />
      </RigidBody>
    </group>
  );
}

useGLTF.preload(SMALL_CITY_MODEL_URL);
