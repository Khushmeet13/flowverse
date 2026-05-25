'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function GridFloor() {
  const gridRef = useRef<THREE.GridHelper>(null);
  useFrame((state) => {
    if (gridRef.current) gridRef.current.position.z = (state.clock.getElapsedTime() * 0.3) % 2;
  });
  return (
    <group>
      <gridHelper ref={gridRef} args={[40, 40, '#0A1E38', '#0A1E38']} position={[0, -2.5, 0]} />
      <mesh position={[0, -2.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#030810" transparent opacity={0.6} roughness={1} />
      </mesh>
    </group>
  );
}

export function Particles({ count = 80 }: { count?: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const positions = useRef(
    Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 24,
      y: (Math.random() - 0.5) * 8,
      z: (Math.random() - 0.5) * 6,
      speed: Math.random() * 0.3 + 0.05,
      offset: Math.random() * Math.PI * 2,
    }))
  );

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    const dummy = new THREE.Object3D();
    positions.current.forEach((p, i) => {
      dummy.position.set(p.x, p.y + Math.sin(t * p.speed + p.offset) * 0.5, p.z);
      dummy.scale.setScalar(0.03 + Math.sin(t * 2 + p.offset) * 0.01);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <sphereGeometry args={[1, 4, 4]} />
      <meshBasicMaterial color="#00D4FF" transparent opacity={0.4} />
    </instancedMesh>
  );
}

export function AtmosphericLights() {
  const light1Ref = useRef<THREE.PointLight>(null);
  const light2Ref = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (light1Ref.current) light1Ref.current.intensity = 0.5 + Math.sin(t * 0.7) * 0.2;
    if (light2Ref.current) light2Ref.current.intensity = 0.3 + Math.sin(t * 1.1 + 1) * 0.15;
  });

  return (
    <>
      <ambientLight intensity={0.2} color="#0A2040" />
      <directionalLight position={[10, 10, 5]} intensity={0.4} color="#7AD4FF" castShadow />
      <pointLight ref={light1Ref} position={[-5, 3, 2]} color="#00D4FF" intensity={0.5} distance={15} />
      <pointLight ref={light2Ref} position={[7, 2, -2]} color="#8B5CF6" intensity={0.3} distance={12} />
      <pointLight position={[0, -1, 0]} color="#001830" intensity={0.8} distance={20} />
    </>
  );
}