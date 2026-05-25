'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { SystemNode } from '@/store/store';

interface NodeMeshProps {
  node: SystemNode;
  onClick?: (node: SystemNode) => void;
  selected?: boolean;
}

const NODE_COLORS: Record<string, string> = {
  client: '#8B5CF6',
  loadbalancer: '#00D4FF',
  apiserver: '#00FF88',
  cache: '#FF6B35',
  database: '#FFD700',
  queue: '#FF3366',
  worker: '#7AD4FF',
};

const STATUS_COLORS: Record<string, string> = {
  idle: '#1A2E4A',
  active: '#00D4FF',
  overloaded: '#FF6B35',
  failed: '#FF3366',
  recovering: '#FFD700',
};

const NODE_ICONS: Record<string, string> = {
  client: '💻',
  loadbalancer: '⚖️',
  apiserver: '⚙️',
  cache: '⚡',
  database: '🗄️',
  queue: '📨',
  worker: '👷',
};

export function NodeMesh({ node, onClick, selected }: NodeMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  const baseColor = NODE_COLORS[node.type] || '#ffffff';
  const statusColor = STATUS_COLORS[node.status] || '#1A2E4A';

  const isActive = node.status === 'active';
  const isFailed = node.status === 'failed';
  const isRecovering = node.status === 'recovering';

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();

    if (isActive) {
      meshRef.current.scale.setScalar(1 + Math.sin(t * 8) * 0.05);
      meshRef.current.rotation.y += 0.02;
    } else if (isFailed) {
      meshRef.current.rotation.z = Math.sin(t * 2) * 0.1;
      meshRef.current.scale.setScalar(0.85 + Math.sin(t * 4) * 0.05);
    } else if (isRecovering) {
      meshRef.current.scale.setScalar(0.9 + Math.sin(t * 3) * 0.1);
    } else {
      meshRef.current.rotation.y += 0.004;
      meshRef.current.scale.setScalar(1);
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = t * (isActive ? 2 : 0.5);
      ringRef.current.scale.setScalar(isActive ? 1.2 + Math.sin(t * 4) * 0.1 : 1.1);
    }

    if (glowRef.current) {
      (glowRef.current.material as THREE.MeshBasicMaterial).opacity =
        isActive ? 0.15 + Math.sin(t * 6) * 0.08 : isFailed ? 0.2 : 0.05;
    }
  });

  const geometry = useMemo(() => {
    switch (node.type) {
      case 'database': return <cylinderGeometry args={[0.5, 0.5, 0.8, 16]} />;
      case 'loadbalancer': return <octahedronGeometry args={[0.55, 0]} />;
      case 'cache': return <dodecahedronGeometry args={[0.48, 0]} />;
      case 'queue': return <torusGeometry args={[0.35, 0.18, 8, 16]} />;
      case 'client': return <icosahedronGeometry args={[0.5, 0]} />;
      default: return <boxGeometry args={[0.85, 0.85, 0.85]} />;
    }
  }, [node.type]);

  const emissiveColor = isFailed ? '#FF3366' : isRecovering ? '#FFD700' : isActive ? baseColor : '#000000';
  const emissiveIntensity = isFailed ? 0.8 : isActive ? 0.6 : 0.1;

  return (
    <group
      position={node.position}
      onClick={(e) => { e.stopPropagation(); onClick?.(node); }}
    >
      {/* Glow sphere */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[1.1, 16, 16]} />
        <meshBasicMaterial color={isFailed ? '#FF3366' : baseColor} transparent opacity={0.05} side={THREE.BackSide} />
      </mesh>

      {/* Orbit ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 0.95, 32]} />
        <meshBasicMaterial
          color={isActive ? baseColor : selected ? '#ffffff' : '#1A2E4A'}
          transparent
          opacity={isActive ? 0.7 : selected ? 0.5 : 0.2}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Main mesh */}
      <mesh ref={meshRef} castShadow>
        {geometry}
        <meshStandardMaterial
          color={isFailed ? '#220008' : baseColor}
          emissive={emissiveColor}
          emissiveIntensity={emissiveIntensity}
          roughness={0.2}
          metalness={0.8}
          wireframe={isRecovering}
        />
      </mesh>

      {/* Replica indicators */}
      {node.replicas > 1 && Array.from({ length: node.replicas - 1 }).map((_, i) => (
        <mesh key={i} position={[0, -1.2 - i * 0.4, 0]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshStandardMaterial color={baseColor} emissive={baseColor} emissiveIntensity={0.5} />
        </mesh>
      ))}

      {/* Status light */}
      <pointLight
        color={isFailed ? '#FF3366' : isActive ? baseColor : '#1A2E4A'}
        intensity={isActive ? 1.5 : isFailed ? 1.0 : 0.3}
        distance={4}
      />

      {/* HTML label */}
      <Html
        position={[0, 1.4, 0]}
        center
        style={{ pointerEvents: 'none' }}
      >
        <div style={{
          background: 'rgba(5, 10, 14, 0.85)',
          border: `1px solid ${isActive ? baseColor : isFailed ? '#FF3366' : '#1A2E4A'}`,
          borderRadius: '6px',
          padding: '4px 8px',
          fontSize: '10px',
          fontFamily: 'JetBrains Mono, monospace',
          color: isActive ? baseColor : isFailed ? '#FF3366' : '#7A9EBF',
          whiteSpace: 'nowrap',
          backdropFilter: 'blur(8px)',
          textShadow: isActive ? `0 0 8px ${baseColor}` : 'none',
          boxShadow: isActive ? `0 0 12px ${baseColor}40` : 'none',
          transition: 'all 0.3s ease',
        }}>
          {NODE_ICONS[node.type]} {node.label}
          {node.replicas > 1 && <span style={{ color: '#00FF88', marginLeft: 4 }}>×{node.replicas}</span>}
        </div>
      </Html>

      {/* CPU bar */}
      {node.cpuUsage > 0 && (
        <Html position={[0, -1.0, 0]} center style={{ pointerEvents: 'none' }}>
          <div style={{
            width: '60px',
            height: '4px',
            background: '#1A2E4A',
            borderRadius: '2px',
            overflow: 'hidden',
          }}>
            <div style={{
              width: `${node.cpuUsage}%`,
              height: '100%',
              background: node.cpuUsage > 80 ? '#FF3366' : node.cpuUsage > 60 ? '#FF6B35' : '#00FF88',
              borderRadius: '2px',
              transition: 'width 0.3s ease',
            }} />
          </div>
        </Html>
      )}
    </group>
  );
}