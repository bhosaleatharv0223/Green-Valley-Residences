import * as THREE from 'three';

export const TIME_MIN_HOUR = 6.0; // 6:00 AM
export const TIME_MAX_HOUR = 22.0; // 10:00 PM
export const DEFAULT_TIME_HOUR = 17.5; // 5:30 PM Golden Hour (showcases architecture beautifully)

interface TimeKeyframe {
  hour: number;
  label: string;
  horizon: string;
  mid: string;
  zenith: string;
  fog: string;
  dirColor: string;
  dirIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  warmScale: number;
  emissiveMul: number;
  sunDiscOpacity: number;
  sunDiscColor: string;
}

const KEYFRAMES: TimeKeyframe[] = [
  {
    hour: 6.0,
    label: 'Sunrise',
    horizon: '#f7c196',
    mid: '#c8a6c4',
    zenith: '#4c6ea6',
    fog: '#dfb8a8',
    dirColor: '#ffc08a',
    dirIntensity: 1.55,
    hemiSky: '#f0ccb8',
    hemiGround: '#4a463c',
    hemiIntensity: 0.68,
    exposure: 0.96,
    warmScale: 0.92,
    emissiveMul: 0.62,
    sunDiscOpacity: 0.90,
    sunDiscColor: '#ffd4a0',
  },
  {
    hour: 8.0,
    label: 'Morning',
    horizon: '#e8e7df',
    mid: '#b2d0ea',
    zenith: '#6498d0',
    fog: '#ccd9e4',
    dirColor: '#ffe8c2',
    dirIntensity: 2.35,
    hemiSky: '#c4def7',
    hemiGround: '#546141',
    hemiIntensity: 0.82,
    exposure: 1.0,
    warmScale: 0.35,
    emissiveMul: 0.22,
    sunDiscOpacity: 0.72,
    sunDiscColor: '#fff2d2',
  },
  {
    hour: 12.0,
    label: 'Noon',
    horizon: '#dce9f5',
    mid: '#a4c8ea',
    zenith: '#548fd0',
    fog: '#c4d8ea',
    dirColor: '#fff8ec',
    dirIntensity: 3.15,
    hemiSky: '#cae2fa',
    hemiGround: '#576842',
    hemiIntensity: 0.96,
    exposure: 0.95,
    warmScale: 0.12,
    emissiveMul: 0.10,
    sunDiscOpacity: 0.55,
    sunDiscColor: '#fffef5',
  },
  {
    hour: 15.0,
    label: 'Afternoon',
    horizon: '#e6e8ec',
    mid: '#abc9e6',
    zenith: '#5c91cb',
    fog: '#c7d5e2',
    dirColor: '#ffefd4',
    dirIntensity: 2.85,
    hemiSky: '#bdd7f2',
    hemiGround: '#54603f',
    hemiIntensity: 0.88,
    exposure: 0.98,
    warmScale: 0.22,
    emissiveMul: 0.16,
    sunDiscOpacity: 0.65,
    sunDiscColor: '#fff4dc',
  },
  {
    hour: 17.5,
    label: 'Golden Hour',
    horizon: '#f7b97e',
    mid: '#c9938f',
    zenith: '#4b6ca0',
    fog: '#d8aa8a',
    dirColor: '#ffbe73',
    dirIntensity: 2.45,
    hemiSky: '#e8b996',
    hemiGround: '#4a3d2d',
    hemiIntensity: 0.74,
    exposure: 1.0,
    warmScale: 0.78,
    emissiveMul: 0.58,
    sunDiscOpacity: 0.92,
    sunDiscColor: '#ffd18c',
  },
  {
    hour: 18.5,
    label: 'Sunset',
    horizon: '#e8826a',
    mid: '#875b85',
    zenith: '#283663',
    fog: '#9a6875',
    dirColor: '#ff8e5c',
    dirIntensity: 1.35,
    hemiSky: '#ba7e8e',
    hemiGround: '#2f2422',
    hemiIntensity: 0.56,
    exposure: 1.02,
    warmScale: 1.28,
    emissiveMul: 0.95,
    sunDiscOpacity: 0.85,
    sunDiscColor: '#ff9d6a',
  },
  {
    hour: 20.0,
    label: 'Blue Hour',
    horizon: '#3e4e7a',
    mid: '#1f2e58',
    zenith: '#0b142c',
    fog: '#212f54',
    dirColor: '#8cb2eb',
    dirIntensity: 0.90,
    hemiSky: '#46619c',
    hemiGround: '#211e1a',
    hemiIntensity: 0.56,
    exposure: 1.06,
    warmScale: 1.65,
    emissiveMul: 1.25,
    sunDiscOpacity: 0.15,
    sunDiscColor: '#bcd2f5',
  },
  {
    hour: 22.0,
    label: 'Night',
    horizon: '#141e38',
    mid: '#0b1224',
    zenith: '#040814',
    fog: '#0d152a',
    dirColor: '#7292cc',
    dirIntensity: 0.52,
    hemiSky: '#1f3057',
    hemiGround: '#11100e',
    hemiIntensity: 0.40,
    exposure: 1.08,
    warmScale: 2.05,
    emissiveMul: 1.48,
    sunDiscOpacity: 0.42,
    sunDiscColor: '#dce8ff',
  },
];

export interface SolarState {
  hour: number;
  label: string;
  formattedTime: string;
  isNight: boolean;
  sunPosition: [number, number, number];
  sunDiscPosition: [number, number, number];
  horizon: string;
  mid: string;
  zenith: string;
  fog: string;
  dirColor: string;
  dirIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  warmScale: number;
  emissiveMul: number;
  sunDiscOpacity: number;
  sunDiscColor: string;
}

const cA = new THREE.Color();
const cB = new THREE.Color();
const cOut = new THREE.Color();

function lerpColorHex(hexA: string, hexB: string, t: number): string {
  cA.set(hexA);
  cB.set(hexB);
  cOut.lerpColors(cA, cB, t);
  return `#${cOut.getHexString()}`;
}

export function formatHourLabel(hour: number): string {
  const clamped = Math.max(0, Math.min(23.99, hour));
  const h24 = Math.floor(clamped);
  const mins = Math.round((clamped - h24) * 60) % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

export function evaluateSolarState(rawHour: number): SolarState {
  const hour = THREE.MathUtils.clamp(rawHour, TIME_MIN_HOUR, TIME_MAX_HOUR);

  let k0 = KEYFRAMES[0];
  let k1 = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (hour >= KEYFRAMES[i].hour && hour <= KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, k1.hour - k0.hour);
  const t = THREE.MathUtils.clamp((hour - k0.hour) / span, 0, 1);

  // Pick nearest descriptive preset label
  const label = t < 0.5 ? k0.label : k1.label;

  // Physical sun arc from 6:00 AM (East, +X) -> 12:30 PM (High South, +Z) -> 6:45 PM (West, -X)
  // After 6:45 PM, smoothly transition directional key to elevated moonlight arc
  const isNight = hour >= 19.25;
  const lightRadius = 185;
  const discRadius = 620;

  let sx: number;
  let sy: number;
  let sz: number;

  if (!isNight) {
    const dayProgress = THREE.MathUtils.clamp((hour - 6.0) / 13.25, 0, 1);
    const azimuth = THREE.MathUtils.lerp(Math.PI * 0.08, Math.PI * 0.92, dayProgress); // East (+X) -> West (-X)
    const elevation = Math.max(0.09, Math.sin(dayProgress * Math.PI) * 1.12); // Low sunrise/sunset -> high noon
    sx = Math.cos(azimuth) * Math.cos(elevation);
    sy = Math.sin(elevation);
    sz = Math.sin(azimuth) * Math.cos(elevation) * 0.72 + 0.22; // Slightly forward (South/+Z) for gorgeous facade shadows
  } else {
    const nightProgress = THREE.MathUtils.clamp((hour - 19.25) / 3.0, 0, 1);
    const azimuth = THREE.MathUtils.lerp(Math.PI * 0.28, Math.PI * 0.62, nightProgress);
    const elevation = 0.68;
    sx = Math.cos(azimuth) * Math.cos(elevation);
    sy = Math.sin(elevation);
    sz = -Math.sin(azimuth) * Math.cos(elevation) * 0.55;
  }

  const invLen = 1 / Math.hypot(sx, sy, sz);
  const nx = sx * invLen;
  const ny = sy * invLen;
  const nz = sz * invLen;

  return {
    hour,
    label,
    formattedTime: formatHourLabel(hour),
    isNight,
    sunPosition: [nx * lightRadius, ny * lightRadius, nz * lightRadius],
    sunDiscPosition: [nx * discRadius, ny * discRadius, nz * discRadius],
    horizon: lerpColorHex(k0.horizon, k1.horizon, t),
    mid: lerpColorHex(k0.mid, k1.mid, t),
    zenith: lerpColorHex(k0.zenith, k1.zenith, t),
    fog: lerpColorHex(k0.fog, k1.fog, t),
    dirColor: lerpColorHex(k0.dirColor, k1.dirColor, t),
    dirIntensity: THREE.MathUtils.lerp(k0.dirIntensity, k1.dirIntensity, t),
    hemiSky: lerpColorHex(k0.hemiSky, k1.hemiSky, t),
    hemiGround: lerpColorHex(k0.hemiGround, k1.hemiGround, t),
    hemiIntensity: THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t),
    exposure: THREE.MathUtils.lerp(k0.exposure, k1.exposure, t),
    warmScale: THREE.MathUtils.lerp(k0.warmScale, k1.warmScale, t),
    emissiveMul: THREE.MathUtils.lerp(k0.emissiveMul, k1.emissiveMul, t),
    sunDiscOpacity: THREE.MathUtils.lerp(k0.sunDiscOpacity, k1.sunDiscOpacity, t),
    sunDiscColor: lerpColorHex(k0.sunDiscColor, k1.sunDiscColor, t),
  };
}
