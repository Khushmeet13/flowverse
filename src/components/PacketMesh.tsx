'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Packet, SystemNode } from '@/store/store';
import { useSystemStore } from '@/store/store';

interface PacketMeshProps {
  packet: Packet;
  nodes: SystemNode[];
}

const PACKET_COLORS = {
  request: '#00D4FF',
  response: '#00FF88',
  cached: '#FF6B35',
  error: '#FF3366',
};

export function PacketMesh({ packet, nodes }: PacketMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.Mesh>(null);
  const removePacket = useSystemStore((s) => s.removePacket);
  const updatePacket = useSystemStore((s) => s.updatePacket);

  const fromNode = nodes.find((n) => n.id === packet.fromNode);
  const toNode = nodes.find((n) => n.id === packet.toNode);

  const color = PACKET_COLORS[packet.type] || '#ffffff';

  const curve = useMemo(() => {
    if (!fromNode || !toNode) return null;
    const from = new THREE.Vector3(...fromNode.position);
    const to = new THREE.Vector3(...toNode.position);
    const mid = from.clone().lerp(to, 0.5);
    mid.y += 0.8; // arc height
    return new THREE.QuadraticBezierCurve3(from, mid, to);
  }, [fromNode, toNode]);

  useFrame((_, delta) => {
    if (!meshRef.current || !curve) return;

    const elapsed = Date.now() - packet.startTime;
    const progress = Math.min(elapsed / packet.duration, 1);

    if (progress >= 1) {
      removePacket(packet.id);
      return;
    }

    const pos = curve.getPoint(progress);
    meshRef.current.position.copy(pos);

    // Trail
    if (trailRef.current) {
      const trailPos = curve.getPoint(Math.max(0, progress - 0.05));
      trailRef.current.position.copy(trailPos);
    }

    // Rotate packet
    meshRef.current.rotation.y += delta * 5;
    meshRef.current.rotation.z += delta * 3;
  });

  if (!fromNode || !toNode || !curve) return null;

  return (
    <group>
      {/* Trail */}
      <mesh ref={trailRef}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.3} />
      </mesh>

      {/* Main packet */}
      <mesh ref={meshRef}>
        {packet.type === 'cached' ? (
          <octahedronGeometry args={[0.12, 0]} />
        ) : packet.type === 'error' ? (
          <tetrahedronGeometry args={[0.14, 0]} />
        ) : (
          <boxGeometry args={[0.15, 0.15, 0.15]} />
        )}
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
          roughness={0.1}
          metalness={0.9}
        />
      </mesh>

      {/* Point light on packet */}
      <pointLight
        color={color}
        intensity={0.8}
        distance={2}
        position={curve.getPoint(0).toArray()}
      />
    </group>
  );
}

// Renders the static connection lines between nodes
interface ConnectionLineProps {
  from: SystemNode;
  to: SystemNode;
  active?: boolean;
}

export function ConnectionLine({ from, to, active }: ConnectionLineProps) {
  const lineRef = useRef<THREE.Line>(null);

  const points = useMemo(() => {
    const a = new THREE.Vector3(...from.position);
    const b = new THREE.Vector3(...to.position);
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 0.3;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    return curve.getPoints(32);
  }, [from.position, to.position]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    return geo;
  }, [points]);

  return (
    <line ref={lineRef as any} geometry={geometry}>
      <lineBasicMaterial
        color={active ? '#00D4FF' : '#1A2E4A'}
        transparent
        opacity={active ? 0.6 : 0.25}
        linewidth={1}
      />
    </line>
  );
}