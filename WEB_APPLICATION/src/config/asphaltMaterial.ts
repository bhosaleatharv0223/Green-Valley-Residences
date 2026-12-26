import * as THREE from 'three';

let cachedAsphaltTextures: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null = null;

/**
 * Generates a seamless 512x512 dark charcoal-black asphalt PBR texture set
 * centered strictly at #252525 (RGB 37,37,37) with fine mineral aggregate grain,
 * subtle macro tone variation, and matte roughness (0.82-0.94, zero plastic gloss).
 */
export function getRealisticAsphaltTextures() {
  if (cachedAsphaltTextures) return cachedAsphaltTextures;

  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  // Fast deterministic PRNG for consistent crisp asphalt grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const fy = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * Math.PI * 2;
      const idx = (y * size + x) * 4;

      // Subtle seamless macro wear variation (periodic sin/cos waves)
      const macro =
        Math.sin(fx * 2 + fy) * 0.5 +
        Math.cos(fx - fy * 3) * 0.35 +
        Math.sin(fx * 5 - fy * 2) * 0.15;

      // Fine mineral aggregate speckle (never pure black #000000)
      const n1 = rand() - 0.5;
      const n2 = rand() > 0.96 ? 12 + rand() * 14 : 0; // rare bright mineral fleck
      const val = Math.max(24, Math.min(72, Math.round(37 + macro * 3.5 + n1 * 13 + n2)));

      aImg.data[idx] = val;
      aImg.data[idx + 1] = val;
      aImg.data[idx + 2] = Math.min(76, val + 1); // ultra-subtle cool slate tint
      aImg.data[idx + 3] = 255;

      // Matte asphalt roughness: 0.82 - 0.94 (209 - 240 in 0..255)
      const rVal = Math.max(204, Math.min(244, Math.round(224 - macro * 6 + n1 * 18)));
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      // Fine aggregate bump relief
      const bVal = Math.max(0, Math.min(255, Math.round(128 + n1 * 90 + (n2 > 0 ? 45 : 0) + macro * 12)));
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const makeTex = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.anisotropy = 8;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedAsphaltTextures = {
    map: makeTex(albedoCanvas, true),
    roughnessMap: makeTex(roughCanvas, false),
    bumpMap: makeTex(bumpCanvas, false),
  };
  return cachedAsphaltTextures;
}

const VEHICLE_ROAD_NAMES = new Set([
  'CITY_Road_Network',
  'CITY_Surface_Parking',
  'HWY_Asphalt_Main',
  'PARK_Asphalt_Surface',
  'ROAD_Entrance_Apron',
  'ROAD_Front_Driveway_Loop',
  'ROAD_Internal_Entry_Stem',
  'ROAD_Parking_Approach',
]);

/**
 * Applies the realistic #252525 asphalt PBR material strictly to vehicle road meshes
 * and MAT_Asphalt — leaves sidewalks, footpaths, road markings, curbs & drainage untouched.
 */
export function applyRealisticAsphalt(mat: THREE.MeshStandardMaterial, meshName: string) {
  const isAsphaltMat = (mat.name || '').toLowerCase() === 'mat_asphalt';
  const isRoadMesh = VEHICLE_ROAD_NAMES.has(meshName);
  if (!isAsphaltMat && !isRoadMesh) return false;

  const { map, roughnessMap, bumpMap } = getRealisticAsphaltTextures();
  mat.color.set('#ffffff'); // albedo texture carries exact #252525 charcoal-black
  mat.map = map;
  mat.roughness = 0.88;
  mat.roughnessMap = roughnessMap;
  mat.metalness = 0.0;
  mat.bumpMap = bumpMap;
  mat.bumpScale = 0.035;
  mat.envMapIntensity = 0.35; // subtle natural sky reflection, zero plastic glare
  mat.needsUpdate = true;
  return true;
}
