import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { SpawnPreset } from '../types/property';

interface OrbitMasterplanControllerProps {
  active: boolean;
  cameraTrigger: { preset: SpawnPreset; nonce: number };
}

export function OrbitMasterplanController({ active, cameraTrigger }: OrbitMasterplanControllerProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const goalPos = useRef(new THREE.Vector3(-54, 128, 168));
  const goalTarget = useRef(new THREE.Vector3(0, 6, -24));
  const transitioning = useRef(false);

  useEffect(() => {
    if (!active) return;
    const [px, py, pz] = cameraTrigger.preset.position;
    const [tx, ty, tz] = cameraTrigger.preset.target ?? [0, 6, -18];
    goalPos.current.set(px, py, pz);
    goalTarget.current.set(tx, ty, tz);
    transitioning.current = true;
  }, [active, cameraTrigger]);

  useFrame((_, delta) => {
    if (!active || !controlsRef.current) return;
    if (transitioning.current) {
      const alpha = 1 - Math.exp(-5.0 * Math.min(delta, 0.05));
      camera.position.lerp(goalPos.current, alpha);
      controlsRef.current.target.lerp(goalTarget.current, alpha);
      if (
        camera.position.distanceTo(goalPos.current) < 0.25 &&
        controlsRef.current.target.distanceTo(goalTarget.current) < 0.25
      ) {
        camera.position.copy(goalPos.current);
        controlsRef.current.target.copy(goalTarget.current);
        transitioning.current = false;
      }
      controlsRef.current.update();
    }
  });

  if (!active) return null;

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      enablePan
      enableZoom
      screenSpacePanning={false}
      minDistance={8}
      maxDistance={420}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => {
        transitioning.current = false;
      }}
    />
  );
}
