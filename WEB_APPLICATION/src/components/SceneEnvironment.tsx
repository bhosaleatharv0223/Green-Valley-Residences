import { useMemo } from 'react';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { LightingMood } from '../types/property';

interface SceneEnvironmentProps {
  mood: LightingMood;
}

const MOOD_PRESETS: Record<
  LightingMood,
  {
    horizon: string;
    mid: string;
    zenith: string;
    bg: string;
    fog: string;
    dirPos: [number, number, number];
    dirIntensity: number;
    dirColor: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    warmScale: number;
  }
> = {
  day: {
    horizon: '#dce9f5',
    mid: '#a9c9e8',
    zenith: '#6a9ed4',
    bg: '#a9c9e8',
    fog: '#b8d0e6',
    dirPos: [105, 130, 120],
    dirIntensity: 2.85,
    dirColor: '#ffecd0',
    hemiSky: '#b9d8f7',
    hemiGround: '#4d5e39',
    hemiIntensity: 0.88,
    warmScale: 0.35,
  },
  blue_hour: {
    horizon: '#4e5478',
    mid: '#233158',
    zenith: '#0c152d',
    bg: '#1c2747',
    fog: '#253152',
    dirPos: [-90, 95, -90],
    dirIntensity: 0.95,
    dirColor: '#8aaee6',
    hemiSky: '#445d94',
    hemiGround: '#24221d',
    hemiIntensity: 0.62,
    warmScale: 1.45,
  },
  night: {
    horizon: '#141e38',
    mid: '#0b1224',
    zenith: '#040814',
    bg: '#080e1d',
    fog: '#0d152a',
    dirPos: [-75, 110, -85],
    dirIntensity: 0.42,
    dirColor: '#6687c7',
    hemiSky: '#1c2b4f',
    hemiGround: '#11100e',
    hemiIntensity: 0.38,
    warmScale: 1.85,
  },
};

export function SceneEnvironment({ mood }: SceneEnvironmentProps) {
  const cfg = MOOD_PRESETS[mood];

  const skyGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(850, 24, 16);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cHorizon = new THREE.Color(cfg.horizon);
    const cMid = new THREE.Color(cfg.mid);
    const cZenith = new THREE.Color(cfg.zenith);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const yNorm = THREE.MathUtils.clamp(pos.getY(i) / 850, 0, 1);
      if (yNorm < 0.18) {
        tmp.lerpColors(cHorizon, cMid, yNorm / 0.18);
      } else {
        tmp.lerpColors(cMid, cZenith, (yNorm - 0.18) / 0.82);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [cfg.horizon, cfg.mid, cfg.zenith]);

  const ws = cfg.warmScale;

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fog attach="fog" args={[cfg.fog, 240, 860]} />

      <mesh geometry={skyGeo} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>

      <directionalLight
        position={cfg.dirPos}
        intensity={cfg.dirIntensity}
        color={cfg.dirColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={460}
        shadow-camera-left={-150}
        shadow-camera-right={150}
        shadow-camera-top={140}
        shadow-camera-bottom={-140}
        shadow-bias={-0.0005}
      />

      <hemisphereLight args={[cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity]} />

      {/* Warm Porte-Cochere, Open 3000K Grand Lobby & Facade Accents */}
      <pointLight position={[0, 3.8, 10.6]} intensity={9 * ws} distance={18} decay={2} color="#ffd9a8" />
      <pointLight position={[0, 3.3, 4.8]} intensity={16 * ws} distance={20} decay={2} color="#ffe2ba" />
      <pointLight position={[0, 3.1, -0.6]} intensity={16 * ws} distance={18} decay={2} color="#ffdfba" />
      <pointLight position={[7.2, 3.0, 0.5]} intensity={14 * ws} distance={16} decay={2} color="#ffe3bf" />
      <pointLight position={[4.35, 3.0, -5.2]} intensity={14 * ws} distance={16} decay={2} color="#ffe0b5" />
      <pointLight position={[-7.2, 3.0, 0.5]} intensity={14 * ws} distance={16} decay={2} color="#ffe3bf" />

      {/* Entrance Monument Sign, Fountain, Pavilion & Garden Glow Accents (Three Z = -Blender Y!) */}
      <pointLight position={[-11.6, 2.2, 24.5]} intensity={14 * ws} distance={18} decay={2} color="#ffd499" />
      <pointLight position={[-2.0, 4.5, 22.8]} intensity={12 * ws} distance={16} decay={2} color="#ffdba8" />
      <pointLight position={[22.4, 3.2, 15.2]} intensity={16 * ws} distance={18} decay={2} color="#ffc982" />
      <pointLight position={[21.3, 1.2, 2.0]} intensity={10 * ws} distance={14} decay={2} color="#7be3ff" />
      <pointLight position={[0, 18.0, 16.0]} intensity={24 * ws} distance={38} decay={2} color="#ffd294" />

      {/* Traditional 3000K temple sanctum glow */}
      <pointLight position={[-27.25, 2.55, 15.7]} intensity={12 * ws} distance={10} decay={2} color="#ffbe68" />
      <pointLight position={[-24.75, 3.55, 15.7]} intensity={8 * ws} distance={12} decay={2} color="#ffd69c" />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={mood === 'day' ? 2.2 : 1.1}
          color={mood === 'day' ? '#fff4e0' : '#9bb8eb'}
          scale={[40, 20, 1]}
          position={[30, 25, 30]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={mood === 'day' ? 1.2 : 0.7}
          color={mood === 'day' ? '#a9c9e8' : '#324a7d'}
          scale={[60, 60, 1]}
          position={[0, 50, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.6}
          color="#4f6338"
          scale={[80, 80, 1]}
          position={[0, -20, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>
    </>
  );
}
