import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { RigidBody, CuboidCollider, RapierRigidBody } from '@react-three/rapier';
import * as THREE from 'three';

const SMALL_CITY_MODEL_URL = '/models/GREEN_VALLEY_RESIDENCES_COMPLETE_SMALL_CITY.glb?v=8';
const OPEN_BOOM_ANGLE = THREE.MathUtils.degToRad(68);

interface InteractiveEntranceProps {
  boomOpen: boolean;
}

/** Main entrance doors removed completely — open archway walkthrough. Keeps entry gate boom barrier only. */
export function InteractiveEntrance({ boomOpen }: InteractiveEntranceProps) {
  const { scene } = useGLTF(SMALL_CITY_MODEL_URL);

  const boomArm = useMemo(() => {
    const srcBoom = scene.getObjectByName('BOOM_Entry_Arm');
    if (!srcBoom) return null;
    const boomGroup = new THREE.Group();
    boomGroup.position.set(-1.72, 0.96, 20.8);
    const bClone = srcBoom.clone(true);
    bClone.position.set(0, 0, 0);
    boomGroup.add(bClone);
    return boomGroup;
  }, [scene]);

  const boomRef = useRef<THREE.Group | null>(null);
  const boomBarrierBody = useRef<RapierRigidBody | null>(null);
  const boomAnim = useRef(0);

  useEffect(() => {
    boomRef.current = boomArm;
  }, [boomArm]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetBoom = boomOpen ? 1 : 0;
    boomAnim.current = THREE.MathUtils.lerp(boomAnim.current, targetBoom, 1 - Math.exp(-5.0 * dt));

    if (boomRef.current) {
      boomRef.current.rotation.z = OPEN_BOOM_ANGLE * boomAnim.current;
    }
    if (boomBarrierBody.current) {
      const clearBoom = boomAnim.current > 0.55;
      boomBarrierBody.current.setNextKinematicTranslation({
        x: -0.5,
        y: clearBoom ? -12 : 1.0,
        z: 20.8,
      });
    }
  });

  return (
    <group name="EntryGateBoomOnly">
      {boomArm && <primitive object={boomArm} />}
      <RigidBody ref={boomBarrierBody} type="kinematicPosition" colliders={false} position={[-0.5, 1.0, 20.8]}>
        <CuboidCollider args={[1.25, 0.5, 0.1]} />
      </RigidBody>
    </group>
  );
}

useGLTF.preload(SMALL_CITY_MODEL_URL);
