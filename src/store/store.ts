import { create } from 'zustand';

export type NodeStatus = 'idle' | 'active' | 'overloaded' | 'failed' | 'recovering';

export interface SystemNode {
  id: string;
  type: 'client' | 'loadbalancer' | 'apiserver' | 'cache' | 'database' | 'queue' | 'worker';
  label: string;
  status: NodeStatus;
  position: [number, number, number];
  requestCount: number;
  latency: number;
  replicas: number;
  maxReplicas: number;
  cpuUsage: number;
  memUsage: number;
}

export interface Packet {
  id: string;
  fromNode: string;
  toNode: string;
  progress: number;
  type: 'request' | 'response' | 'cached' | 'error';
  label?: string;
  startTime: number;
  duration: number;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
  nodeId?: string;
}

export interface SystemMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  cacheHits: number;
  avgLatency: number;
  throughput: number;
  uptime: number;
}

export interface SystemStore {
  nodes: SystemNode[];
  packets: Packet[];
  logs: LogEntry[];
  metrics: SystemMetrics;
  isRunning: boolean;
  simulationSpeed: number;
  activeScenario: string | null;

  setNodes: (nodes: SystemNode[]) => void;
  updateNode: (id: string, updates: Partial<SystemNode>) => void;
  addReplica: (nodeId: string) => void;
  removeReplica: (nodeId: string) => void;
  failNode: (nodeId: string) => void;
  recoverNode: (nodeId: string) => void;
  addPacket: (packet: Omit<Packet, 'id' | 'startTime'>) => string;
  updatePacket: (id: string, updates: Partial<Packet>) => void;
  removePacket: (id: string) => void;
  addLog: (entry: Omit<LogEntry, 'id' | 'timestamp'>) => void;
  clearLogs: () => void;
  updateMetrics: (updates: Partial<SystemMetrics>) => void;
  setRunning: (running: boolean) => void;
  setSimulationSpeed: (speed: number) => void;
  setActiveScenario: (scenario: string | null) => void;
  resetSystem: () => void;
  sendRequest: (endpoint?: string) => void;
}

const INITIAL_NODES: SystemNode[] = [
  { id: 'client', type: 'client', label: 'Client', status: 'idle', position: [-9, 0, 0], requestCount: 0, latency: 0, replicas: 1, maxReplicas: 1, cpuUsage: 0, memUsage: 0 },
  { id: 'loadbalancer', type: 'loadbalancer', label: 'Load Balancer', status: 'idle', position: [-5, 0, 0], requestCount: 0, latency: 2, replicas: 1, maxReplicas: 2, cpuUsage: 0, memUsage: 0 },
  { id: 'apiserver-1', type: 'apiserver', label: 'API Server 1', status: 'idle', position: [-1, 2, 0], requestCount: 0, latency: 15, replicas: 1, maxReplicas: 4, cpuUsage: 0, memUsage: 0 },
  { id: 'apiserver-2', type: 'apiserver', label: 'API Server 2', status: 'idle', position: [-1, -2, 0], requestCount: 0, latency: 12, replicas: 1, maxReplicas: 4, cpuUsage: 0, memUsage: 0 },
  { id: 'cache', type: 'cache', label: 'Redis Cache', status: 'idle', position: [3, 2, 0], requestCount: 0, latency: 1, replicas: 1, maxReplicas: 3, cpuUsage: 0, memUsage: 0 },
  { id: 'database', type: 'database', label: 'PostgreSQL DB', status: 'idle', position: [7, 0, 0], requestCount: 0, latency: 50, replicas: 1, maxReplicas: 3, cpuUsage: 0, memUsage: 0 },
  { id: 'queue', type: 'queue', label: 'Message Queue', status: 'idle', position: [3, -2, 0], requestCount: 0, latency: 5, replicas: 1, maxReplicas: 2, cpuUsage: 0, memUsage: 0 },
];

const INITIAL_METRICS: SystemMetrics = {
  totalRequests: 0, successfulRequests: 0, failedRequests: 0,
  cacheHits: 0, avgLatency: 0, throughput: 0, uptime: 0,
};

let packetIdCounter = 0;
let logIdCounter = 0;

export const useSystemStore = create<SystemStore>((set, get) => ({
  nodes: INITIAL_NODES,
  packets: [],
  logs: [],
  metrics: { ...INITIAL_METRICS },
  isRunning: false,
  simulationSpeed: 1,
  activeScenario: null,

  setNodes: (nodes) => set({ nodes }),

  updateNode: (id, updates) =>
    set((state) => ({ nodes: state.nodes.map((n) => (n.id === id ? { ...n, ...updates } : n)) })),

  addReplica: (nodeId) => {
    const { nodes, addLog } = get();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node || node.replicas >= node.maxReplicas) return;
    get().updateNode(nodeId, { replicas: node.replicas + 1 });
    addLog({ level: 'success', message: `Scaled up: ${node.label} → ${node.replicas + 1} replicas`, nodeId });
  },

  removeReplica: (nodeId) => {
    const { nodes, addLog } = get();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node || node.replicas <= 1) return;
    get().updateNode(nodeId, { replicas: node.replicas - 1 });
    addLog({ level: 'warn', message: `Scaled down: ${node.label} → ${node.replicas - 1} replicas`, nodeId });
  },

  failNode: (nodeId) => {
    const { nodes, addLog } = get();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    get().updateNode(nodeId, { status: 'failed', cpuUsage: 0 });
    addLog({ level: 'error', message: `🔴 NODE FAILURE: ${node.label} is down!`, nodeId });
    setTimeout(() => {
      get().updateNode(nodeId, { status: 'recovering' });
      get().addLog({ level: 'warn', message: `🟡 Recovering: ${node.label}...`, nodeId });
      setTimeout(() => {
        get().updateNode(nodeId, { status: 'idle' });
        get().addLog({ level: 'success', message: `✅ Recovered: ${node.label} is back online`, nodeId });
      }, 3000);
    }, 5000);
  },

  recoverNode: (nodeId) => {
    const { nodes, addLog } = get();
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    get().updateNode(nodeId, { status: 'idle' });
    addLog({ level: 'success', message: `✅ ${node.label} manually recovered`, nodeId });
  },

  addPacket: (packet) => {
    const id = `pkt-${++packetIdCounter}`;
    set((state) => ({ packets: [...state.packets, { ...packet, id, startTime: Date.now() }] }));
    return id;
  },

  updatePacket: (id, updates) =>
    set((state) => ({ packets: state.packets.map((p) => (p.id === id ? { ...p, ...updates } : p)) })),

  removePacket: (id) =>
    set((state) => ({ packets: state.packets.filter((p) => p.id !== id) })),

  addLog: (entry) => {
    const id = `log-${++logIdCounter}`;
    set((state) => ({ logs: [{ ...entry, id, timestamp: Date.now() }, ...state.logs].slice(0, 50) }));
  },

  clearLogs: () => set({ logs: [] }),

  updateMetrics: (updates) =>
    set((state) => ({ metrics: { ...state.metrics, ...updates } })),

  setRunning: (running) => set({ isRunning: running }),
  setSimulationSpeed: (speed) => set({ simulationSpeed: speed }),
  setActiveScenario: (scenario) => set({ activeScenario: scenario }),

  resetSystem: () => {
    set({
      nodes: INITIAL_NODES.map((n) => ({ ...n, status: 'idle', requestCount: 0, cpuUsage: 0, memUsage: 0 })),
      packets: [],
      logs: [],
      metrics: { ...INITIAL_METRICS },
      isRunning: false,
      activeScenario: null,
    });
  },

  sendRequest: (endpoint = '/api/users') => {
    const { nodes, addPacket, addLog, updateNode, updateMetrics, metrics } = get();
    const lb = nodes.find((n) => n.id === 'loadbalancer');
    const availableServers = nodes.filter((n) => n.type === 'apiserver' && n.status !== 'failed');

    if (!lb || lb.status === 'failed') {
      addLog({ level: 'error', message: `❌ Request to ${endpoint} failed — Load Balancer is down`, nodeId: 'loadbalancer' });
      updateMetrics({ totalRequests: metrics.totalRequests + 1, failedRequests: metrics.failedRequests + 1 });
      return;
    }

    if (availableServers.length === 0) {
      addLog({ level: 'error', message: `❌ No available API servers! Request dropped`, nodeId: 'loadbalancer' });
      updateMetrics({ totalRequests: metrics.totalRequests + 1, failedRequests: metrics.failedRequests + 1 });
      return;
    }

    const targetServer = availableServers[Math.floor(Math.random() * availableServers.length)];
    const useCache = Math.random() > 0.4;
    const cache = nodes.find((n) => n.id === 'cache');
    const db = nodes.find((n) => n.id === 'database');
    const queue = nodes.find((n) => n.id === 'queue');

    updateMetrics({ totalRequests: metrics.totalRequests + 1 });
    addLog({ level: 'info', message: `→ Request: ${endpoint} | client → load balancer` });

    addPacket({ fromNode: 'client', toNode: 'loadbalancer', progress: 0, type: 'request', label: endpoint, duration: 800 });
    updateNode('client', { status: 'active' });
    updateNode('loadbalancer', { status: 'active', requestCount: (lb.requestCount || 0) + 1 });

    setTimeout(() => {
      addLog({ level: 'info', message: `⚖️  Load Balancer → ${targetServer.label}` });
      addPacket({ fromNode: 'loadbalancer', toNode: targetServer.id, progress: 0, type: 'request', duration: 700 });
      updateNode(targetServer.id, { status: 'active', requestCount: (targetServer.requestCount || 0) + 1, cpuUsage: Math.min(95, (targetServer.cpuUsage || 0) + 15) });
    }, 900);

    setTimeout(() => {
      if (useCache && cache && cache.status !== 'failed') {
        addLog({ level: 'success', message: `⚡ Cache HIT! ${targetServer.label} → Redis Cache` });
        addPacket({ fromNode: targetServer.id, toNode: 'cache', progress: 0, type: 'cached', duration: 600 });
        updateNode('cache', { status: 'active', requestCount: (cache.requestCount || 0) + 1 });
        updateMetrics({ cacheHits: metrics.cacheHits + 1 });
      } else {
        addLog({ level: 'info', message: `🗄️  Cache MISS — querying database` });
        addPacket({ fromNode: targetServer.id, toNode: 'database', progress: 0, type: 'request', duration: 1200 });
        if (db) updateNode('database', { status: 'active', requestCount: (db.requestCount || 0) + 1, cpuUsage: Math.min(90, (db.cpuUsage || 0) + 10) });
        if (queue && queue.status !== 'failed') {
          setTimeout(() => {
            addLog({ level: 'info', message: `📨 Event published to Message Queue` });
            addPacket({ fromNode: targetServer.id, toNode: 'queue', progress: 0, type: 'request', duration: 800 });
            updateNode('queue', { status: 'active', requestCount: (queue.requestCount || 0) + 1 });
          }, 200);
        }
      }
    }, 1700);

    setTimeout(() => {
      const success = Math.random() > 0.05;
      addLog({
        level: success ? 'success' : 'error',
        message: success
          ? `✅ Response 200 OK — ${useCache ? '8ms (cached)' : '62ms (db)'}`
          : `❌ Response 500 — Internal Server Error`,
      });
      updateMetrics({
        successfulRequests: success ? metrics.successfulRequests + 1 : metrics.successfulRequests,
        failedRequests: success ? metrics.failedRequests : metrics.failedRequests + 1,
        avgLatency: useCache ? 8 : 62,
      });
      updateNode('client', { status: 'idle' });
      updateNode('loadbalancer', { status: 'idle' });
      updateNode(targetServer.id, { status: 'idle', cpuUsage: Math.max(0, (targetServer.cpuUsage || 0) - 10) });
      if (cache) updateNode('cache', { status: 'idle' });
      if (db) updateNode('database', { status: 'idle', cpuUsage: Math.max(0, (db.cpuUsage || 0) - 5) });
      if (queue) updateNode('queue', { status: 'idle' });
    }, 3200);
  },
}));