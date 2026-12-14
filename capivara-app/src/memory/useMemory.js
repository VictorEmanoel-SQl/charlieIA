/**
 * useMemory.js — React hooks para acessar a memória (IndexedDB)
 * Wrapper reativo sobre memory.js
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  db,
  initMemory,
  closeMemory,
  clearAllMemory,
  addNode,
  addEdge,
  addInfluence,
  addRun,
  addDrawing,
  searchNodes,
  getNodesByKind,
  getNodeById,
  getNodeEdges,
  getSubgraph,
  getFullGraph,
  getInfluences,
  softDeleteNode,
  updateNodeStatus,
  promoteHypothesisToFact,
  saveCharacterState,
  getCharacterState,
  saveEnvironment,
  getEnvironment,
  addChatMessage,
  getChatHistory,
  getMemoryStats,
  NODE_KINDS,
  NODE_STATUSES,
  EDGE_KINDS,
  KIND_COLORS,
  KIND_LABELS,
} from './memory';

/**
 * Hook para inicializar a memória na montagem do app
 */
export function useMemoryInit() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;
    initMemory()
      .then(() => mounted && setReady(true))
      .catch(err => mounted && setError(err));
    return () => { mounted = false; };
  }, []);

  return { ready, error };
}

/**
 * Hook para buscar nós com estado reativo
 */
export function useNodes(kind, options = {}) {
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      let result;
      if (kind) {
        result = await getNodesByKind(kind, options);
      } else {
        const graph = await getFullGraph({ limit: options.limit || 200 });
        result = graph.nodes;
      }
      setNodes(result);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [kind, JSON.stringify(options)]);

  useEffect(() => { fetch(); }, [fetch]);

  return { nodes, loading, error, refetch: fetch };
}

/**
 * Hook para buscar um nó específico
 */
export function useNode(nodeId) {
  const [node, setNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!nodeId) return;
    let mounted = true;
    getNodeById(nodeId)
      .then(n => mounted && setNode(n))
      .catch(err => mounted && setError(err))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [nodeId]);

  return { node, loading, error };
}

/**
 * Hook para buscar subgrafo (para visualização)
 */
export function useSubgraph(nodeId, hops = 2) {
  const [subgraph, setSubgraph] = useState({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    if (!nodeId) return;
    try {
      setLoading(true);
      const result = await getSubgraph(nodeId, hops);
      setSubgraph(result);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [nodeId, hops]);

  useEffect(() => { fetch(); }, [fetch]);

  return { subgraph, loading, error, refetch: fetch };
}

/**
 * Hook para grafo completo (visualização)
 */
export function useFullGraph(limit = 300) {
  const [graph, setGraph] = useState({ nodes: [], edges: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getFullGraph({ limit });
      setGraph(result);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => { fetch(); }, [fetch]);

  return { graph, loading, error, refetch: fetch };
}

/**
 * Hook para estatísticas da memória
 */
export function useMemoryStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const result = await getMemoryStats();
    setStats(result);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { stats, loading, refetch: fetch };
}

/**
 * Hook para estado do personagem
 */
export function useCharacterState() {
  const [state, setState] = useState({});
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const result = await getCharacterState();
    setState(result);
    setLoading(false);
  }, []);

  const save = useCallback(async (newState) => {
    await saveCharacterState({ ...state, ...newState });
    setState(prev => ({ ...prev, ...newState }));
  }, [state]);

  useEffect(() => { fetch(); }, [fetch]);

  return { state, loading, save };
}

/**
 * Hook para ambiente
 */
export function useEnvironmentState() {
  const [env, setEnv] = useState({});
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const result = await getEnvironment();
    setEnv(result);
    setLoading(false);
  }, []);

  const save = useCallback(async (newEnv) => {
    await saveEnvironment({ ...env, ...newEnv });
    setEnv(prev => ({ ...prev, ...newEnv }));
  }, [env]);

  useEffect(() => { fetch(); }, [fetch]);

  return { env, loading, save };
}

/**
 * Hook para histórico de chat
 */
export function useChatHistory(limit = 50) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const result = await getChatHistory(limit);
    setMessages(result);
    setLoading(false);
  }, [limit]);

  const add = useCallback(async (sender, message) => {
    await addChatMessage(sender, message);
    await fetch();
  }, [fetch]);

  useEffect(() => { fetch(); }, [fetch]);

  return { messages, loading, add };
}

/**
 * Actions para criar nós/arestas (não reativos, para uso em callbacks)
 */
export const memoryActions = {
  getNodesByKind,
  addNode,
  addEdge,
  addNode,
  addEdge,
  addInfluence,
  addRun,
  addDrawing,
  searchNodes,
  getNodeById,
  getNodeEdges,
  getSubgraph,
  getFullGraph,
  getInfluences,
  softDeleteNode,
  updateNodeStatus,
  promoteHypothesisToFact,
  saveCharacterState,
  saveEnvironment,
  addChatMessage,
  getMemoryStats,
};

// Exportar funções individuais (para uso fora dos hooks)
export {
  addNode,
  addEdge,
  addInfluence,
  addRun,
  addDrawing,
  searchNodes,
  getNodesByKind,
  getNodeById,
  getNodeEdges,
  getSubgraph,
  getFullGraph,
  getInfluences,
  softDeleteNode,
  updateNodeStatus,
  promoteHypothesisToFact,
  saveCharacterState,
  getCharacterState,
  saveEnvironment,
  getEnvironment,
  addChatMessage,
  getChatHistory,
  getMemoryStats,
  initMemory,
  closeMemory,
  clearAllMemory,
  db,
};

// Exportar constantes
export {
  NODE_KINDS,
  NODE_STATUSES,
  EDGE_KINDS,
  KIND_COLORS,
  KIND_LABELS,
};

export default memoryActions;