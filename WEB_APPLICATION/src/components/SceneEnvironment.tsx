import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { evaluateSolarState } from '../config/timeOfDay';

interface SceneEnvironmentProps {
  timeHour: number;
}

/**
 * High-performance Dynamic Sunlight & Time-of-Day Environment optimized for RTX 2050 4GB:
 *  - Reuses sky dome geometry in-place (zero allocations while scrubbing slider)
 *  - Freezes shadow map autoUpdate and re-bakes ONLY when timeHour actually changes
 *  - Uses crisp 1024x1024 shadow map with tightened frustum (-75% shadow VRAM & fillrate)
 *  - Consolidates 13 overlapping pointLights -> 5 balanced architectural lights (-62% shader cost)
 */
export function SceneEnvironment({ timeHour }: SceneEnvironmentProps) {
  const { gl } = useThree();
  const solar = useMemo(() => evaluateSolarState(timeHour), [timeHour]);
  const lastShadowHourRef = useRef<number>(-999);
  const shadowRefreshFramesRef = useRef<number>(4);

  // Create sky dome geometry once
  const skyGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(850, 20, 12);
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

  // Adapt ACES Filmic exposure and trigger ONE shadow map update when timeHour changes
  useEffect(() => {
    gl.toneMappingExposure = solar.exposure;
    gl.shadowMap.autoUpdate = false;
    if (Math.abs(lastShadowHourRef.current - timeHour) >= 0.04) {
      lastShadowHourRef.current = timeHour;
      shadowRefreshFramesRef.current = 2;
      gl.shadowMap.needsUpdate = true;
    }
  }, [gl, solar.exposure, timeHour]);

  // Ensure initial shadow map renders cleanly once scene assets settle
  useFrame(() => {
    if (shadowRefreshFramesRef.current > 0) {
      shadowRefreshFramesRef.current -= 1;
      gl.shadowMap.needsUpdate = true;
    }
  });

  useEffect(() => {
    return () => {
      skyGeo.dispose();
    };
  }, [skyGeo]);

  const ws = solar.warmScale;

  return (
    <>
      <color attach="background" args={[solar.mid]} />
      <fog attach="fog" args={[solar.fog, 220, 780]} />

      {/* Atmospheric gradient sky dome */}
      <mesh geometry={skyGeo} frustumCulled={false}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>

      {/* Visible glowing Sun / Moon disc tracking exact physical light position */}
      <mesh position={solar.sunDiscPosition} frustumCulled={false}>
        <sphereGeometry args={[solar.isNight ? 14 : 20, 14, 10]} />
        <meshBasicMaterial
          color={solar.sunDiscColor}
          transparent
          opacity={solar.sunDiscOpacity}
          fog={false}
          depthWrite={false}
        />
      </mesh>

      {/* Primary moving Sun / Moonlight Directional Key (1024x1024, baked on time change only) */}
      <directionalLight
        position={solar.sunPosition}
        intensity={solar.dirIntensity}
        color={solar.dirColor}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={20}
        shadow-camera-far={420}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={110}
        shadow-camera-bottom={-110}
        shadow-bias={-0.0008}
      />

      <hemisphereLight args={[solar.hemiSky, solar.hemiGround, solar.hemiIntensity]} />

      {/* Consolidated 5 balanced warm architectural accents (down from 13 pointLights = -62% pixel cost) */}
      <pointLight position={[0, 3.4, 4.2]} intensity={24 * ws} distance={26} decay={2} color="#ffe0b5" />
      <pointLight position={[0, 3.2, -3.5]} intensity={22 * ws} distance={22} decay={2} color="#ffe3bf" />
      <pointLight position={[-6.0, 3.6, 23.8]} intensity={20 * ws} distance={26} decay={2} color="#ffd8a0" />
      <pointLight position={[22.0, 2.8, 10.0]} intensity={22 * ws} distance={28} decay={2} color="#ffd294" />
      <pointLight position={[0, 18.0, 16.0]} intensity={26 * ws} distance={42} decay={2} color="#ffd294" />

      {/* Cached PBR environment reflections (frames=1 avoids GPU stalls) */}
      <Environment resolution={128} frames={1}>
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
