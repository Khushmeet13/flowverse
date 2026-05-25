'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Billboard } from '@react-three/drei';
import * as THREE from 'three';
import { useSystemStore, SystemNode, Packet } from '@/store/store';
import { PacketMesh, ConnectionLine } from '@/components/PacketMesh';
import { GridFloor, Particles, AtmosphericLights } from '@/components/Environment';

// ─── Node type config ────────────────────────────────────────────────────────

const NODE_CONFIG: Record<string, { color: string; emissive: string; shape: 'box' | 'cylinder' | 'sphere' | 'octahedron'; icon: string; accent: string }> = {
  client: { color: '#1A3A5C', emissive: '#00D4FF', shape: 'sphere', icon: '◉', accent: '#00D4FF' },
  loadbalancer: { color: '#1A2A4A', emissive: '#8B5CF6', shape: 'octahedron', icon: '⚖', accent: '#8B5CF6' },
  apiserver: { color: '#0F2A1A', emissive: '#00FF88', shape: 'box', icon: '⬡', accent: '#00FF88' },
  cache: { color: '#2A1A0A', emissive: '#FF6B35', shape: 'octahedron', icon: '⚡', accent: '#FF6B35' },
  database: { color: '#1A0A2A', emissive: '#8B5CF6', shape: 'cylinder', icon: '🗄', accent: '#8B5CF6' },
  queue: { color: '#2A1A0A', emissive: '#FFD700', shape: 'box', icon: '≡', accent: '#FFD700' },
  worker: { color: '#0A1A2A', emissive: '#00D4FF', shape: 'sphere', icon: '⚙', accent: '#00D4FF' },
};

const STATUS_COLORS: Record<string, string> = {
  idle: '#1A2E4A',
  active: '#00FF88',
  overloaded: '#FF6B35',
  failed: '#FF3366',
  recovering: '#FFD700',
};

// ─── 3D Node Mesh ─────────────────────────────────────────────────────────────

function NodeMesh({ node, isSelected, onClick }: { node: SystemNode; isSelected: boolean; onClick: () => void }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const config = NODE_CONFIG[node.type] || NODE_CONFIG.apiserver;
  const statusColor = STATUS_COLORS[node.status] || '#1A2E4A';
  const isActive = node.status === 'active';
  const isFailed = node.status === 'failed';
  const isRecovering = node.status === 'recovering';

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();

    // Idle float
    if (node.status === 'idle') {
      meshRef.current.position.y = node.position[1] + Math.sin(t * 0.8 + node.position[0]) * 0.08;
    }

    // Active pulse scale
    if (isActive) {
      const pulse = 1 + Math.sin(t * 6) * 0.04;
      meshRef.current.scale.setScalar(pulse);
    } else {
      meshRef.current.scale.setScalar(isSelected ? 1.12 : 1);
    }

    // Failed shake
    if (isFailed) {
      meshRef.current.position.x = node.position[0] + Math.sin(t * 18) * 0.04;
    }

    // Recovering bounce
    if (isRecovering) {
      meshRef.current.position.y = node.position[1] + Math.abs(Math.sin(t * 4)) * 0.12;
    }

    // Ring rotation
    if (ringRef.current) {
      ringRef.current.rotation.z = t * (isActive ? 2.5 : 0.4);
      ringRef.current.rotation.x = t * (isActive ? 1.2 : 0.2);
    }

    // Glow pulse
    if (glowRef.current) {
      const glowScale = 1 + Math.sin(t * (isActive ? 8 : 2)) * (isActive ? 0.15 : 0.05);
      glowRef.current.scale.setScalar(glowScale);
      (glowRef.current.material as THREE.MeshBasicMaterial).opacity =
        isActive ? 0.25 + Math.sin(t * 6) * 0.1 : isSelected ? 0.12 : 0.05;
    }
  });

  const basePos: [number, number, number] = [...node.position] as [number, number, number];

  return (
    <group position={basePos}>
      {/* Outer glow sphere */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[0.75, 16, 16]} />
        <meshBasicMaterial color={config.accent} transparent opacity={0.06} side={THREE.BackSide} />
      </mesh>

      {/* Orbiting ring */}
      <mesh ref={ringRef}>
        <torusGeometry args={[0.6, 0.015, 8, 48]} />
        <meshBasicMaterial color={config.accent} transparent opacity={isActive ? 0.7 : 0.2} />
      </mesh>

      {/* Main body */}
      <mesh
        ref={meshRef}
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        castShadow
      >
        {config.shape === 'sphere' && <sphereGeometry args={[0.38, 24, 24]} />}
        {config.shape === 'box' && <boxGeometry args={[0.62, 0.62, 0.62]} />}
        {config.shape === 'cylinder' && <cylinderGeometry args={[0.35, 0.42, 0.7, 16]} />}
        {config.shape === 'octahedron' && <octahedronGeometry args={[0.45, 0]} />}
        <meshStandardMaterial
          color={isFailed ? '#1A0010' : config.color}
          emissive={isFailed ? '#FF3366' : config.emissive}
          emissiveIntensity={isActive ? 1.8 : isFailed ? 1.5 : isRecovering ? 1.2 : isSelected ? 0.8 : 0.35}
          roughness={0.2}
          metalness={0.85}
        />
      </mesh>

      {/* Status light */}
      <pointLight
        color={isFailed ? '#FF3366' : isActive ? config.accent : statusColor}
        intensity={isActive ? 1.2 : isFailed ? 0.8 : 0.3}
        distance={2.5}
      />

      {/* Label billboard */}
      <Billboard position={[0, 0.9, 0]}>
        <Text
          fontSize={0.16}
          color={isSelected ? '#FFFFFF' : '#A0C4E8'}
          anchorX="center"
          anchorY="middle"
          font="/fonts/JetBrainsMono-Regular.ttf"
          outlineWidth={0.01}
          outlineColor="#000000"
        >
          {node.label}
        </Text>
      </Billboard>

      {/* CPU bar if loaded */}
      {node.cpuUsage > 0 && (
        <Billboard position={[0, 1.15, 0]}>
          <Text
            fontSize={0.1}
            color={node.cpuUsage > 75 ? '#FF6B35' : '#00FF88'}
            anchorX="center"
            anchorY="middle"
          >
            {`CPU ${node.cpuUsage.toFixed(0)}%`}
          </Text>
        </Billboard>
      )}

      {/* Replica badges */}
      {node.replicas > 1 &&
        Array.from({ length: node.replicas - 1 }).map((_, i) => (
          <mesh key={i} position={[(i + 1) * 0.28, -0.22, (i + 1) * 0.14]}>
            {config.shape === 'box' && <boxGeometry args={[0.28, 0.28, 0.28]} />}
            {config.shape === 'sphere' && <sphereGeometry args={[0.16, 12, 12]} />}
            {config.shape === 'octahedron' && <octahedronGeometry args={[0.2, 0]} />}
            {config.shape === 'cylinder' && <cylinderGeometry args={[0.16, 0.19, 0.32, 10]} />}
            <meshStandardMaterial
              color={config.color}
              emissive={config.emissive}
              emissiveIntensity={0.3}
              roughness={0.3}
              metalness={0.8}
              transparent
              opacity={0.7}
            />
          </mesh>
        ))}
    </group>
  );
}

// ─── Connection graph ─────────────────────────────────────────────────────────

const CONNECTIONS: [string, string][] = [
  ['client', 'loadbalancer'],
  ['loadbalancer', 'apiserver-1'],
  ['loadbalancer', 'apiserver-2'],
  ['apiserver-1', 'cache'],
  ['apiserver-1', 'database'],
  ['apiserver-2', 'cache'],
  ['apiserver-2', 'database'],
  ['apiserver-1', 'queue'],
  ['apiserver-2', 'queue'],
  ['cache', 'database'],
];

function Scene({ selectedNodeId, onSelectNode }: { selectedNodeId: string | null; onSelectNode: (id: string) => void }) {
  const { nodes, packets, isRunning } = useSystemStore();

  return (
    <>
      <AtmosphericLights />
      <GridFloor />
      <Particles count={60} />

      {/* Connection lines */}
      {CONNECTIONS.map(([a, b]) => {
        const fromNode = nodes.find((n) => n.id === a);
        const toNode = nodes.find((n) => n.id === b);
        if (!fromNode || !toNode) return null;
        const active =
          fromNode.status === 'active' || toNode.status === 'active';
        return <ConnectionLine key={`${a}-${b}`} from={fromNode} to={toNode} active={active} />;
      })}

      {/* Nodes */}
      {nodes.map((node) => (
        <NodeMesh
          key={node.id}
          node={node}
          isSelected={selectedNodeId === node.id}
          onClick={() => onSelectNode(node.id)}
        />
      ))}

      {/* Packets */}
      {packets.map((packet) => (
        <PacketMesh key={packet.id} packet={packet} nodes={nodes} />
      ))}

      <OrbitControls
        enablePan={true}
        enableZoom={true}
        minDistance={4}
        maxDistance={22}
        target={[0, 0, 0]}
        makeDefault
      />
    </>
  );
}

// ─── Scenario presets ─────────────────────────────────────────────────────────

const SCENARIOS = [
  { id: 'normal', label: 'Normal Load', desc: 'Balanced traffic through system', interval: 2000 },
  { id: 'high', label: 'High Traffic', desc: 'Stress test — fast requests', interval: 400 },
  { id: 'spike', label: 'Traffic Spike', desc: 'Sudden burst of requests', interval: 150 },
  { id: 'cascade', label: 'Cascade Failure', desc: 'Trigger node failures', interval: 800 },
];

const ENDPOINTS = ['/api/users', '/api/products', '/api/orders', '/api/search', '/api/auth'];

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Page() {
  const {
    nodes, logs, metrics, isRunning, simulationSpeed,
    setRunning, setSimulationSpeed, resetSystem,
    sendRequest, failNode, recoverNode, addReplica, removeReplica,
    setActiveScenario, activeScenario, updateMetrics,
  } = useSystemStore();

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'logs' | 'metrics' | 'node'>('metrics');
  const [showHelp, setShowHelp] = useState(false);
  const simulationRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const uptimeRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;

  // Uptime ticker
  useEffect(() => {
    if (isRunning) {
      uptimeRef.current = setInterval(() => {
        updateMetrics({ uptime: metrics.uptime + 1 });
      }, 1000);
    } else {
      if (uptimeRef.current) clearInterval(uptimeRef.current);
    }
    return () => { if (uptimeRef.current) clearInterval(uptimeRef.current); };
  }, [isRunning]);

  // Simulation loop
  const startScenario = useCallback((scenarioId: string) => {
    if (simulationRef.current) clearInterval(simulationRef.current);
    setActiveScenario(scenarioId);
    setRunning(true);

    const scenario = SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;

    let tick = 0;
    simulationRef.current = setInterval(() => {
      const endpoint = ENDPOINTS[tick % ENDPOINTS.length];
      sendRequest(endpoint);
      tick++;

      // Cascade scenario: auto-fail nodes
      if (scenarioId === 'cascade' && tick === 5) {
        failNode('apiserver-1');
      }
      if (scenarioId === 'cascade' && tick === 10) {
        failNode('cache');
      }
    }, Math.round(scenario.interval / simulationSpeed));
  }, [simulationSpeed, sendRequest, failNode, setActiveScenario, setRunning]);

  const stopSimulation = useCallback(() => {
    if (simulationRef.current) clearInterval(simulationRef.current);
    simulationRef.current = null;
    setRunning(false);
    setActiveScenario(null);
  }, [setRunning, setActiveScenario]);

  const handleReset = useCallback(() => {
    stopSimulation();
    resetSystem();
    setSelectedNodeId(null);
  }, [stopSimulation, resetSystem]);

  // Format uptime
  const formatUptime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}m ${sec}s`;
  };

  // Cache hit rate
  const cacheHitRate = metrics.totalRequests > 0
    ? ((metrics.cacheHits / metrics.totalRequests) * 100).toFixed(1)
    : '0.0';

  const successRate = metrics.totalRequests > 0
    ? ((metrics.successfulRequests / metrics.totalRequests) * 100).toFixed(1)
    : '100.0';

  const config = selectedNode ? NODE_CONFIG[selectedNode.type] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#050A0E', color: '#E8F4FD', fontFamily: "'JetBrains Mono', monospace", overflow: 'hidden' }}>

      {/* ── Header ── */}
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', height: 52, background: 'rgba(10,22,40,0.95)', borderBottom: '1px solid #1A2E4A', flexShrink: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: isRunning ? '#00FF88' : '#FF3366', boxShadow: `0 0 8px ${isRunning ? '#00FF88' : '#FF3366'}` }} />
          <span style={{ fontSize: 13, fontWeight: 600, letterSpacing: '0.08em', color: '#00D4FF' }}>SYS.DESIGN.VIZ</span>
          <span style={{ fontSize: 11, color: '#4A7A9B', letterSpacing: '0.05em' }}>v2.4.1</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '4px 16px', background: 'rgba(0,0,0,0.3)', borderRadius: 6, border: '1px solid #1A2E4A', fontSize: 11, color: '#7A9EBF' }}>
            <span>REQ <span style={{ color: '#00D4FF' }}>{metrics.totalRequests}</span></span>
            <span>HIT <span style={{ color: '#FF6B35' }}>{cacheHitRate}%</span></span>
            <span>SLA <span style={{ color: Number(successRate) >= 99 ? '#00FF88' : '#FF3366' }}>{successRate}%</span></span>
            <span>P50 <span style={{ color: '#8B5CF6' }}>{metrics.avgLatency}ms</span></span>
            {isRunning && <span>UP <span style={{ color: '#FFD700' }}>{formatUptime(metrics.uptime)}</span></span>}
          </div>
          <button
            onClick={() => setShowHelp(!showHelp)}
            style={{ padding: '4px 10px', background: 'transparent', border: '1px solid #1A2E4A', borderRadius: 5, color: '#7A9EBF', fontSize: 11, cursor: 'pointer', letterSpacing: '0.05em' }}
          >?</button>
        </div>
      </header>

      {/* ── Help overlay ── */}
      {showHelp && (
        <div style={{ position: 'absolute', top: 60, right: 20, zIndex: 100, background: 'rgba(10,22,40,0.97)', border: '1px solid #1A2E4A', borderRadius: 10, padding: '16px 20px', width: 280, backdropFilter: 'blur(12px)' }}>
          <div style={{ fontSize: 12, color: '#00D4FF', fontWeight: 600, marginBottom: 10, letterSpacing: '0.08em' }}>HOW TO USE</div>
          {[
            ['Click a node', 'Select and inspect it'],
            ['Scenario buttons', 'Start traffic simulation'],
            ['Send Request', 'Fire a single request'],
            ['Fail Node', 'Simulate crash (on selected)'],
            ['Scale ±', 'Add/remove replicas'],
            ['Orbit drag', 'Rotate the 3D scene'],
            ['Scroll', 'Zoom in/out'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 11 }}>
              <span style={{ color: '#FFD700' }}>{k}</span>
              <span style={{ color: '#7A9EBF' }}>{v}</span>
            </div>
          ))}
          <button onClick={() => setShowHelp(false)} style={{ marginTop: 8, width: '100%', padding: '5px 0', background: '#0A1628', border: '1px solid #1A2E4A', borderRadius: 5, color: '#7A9EBF', fontSize: 11, cursor: 'pointer' }}>Close</button>
        </div>
      )}

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── Left panel: Controls ── */}
        <aside style={{ width: 220, background: 'rgba(10,22,40,0.8)', borderRight: '1px solid #1A2E4A', display: 'flex', flexDirection: 'column', flexShrink: 0, overflowY: 'auto' }}>

          {/* Scenarios */}
          <div style={{ padding: '14px 14px 10px', borderBottom: '1px solid #0F1E34' }}>
            <div style={{ fontSize: 10, color: '#4A7A9B', letterSpacing: '0.12em', marginBottom: 8 }}>SCENARIOS</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => activeScenario === s.id ? stopSimulation() : startScenario(s.id)}
                  style={{
                    padding: '7px 10px',
                    background: activeScenario === s.id ? 'rgba(0,212,255,0.12)' : 'rgba(0,0,0,0.3)',
                    border: `1px solid ${activeScenario === s.id ? '#00D4FF' : '#1A2E4A'}`,
                    borderRadius: 6,
                    color: activeScenario === s.id ? '#00D4FF' : '#7A9EBF',
                    fontSize: 11,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{s.label}</div>
                  <div style={{ fontSize: 9, opacity: 0.7, marginTop: 2 }}>{s.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Single request */}
          <div style={{ padding: '10px 14px', borderBottom: '1px solid #0F1E34' }}>
            <button
              onClick={() => sendRequest(ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)])}
              style={{ width: '100%', padding: '8px 0', background: 'rgba(0,255,136,0.08)', border: '1px solid rgba(0,255,136,0.3)', borderRadius: 6, color: '#00FF88', fontSize: 11, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 600, letterSpacing: '0.06em' }}
            >
              ▶ SEND REQUEST
            </button>
          </div>

          {/* Speed */}
          <div style={{ padding: '10px 14px', borderBottom: '1px solid #0F1E34' }}>
            <div style={{ fontSize: 10, color: '#4A7A9B', letterSpacing: '0.12em', marginBottom: 8 }}>SIM SPEED</div>
            <div style={{ display: 'flex', gap: 5 }}>
              {[0.5, 1, 2, 3].map((s) => (
                <button
                  key={s}
                  onClick={() => setSimulationSpeed(s)}
                  style={{ flex: 1, padding: '5px 0', background: simulationSpeed === s ? 'rgba(139,92,246,0.2)' : 'rgba(0,0,0,0.3)', border: `1px solid ${simulationSpeed === s ? '#8B5CF6' : '#1A2E4A'}`, borderRadius: 5, color: simulationSpeed === s ? '#8B5CF6' : '#4A7A9B', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>

          {/* Node controls */}
          {selectedNode && (
            <div style={{ padding: '10px 14px', borderBottom: '1px solid #0F1E34' }}>
              <div style={{ fontSize: 10, color: '#4A7A9B', letterSpacing: '0.12em', marginBottom: 8 }}>NODE CONTROLS</div>
              <div style={{ fontSize: 11, color: '#00D4FF', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedNode.label}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button
                    onClick={() => removeReplica(selectedNode.id)}
                    disabled={selectedNode.replicas <= 1}
                    style={{ flex: 1, padding: '6px 0', background: 'rgba(0,0,0,0.3)', border: '1px solid #1A2E4A', borderRadius: 5, color: selectedNode.replicas <= 1 ? '#2A3A4A' : '#7A9EBF', fontSize: 12, cursor: selectedNode.replicas <= 1 ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
                  >−</button>
                  <div style={{ flex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)', border: '1px solid #1A2E4A', borderRadius: 5, fontSize: 11, color: '#E8F4FD' }}>
                    {selectedNode.replicas}/{selectedNode.maxReplicas}
                  </div>
                  <button
                    onClick={() => addReplica(selectedNode.id)}
                    disabled={selectedNode.replicas >= selectedNode.maxReplicas}
                    style={{ flex: 1, padding: '6px 0', background: 'rgba(0,0,0,0.3)', border: '1px solid #1A2E4A', borderRadius: 5, color: selectedNode.replicas >= selectedNode.maxReplicas ? '#2A3A4A' : '#00FF88', fontSize: 12, cursor: selectedNode.replicas >= selectedNode.maxReplicas ? 'not-allowed' : 'pointer', fontFamily: 'inherit' }}
                  >+</button>
                </div>
                {selectedNode.status !== 'failed' ? (
                  <button
                    onClick={() => failNode(selectedNode.id)}
                    style={{ padding: '6px 0', background: 'rgba(255,51,102,0.08)', border: '1px solid rgba(255,51,102,0.3)', borderRadius: 5, color: '#FF3366', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '0.06em' }}
                  >
                    ✕ FAIL NODE
                  </button>
                ) : (
                  <button
                    onClick={() => recoverNode(selectedNode.id)}
                    style={{ padding: '6px 0', background: 'rgba(255,215,0,0.08)', border: '1px solid rgba(255,215,0,0.3)', borderRadius: 5, color: '#FFD700', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '0.06em' }}
                  >
                    ↺ RECOVER
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Reset */}
          <div style={{ padding: '10px 14px', marginTop: 'auto' }}>
            <button
              onClick={handleReset}
              style={{ width: '100%', padding: '7px 0', background: 'rgba(0,0,0,0.3)', border: '1px solid #1A2E4A', borderRadius: 6, color: '#4A7A9B', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '0.08em' }}
            >
              ⊘ RESET SYSTEM
            </button>
          </div>
        </aside>

        {/* ── 3D Canvas ── */}
        <main style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <Canvas
            camera={{ position: [0, 3, 14], fov: 55 }}
            gl={{ antialias: true, alpha: false }}
            style={{ background: '#050A0E' }}
            shadows
          >
            <fog attach="fog" args={['#050A0E', 16, 36]} />
            <Scene selectedNodeId={selectedNodeId} onSelectNode={(id) => {
              setSelectedNodeId((prev) => prev === id ? null : id);
              setActiveTab('node');
            }} />
          </Canvas>

          {/* Node type legend overlay */}
          <div style={{ position: 'absolute', bottom: 16, left: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {Object.entries(NODE_CONFIG).map(([type, cfg]) => (
              <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '3px 8px', background: 'rgba(10,22,40,0.8)', border: `1px solid ${cfg.accent}22`, borderRadius: 4, backdropFilter: 'blur(6px)' }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: cfg.accent, boxShadow: `0 0 4px ${cfg.accent}` }} />
                <span style={{ fontSize: 9, color: '#7A9EBF', letterSpacing: '0.05em', textTransform: 'uppercase' }}>{type}</span>
              </div>
            ))}
          </div>

          {/* Packet legend */}
          <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 12, padding: '5px 14px', background: 'rgba(10,22,40,0.7)', border: '1px solid #1A2E4A', borderRadius: 20, backdropFilter: 'blur(6px)' }}>
            {[['▪ Request', '#00D4FF'], ['◆ Cached', '#FF6B35'], ['▲ Error', '#FF3366']].map(([label, color]) => (
              <span key={label} style={{ fontSize: 10, color: color as string, letterSpacing: '0.05em' }}>{label}</span>
            ))}
          </div>
        </main>

        {/* ── Right panel: Logs / Metrics / Node Info ── */}
        <aside style={{ width: 280, background: 'rgba(10,22,40,0.8)', borderLeft: '1px solid #1A2E4A', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>

          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid #1A2E4A', flexShrink: 0 }}>
            {(['metrics', 'logs', 'node'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{ flex: 1, padding: '10px 0', background: activeTab === tab ? 'rgba(0,212,255,0.07)' : 'transparent', border: 'none', borderBottom: `2px solid ${activeTab === tab ? '#00D4FF' : 'transparent'}`, color: activeTab === tab ? '#00D4FF' : '#4A7A9B', fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '0.1em', textTransform: 'uppercase', transition: 'all 0.2s' }}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* ── Metrics Tab ── */}
          {activeTab === 'metrics' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                {[
                  { label: 'Total Req', value: metrics.totalRequests, color: '#00D4FF' },
                  { label: 'Success', value: metrics.successfulRequests, color: '#00FF88' },
                  { label: 'Failed', value: metrics.failedRequests, color: '#FF3366' },
                  { label: 'Cache Hits', value: metrics.cacheHits, color: '#FF6B35' },
                  { label: 'Avg Latency', value: `${metrics.avgLatency}ms`, color: '#8B5CF6' },
                  { label: 'Cache Rate', value: `${cacheHitRate}%`, color: '#FFD700' },
                ].map(({ label, value, color }) => (
                  <div key={label} style={{ padding: '8px 10px', background: 'rgba(0,0,0,0.3)', border: '1px solid #1A2E4A', borderRadius: 6 }}>
                    <div style={{ fontSize: 9, color: '#4A7A9B', letterSpacing: '0.1em', marginBottom: 4 }}>{label}</div>
                    <div style={{ fontSize: 16, fontWeight: 600, color }}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Node health table */}
              <div style={{ fontSize: 10, color: '#4A7A9B', letterSpacing: '0.12em', marginBottom: 8 }}>NODE HEALTH</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {nodes.map((node) => {
                  const cfg = NODE_CONFIG[node.type];
                  const statusColor = STATUS_COLORS[node.status];
                  return (
                    <div
                      key={node.id}
                      onClick={() => { setSelectedNodeId(node.id); setActiveTab('node'); }}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', background: selectedNodeId === node.id ? 'rgba(0,212,255,0.07)' : 'rgba(0,0,0,0.2)', border: `1px solid ${selectedNodeId === node.id ? '#00D4FF33' : '#1A2E4A'}`, borderRadius: 5, cursor: 'pointer', transition: 'all 0.15s' }}
                    >
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: statusColor, boxShadow: `0 0 4px ${statusColor}`, flexShrink: 0 }} />
                      <span style={{ fontSize: 10, color: '#A0C4E8', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{node.label}</span>
                      <span style={{ fontSize: 9, color: cfg.accent, opacity: 0.8 }}>×{node.replicas}</span>
                      {node.cpuUsage > 0 && (
                        <div style={{ width: 28, height: 3, background: '#1A2E4A', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ width: `${node.cpuUsage}%`, height: '100%', background: node.cpuUsage > 75 ? '#FF3366' : node.cpuUsage > 50 ? '#FF6B35' : '#00FF88', transition: 'width 0.5s' }} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Logs Tab ── */}
          {activeTab === 'logs' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: '0 0 8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid #0F1E34', position: 'sticky', top: 0, background: 'rgba(10,22,40,0.95)', zIndex: 1 }}>
                <span style={{ fontSize: 9, color: '#4A7A9B', letterSpacing: '0.1em' }}>LIVE LOG</span>
                <button
                  onClick={() => useSystemStore.getState().clearLogs()}
                  style={{ padding: '2px 8px', background: 'transparent', border: '1px solid #1A2E4A', borderRadius: 4, color: '#4A7A9B', fontSize: 9, cursor: 'pointer', fontFamily: 'inherit' }}
                >CLR</button>
              </div>
              <div style={{ padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                {logs.length === 0 && (
                  <div style={{ fontSize: 11, color: '#2A3A4A', textAlign: 'center', marginTop: 20 }}>No events yet. Start a scenario.</div>
                )}
                {logs.map((log) => {
                  const levelColor = { info: '#7A9EBF', warn: '#FFD700', error: '#FF3366', success: '#00FF88' }[log.level];
                  const time = new Date(log.timestamp).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  return (
                    <div key={log.id} className="log-entry" style={{ display: 'flex', gap: 6, fontSize: 10, lineHeight: 1.5, padding: '2px 0', borderBottom: '1px solid #0A1628' }}>
                      <span style={{ color: '#2A3A4A', flexShrink: 0, fontSize: 9 }}>{time}</span>
                      <span style={{ color: levelColor, flexShrink: 0, fontSize: 9 }}>[{log.level.toUpperCase()}]</span>
                      <span style={{ color: '#A0C4E8', wordBreak: 'break-word' }}>{log.message}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Node Detail Tab ── */}
          {activeTab === 'node' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 14 }}>
              {!selectedNode ? (
                <div style={{ fontSize: 11, color: '#2A3A4A', textAlign: 'center', marginTop: 30 }}>
                  Click a node in the 3D scene to inspect it.
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: config?.color, border: `2px solid ${config?.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                      {config?.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#E8F4FD' }}>{selectedNode.label}</div>
                      <div style={{ fontSize: 10, color: config?.accent, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{selectedNode.type}</div>
                    </div>
                  </div>

                  {/* Status badge */}
                  <div style={{ marginBottom: 14, padding: '6px 10px', background: 'rgba(0,0,0,0.3)', border: `1px solid ${STATUS_COLORS[selectedNode.status]}33`, borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: STATUS_COLORS[selectedNode.status], boxShadow: `0 0 6px ${STATUS_COLORS[selectedNode.status]}` }} />
                    <span style={{ fontSize: 11, color: STATUS_COLORS[selectedNode.status], textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600 }}>{selectedNode.status}</span>
                  </div>

                  {/* Stats grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                    {[
                      { label: 'Requests', value: selectedNode.requestCount, color: '#00D4FF' },
                      { label: 'Latency', value: `${selectedNode.latency}ms`, color: '#8B5CF6' },
                      { label: 'Replicas', value: `${selectedNode.replicas}/${selectedNode.maxReplicas}`, color: '#00FF88' },
                      { label: 'CPU', value: `${selectedNode.cpuUsage.toFixed(0)}%`, color: selectedNode.cpuUsage > 75 ? '#FF3366' : '#FFD700' },
                    ].map(({ label, value, color }) => (
                      <div key={label} style={{ padding: '8px 10px', background: 'rgba(0,0,0,0.3)', border: '1px solid #1A2E4A', borderRadius: 6 }}>
                        <div style={{ fontSize: 9, color: '#4A7A9B', marginBottom: 4, letterSpacing: '0.1em' }}>{label}</div>
                        <div style={{ fontSize: 15, fontWeight: 600, color }}>{value}</div>
                      </div>
                    ))}
                  </div>

                  {/* CPU bar */}
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 9, color: '#4A7A9B', letterSpacing: '0.1em' }}>
                      <span>CPU USAGE</span>
                      <span style={{ color: selectedNode.cpuUsage > 75 ? '#FF3366' : '#00FF88' }}>{selectedNode.cpuUsage.toFixed(0)}%</span>
                    </div>
                    <div style={{ height: 6, background: '#0F1E34', borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${selectedNode.cpuUsage}%`, height: '100%', background: selectedNode.cpuUsage > 75 ? 'linear-gradient(90deg,#FF6B35,#FF3366)' : 'linear-gradient(90deg,#00FF88,#00D4FF)', borderRadius: 3, transition: 'width 0.5s' }} />
                    </div>
                  </div>

                  {/* Position info */}
                  <div style={{ padding: '8px 10px', background: 'rgba(0,0,0,0.2)', border: '1px solid #1A2E4A', borderRadius: 6, fontSize: 10, color: '#4A7A9B' }}>
                    <div style={{ marginBottom: 4, letterSpacing: '0.1em' }}>POSITION</div>
                    <span style={{ color: '#00D4FF' }}>x:{selectedNode.position[0]}</span>
                    {' '}
                    <span style={{ color: '#00FF88' }}>y:{selectedNode.position[1]}</span>
                    {' '}
                    <span style={{ color: '#8B5CF6' }}>z:{selectedNode.position[2]}</span>
                  </div>
                </>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}