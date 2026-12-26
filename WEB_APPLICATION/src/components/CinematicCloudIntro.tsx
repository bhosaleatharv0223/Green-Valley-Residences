import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface CinematicCloudIntroProps {
  active: boolean;
  onComplete: () => void;
}

const INTRO_DURATION_SEC = 6.5;

// Front-facing, slightly elevated three-quarter architectural hero reveal
export const HERO_REVEAL_POS: [number, number, number] = [-38, 34, 86];
export const HERO_REVEAL_TARGET: [number, number, number] = [0, 13, -4];

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Generate a soft volumetric radial cloud puff texture procedurally (zero external assets). */
function createCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Layer multiple soft off-center gradients for organic billowing silhouette
  const blobs = [
    { x: 128, y: 132, r: 96, a: 0.62 },
    { x: 88, y: 140, r: 74, a: 0.45 },
    { x: 168, y: 142, r: 72, a: 0.42 },
    { x: 112, y: 98, r: 68, a: 0.40 },
    { x: 152, y: 106, r: 64, a: 0.36 },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, b.r * 0.08, b.x, b.y, b.r);
    g.addColorStop(0, `rgba(255, 250, 242, ${b.a})`);
    g.addColorStop(0.45, `rgba(232, 238, 248, ${b.a * 0.55})`);
    g.addColorStop(1, 'rgba(210, 222, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface CloudPuff {
  basePos: THREE.Vector3;
  scale: [number, number];
  driftX: number;
  baseOpacity: number;
  color: string;
}

/**
 * Lightweight volumetric cloud opening sequence optimized for RTX 2050 4GB (60 FPS).
 * Camera starts inside billowing clouds, moves smoothly forward as clouds part laterally,
 * and reveals Green Valley Residences in a crisp 3/4 architectural hero angle.
 */
export function CinematicCloudIntro({ active, onComplete }: CinematicCloudIntroProps) {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);
  const elapsedRef = useRef(0);
  const spriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const doneRef = useRef(false);

  const cloudTex = useMemo(() => createCloudTexture(), []);

  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-28, 92, 185), // Inside high cloud deck
        new THREE.Vector3(-34, 72, 152), // Emerging through parting clouds
        new THREE.Vector3(-38, 52, 120), // Gradually revealing full township
        new THREE.Vector3(...HERO_REVEAL_POS), // Crisp 3/4 architectural reveal
      ]),
    []
  );

  const lookCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4, 46, 30),
        new THREE.Vector3(-2, 26, 12),
        new THREE.Vector3(0, 18, 2),
        new THREE.Vector3(...HERO_REVEAL_TARGET),
      ]),
    []
  );

  const puffs = useMemo<CloudPuff[]>(() => {
    const out: CloudPuff[] = [];
    // Deterministic seeded layout so clouds frame the reveal artistically every time
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Near cloud bank (camera flies right through these)
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spreadX = side * (6 + rand() * 34);
      const y = 62 + rand() * 44;
      const z = 128 + rand() * 68;
      const s = 44 + rand() * 46;
      out.push({
        basePos: new THREE.Vector3(-24 + spreadX, y, z),
        scale: [s * 1.45, s * 0.85],
        driftX: side * (22 + rand() * 36),
        baseOpacity: 0.72 + rand() * 0.22,
        color: i % 3 === 0 ? '#f4ede2' : '#e4ebf5',
      });
    }

    // Center-screen veil clouds that gracefully part open to reveal the building
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      out.push({
        basePos: new THREE.Vector3(-28 + side * (2 + rand() * 8), 78 + rand() * 20, 152 + rand() * 26),
        scale: [68 + rand() * 28, 42 + rand() * 18],
        driftX: side * (48 + rand() * 24),
        baseOpacity: 0.86,
        color: '#f8f3eb',
      });
    }

    // Distant atmospheric horizon cloud wisps
    for (let i = 0; i < 12; i++) {
      const x = -140 + rand() * 280;
      const y = 60 + rand() * 45;
      const z = -90 - rand() * 110;
      const s = 68 + rand() * 60;
      out.push({
        basePos: new THREE.Vector3(x, y, z),
        scale: [s * 2.1, s * 0.72],
        driftX: (rand() - 0.5) * 14,
        baseOpacity: 0.28 + rand() * 0.16,
        color: '#d8e1f0',
      });
    }
    return out;
  }, []);

  const materials = useMemo(
    () =>
      puffs.map(
        (p) =>
          new THREE.SpriteMaterial({
            map: cloudTex,
            color: p.color,
            transparent: true,
            opacity: p.baseOpacity,
            depthWrite: false,
            fog: false,
          })
      ),
    [puffs, cloudTex]
  );

  useEffect(() => {
    return () => {
      cloudTex.dispose();
      materials.forEach((m) => m.dispose());
    };
  }, [cloudTex, materials]);

  useEffect(() => {
    if (active) {
      elapsedRef.current = 0;
      doneRef.current = false;
      camera.position.copy(curve.getPoint(0));
      camera.lookAt(lookCurve.getPoint(0));
    }
  }, [active, camera, curve, lookCurve]);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpLook = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    if (!active || doneRef.current) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const rawT = Math.min(1, elapsedRef.current / INTRO_DURATION_SEC);
    const t = easeInOutCubic(rawT);

    // Move camera along smooth cinematic reveal curve
    curve.getPoint(t, tmpPos);
    lookCurve.getPoint(t, tmpLook);
    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);

    // Part foreground clouds gracefully sideways and fade them out as building appears
    const partT = easeInOutCubic(Math.min(1, rawT / 0.72));
    const fadeOut = rawT < 0.35 ? 1 : Math.max(0, 1 - (rawT - 0.35) / 0.55);

    for (let i = 0; i < puffs.length; i++) {
      const sp = spriteRefs.current[i];
      if (!sp) continue;
      const p = puffs[i];
      const isHorizon = i >= 34;
      sp.position.set(p.basePos.x + p.driftX * (isHorizon ? rawT : partT), p.basePos.y, p.basePos.z);
      materials[i].opacity = p.baseOpacity * (isHorizon ? 0.55 + 0.45 * fadeOut : fadeOut);
    }

    if (rawT >= 1 && !doneRef.current) {
      doneRef.current = true;
      onComplete();
    }
  });

  if (!active) return null;

  return (
    <group ref={groupRef} name="CINEMATIC_CLOUD_INTRO">
      {puffs.map((p, i) => (
        <sprite
          key={i}
          ref={(el) => {
            spriteRefs.current[i] = el;
          }}
          position={p.basePos}
          scale={[p.scale[0], p.scale[1], 1]}
          material={materials[i]}
          renderOrder={10}
        />
      ))}
    </group>
  );
}
