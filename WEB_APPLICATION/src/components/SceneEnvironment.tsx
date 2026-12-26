import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { evaluateSolarState } from '../config/timeOfDay';

interface SceneEnvironmentProps {
  timeHour: number;
}

/**
 * Physically-inspired Dynamic Sunlight & Time-of-Day Environment.
 * Moves the actual sun/moon directional light across the sky, updates sky scattering,
 * fog, ACES exposure, and gradually ramps up architectural/garden/entrance lighting.
 */
export function SceneEnvironment({ timeHour }: SceneEnvironmentProps) {
  const { gl } = useThree();
  const solar = useMemo(() => evaluateSolarState(timeHour), [timeHour]);

  // Create sky dome geometry once (reused for zero GC spikes on slider drag)
  const skyGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(850, 24, 16);
    const pos = geo.attributes.position;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    return geo;
  }, []);

  // Update sky gradient vertex colors in place whenever timeHour changes
  useEffect(() => {
    const pos = skyGeo.attributes.position;
    const colAttr = skyGeo.attributes.color as THREE.BufferAttribute;
    const cHorizon = new THREE.Color(solar.horizon);
    const cMid = new THREE.Color(solar.mid);
    const cZenith = new THREE.Color(solar.zenith);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const yNorm = THREE.MathUtils.clamp(pos.getY(i) / 850, 0, 1);
      if (yNorm < 0.22) {
        tmp.lerpColors(cHorizon, cMid, yNorm / 0.22);
      } else {
        tmp.lerpColors(cMid, cZenith, (yNorm - 0.22) / 0.78);
      }
      colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colAttr.needsUpdate = true;
  }, [skyGeo, solar.horizon, solar.mid, solar.zenith]);

  // Adapt ACES Filmic exposure smoothly as daylight changes
  useEffect(() => {
    gl.toneMappingExposure = solar.exposure;
  }, [gl, solar.exposure]);

  useEffect(() => {
    return () => {
      skyGeo.dispose();
    };
  }, [skyGeo]);

  const ws = solar.warmScale;

  return (
    <>
      <color attach="background" args={[solar.mid]} />
      <fog attach="fog" args={[solar.fog, 240, 860]} />

      {/* Atmospheric gradient sky dome */}
      <mesh geometry={skyGeo} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>

      {/* Visible glowing Sun / Moon disc tracking exact physical light position */}
      <mesh position={solar.sunDiscPosition} frustumCulled={false}>
        <sphereGeometry args={[solar.isNight ? 14 : 20, 18, 14]} />
        <meshBasicMaterial
          color={solar.sunDiscColor}
          transparent
          opacity={solar.sunDiscOpacity}
          fog={false}
          depthWrite={false}
        />
      </mesh>

      {/* Primary moving Sun / Moonlight Directional Key with efficient RTX 2050-friendly shadows */}
      <directionalLight
        position={solar.sunPosition}
        intensity={solar.dirIntensity}
        color={solar.dirColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={15}
        shadow-camera-far={480}
        shadow-camera-left={-145}
        shadow-camera-right={145}
        shadow-camera-top={135}
        shadow-camera-bottom={-135}
        shadow-bias={-0.0005}
      />

      <hemisphereLight args={[solar.hemiSky, solar.hemiGround, solar.hemiIntensity]} />

      {/* Warm Porte-Cochere, Open 3000K Grand Lobby & Facade Accents (smoothly ramped by warmScale) */}
      <pointLight position={[0, 3.8, 10.6]} intensity={9 * ws} distance={18} decay={2} color="#ffd9a8" />
      <pointLight position={[0, 3.3, 4.8]} intensity={16 * ws} distance={20} decay={2} color="#ffe2ba" />
      <pointLight position={[0, 3.1, -0.6]} intensity={16 * ws} distance={18} decay={2} color="#ffdfba" />
      <pointLight position={[7.2, 3.0, 0.5]} intensity={14 * ws} distance={16} decay={2} color="#ffe3bf" />
      <pointLight position={[4.35, 3.0, -5.2]} intensity={14 * ws} distance={16} decay={2} color="#ffe0b5" />
      <pointLight position={[-7.2, 3.0, 0.5]} intensity={14 * ws} distance={16} decay={2} color="#ffe3bf" />

      {/* Entrance Monument Sign, Fountain, Pavilion, Garden & Facade Glow Accents */}
      <pointLight position={[-11.6, 2.2, 24.5]} intensity={14 * ws} distance={18} decay={2} color="#ffd499" />
      <pointLight position={[-2.0, 4.5, 22.8]} intensity={12 * ws} distance={16} decay={2} color="#ffdba8" />
      <pointLight position={[22.4, 3.2, 15.2]} intensity={16 * ws} distance={18} decay={2} color="#ffc982" />
      <pointLight position={[21.3, 1.2, 2.0]} intensity={10 * ws} distance={14} decay={2} color="#7be3ff" />
      <pointLight position={[0, 18.0, 16.0]} intensity={24 * ws} distance={38} decay={2} color="#ffd294" />

      {/* Traditional 3000K temple sanctum glow */}
      <pointLight position={[-27.25, 2.55, 15.7]} intensity={12 * ws} distance={10} decay={2} color="#ffbe68" />
      <pointLight position={[-24.75, 3.55, 15.7]} intensity={8 * ws} distance={12} decay={2} color="#ffd69c" />

      {/* Cached PBR environment reflections (frames=1 avoids GPU re-bake spikes while dragging slider) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.7}
          color="#fff4e0"
          scale={[40, 20, 1]}
          position={[30, 25, 30]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.0}
          color="#a9c9e8"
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
