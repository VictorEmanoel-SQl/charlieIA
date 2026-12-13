/**
 * memory.js — Grafo de memória persistente em IndexedDB (Dexie.js)
 * Schema conforme contexto.txt.txt: nodes, edges, influences, runs, drawings
 * Regras: NUNCA delete real (tombstone), SEMPRE influences, fato ≠ hipótese
 */

import Dexie from 'dexie';
import { v4 as uuidv4 } from 'uuid';

// ============================================
// DEFINIÇÃO DO BANCO
// ============================================

class MemoryDatabase extends Dexie {
  constructor() {
    super('CharlieMemoryDB');

    this.version(1).stores({
      // Nós do grafo de memória
      nodes: 'id, kind, status, created_at, updated_at, *search_vec',

      // Arestas (conexões entre nós)
      edges: 'id, from_id, to_id, kind, weight',

      // Influências: qual nó levou a qual decisão
      influences: 'id, decision_id, node_ref, weight, reason, created_at',

      // Execuções dos agentes
      runs: 'id, agent, model, started_at, duration_ms, tokens, status, error',

      // Desenhos gerados
      drawings: 'id, title, theme, category, exhibited, created_at, engine, model',

      // Estado do ambiente (singleton)
      environment: 'id',

      // Estado do personagem (singleton)
      character_state: 'id',

      // Histórico de chat
      chat_history: 'id, timestamp, sender, message',
    });

    // Hooks para timestamps automáticos
    this.nodes.hook('creating', (primKey, obj, trans) => {
      const now = Date.now();
      obj.created_at = now;
      obj.updated_at = now;
      if (!obj.id) obj.id = uuidv4();
      if (!obj.status) obj.status = 'source';
      if (!obj.search_vec) obj.search_vec = this.buildSearchVec(obj);
    });

    this.nodes.hook('updating', (modifications, primKey, obj, trans) => {
      modifications.updated_at = Date.now();
      if (modifications.label || modifications.content) {
        modifications.search_vec = this.buildSearchVec({ ...obj, ...modifications });
      }
    });

    this.edges.hook('creating', (primKey, obj, trans) => {
      if (!obj.id) obj.id = uuidv4();
      if (!obj.weight) obj.weight = 1.0;
    });

    this.influences.hook('creating', (primKey, obj, trans) => {
      if (!obj.id) obj.id = uuidv4();
      obj.created_at = Date.now();
    });

    this.runs.hook('creating', (primKey, obj, trans) => {
      if (!obj.id) obj.id = uuidv4();
      obj.started_at = Date.now();
    });

    this.drawings.hook('creating', (primKey, obj, trans) => {
      if (!obj.id) obj.id = uuidv4();
      obj.created_at = Date.now();
      if (!obj.engine) obj.engine = 'procedural';
    });

    this.chat_history.hook('creating', (primKey, obj, trans) => {
      if (!obj.id) obj.id = uuidv4();
      obj.timestamp = Date.now();
    });
  }

  /**
   * Constrói vetor de busca simples (palavras-chave minúsculas)
   */
  buildSearchVec(node) {
    const text = [
      node.label || '',
      node.content || '',
      node.kind || '',
      node.theme || '',
      node.title || '',
    ].join(' ').toLowerCase();

    // Extrair palavras únicas > 2 chars
    const words = [...new Set(text.match(/\b\w{3,}\b/g) || [])];
    return words.join(' ');
  }
}

// Instância singleton
export const db = new MemoryDatabase();

// ============================================
// KINDS DE NÓS (constantes)
// ============================================

export const NODE_KINDS = {
  IDEA: 'idea',
  WORLD_EVENT: 'world_event',
  THOUGHT: 'thought',
  ARTIFACT: 'artifact',
  QUESTION: 'question',
  HYPOTHESIS: 'hypothesis',
  GOAL: 'goal',
  FACT: 'fact',
};

export const NODE_KINDS_LIST = Object.values(NODE_KINDS);

export const EDGE_KINDS = {
  RELACIONA: 'relaciona',
  CONTRADIZ: 'contradiz',
  APOIA: 'apoia',
  ORIGINA: 'origina',
};

export const NODE_STATUSES = {
  SOURCE: 'source',
  CONFIRMED: 'confirmed',
  TOMBSTONED: 'tombstoned',
};

// Cores para visualização no grafo
export const KIND_COLORS = {
  [NODE_KINDS.IDEA]: '#ffd93d',
  [NODE_KINDS.WORLD_EVENT]: '#6bcb77',
  [NODE_KINDS.THOUGHT]: '#4d96ff',
  [NODE_KINDS.ARTIFACT]: '#ff9f43',
  [NODE_KINDS.QUESTION]: '#ff6b9d',
  [NODE_KINDS.HYPOTHESIS]: '#c44dff',
  [NODE_KINDS.GOAL]: '#00d4aa',
  [NODE_KINDS.FACT]: '#2d5d2d',
};

// Labels amigáveis
export const KIND_LABELS = {
  [NODE_KINDS.IDEA]: 'Ideia',
  [NODE_KINDS.WORLD_EVENT]: 'Evento do Mundo',
  [NODE_KINDS.THOUGHT]: 'Pensamento',
  [NODE_KINDS.ARTIFACT]: 'Artefato/Desenho',
  [NODE_KINDS.QUESTION]: 'Pergunta',
  [NODE_KINDS.HYPOTHESIS]: 'Hipótese',
  [NODE_KINDS.GOAL]: 'Meta',
  [NODE_KINDS.FACT]: 'Fato Verificado',
};

// ============================================
// HELPERS DE CRIAÇÃO
// ============================================

/**
 * Cria um novo nó no grafo
 * @param {Object} params
 * @param {string} params.kind - Tipo do nó (NODE_KINDS)
 * @param {string} params.label - Rótulo curto
 * @param {string} params.content - Conteúdo completo
 * @param {Object} [params.metadata] - Dados extras (theme, title, etc.)
 * @param {string} [params.status='source'] - Status inicial
 * @returns {Promise<string>} ID do nó criado
 */
export async function addNode({ kind, label, content, metadata = {}, status = 'source' }) {
  const validKinds = NODE_KINDS_LIST;
  if (!validKinds.includes(kind)) {
    throw new Error(`Kind inválido: ${kind}. Válidos: ${validKinds.join(', ')}`);
  }

  const node = {
    kind,
    label: label.slice(0, 200),
    content: content.slice(0, 5000),
    status,
    ...metadata,
  };

  const id = await db.nodes.add(node);
  return id;
}

/**
 * Cria uma aresta entre dois nós
 * @param {string} fromId - ID do nó origem
 * @param {string} toId - ID do nó destino
 * @param {string} kind - Tipo da aresta (EDGE_KINDS)
 * @param {number} [weight=1.0] - Peso da conexão
 * @returns {Promise<string>} ID da aresta
 */
export async function addEdge(fromId, toId, kind, weight = 1.0) {
  const validKinds = Object.values(EDGE_KINDS);
  if (!validKinds.includes(kind)) {
    throw new Error(`Edge kind inválido: ${kind}. Válidos: ${validKinds.join(', ')}`);
  }

  // Verificar se nós existem e não estão tombstone
  const [fromNode, toNode] = await Promise.all([
    db.nodes.get(fromId),
    db.nodes.get(toId),
  ]);

  if (!fromNode || fromNode.deleted_at) {
    throw new Error(`Nó origem não encontrado ou tombstone: ${fromId}`);
  }
  if (!toNode || toNode.deleted_at) {
    throw new Error(`Nó destino não encontrado ou tombstone: ${toId}`);
  }

  const edge = { from_id: fromId, to_id: toId, kind, weight };
  const id = await db.edges.add(edge);
  return id;
}

/**
 * Registra uma influência (por que decidiu algo)
 * @param {string} decisionId - ID da decisão/pensamento
 * @param {string} nodeRef - ID do nó que influenciou
 * @param {number} weight - Peso da influência (0-1)
 * @param {string} reason - Razão textual
 * @returns {Promise<string>}
 */
export async function addInfluence(decisionId, nodeRef, weight, reason) {
  const node = await db.nodes.get(nodeRef);
  if (!node || node.deleted_at) {
    throw new Error(`Nó de influência não encontrado: ${nodeRef}`);
  }

  const influence = { decision_id: decisionId, node_ref: nodeRef, weight, reason };
  return await db.influences.add(influence);
}

/**
 * Registra execução de um agente
 */
export async function addRun({ agent, model, duration_ms, tokens, status, error }) {
  return await db.runs.add({ agent, model, duration_ms, tokens, status, error });
}

/**
 * Registra um desenho
 */
export async function addDrawing(drawing) {
  return await db.drawings.add(drawing);
}

// ============================================
// BUSCA E CONSULTA
// ============================================

/**
 * Busca nós por relevância textual (busca simples por palavras-chave)
 * @param {string} query - Termos de busca
 * @param {Object} [options]
 * @param {string[]} [options.kinds] - Filtrar por kinds
 * @param {string} [options.status] - Filtrar por status
 * @param {number} [options.limit=20] - Limite de resultados
 * @returns {Promise<Array>} Nós ordenados por relevância
 */
export async function searchNodes(query, { kinds, status, limit = 20 } = {}) {
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length >= 2);

  let collection = db.nodes.where('status').notEqual('tombstoned');

  if (kinds && kinds.length > 0) {
    collection = collection.and(node => kinds.includes(node.kind));
  }
  if (status) {
    collection = collection.and(node => node.status === status);
  }

  const nodes = await collection.limit(500).toArray(); // Busca mais candidatos, filtra depois

  // Scoring simples por frequência de termos
  const scored = nodes.map(node => {
    const searchVec = node.search_vec || '';
    let score = 0;
    for (const term of terms) {
      const regex = new RegExp(`\\b${term}\\b`, 'g');
      const matches = (searchVec.match(regex) || []).length;
      score += matches;
    }
    // Boost por recência
    const ageHours = (Date.now() - node.created_at) / 3600000;
    score += Math.max(0, 10 - ageHours) * 0.1;
    return { ...node, _searchScore: score };
  });

  return scored
    .filter(n => n._searchScore > 0)
    .sort((a, b) => b._searchScore - a._searchScore)
    .slice(0, limit);
}

/**
 * Busca nós por kind
 */
export async function getNodesByKind(kind, { status, limit = 100 } = {}) {
  let collection = db.nodes.where('kind').equals(kind);

  if (status) {
    collection = collection.and(node => node.status === status);
  } else {
    collection = collection.and(node => node.status !== 'tombstoned');
  }

  return await collection
    .reverse()
    .sortBy('created_at')
    .then(arr => arr.slice(0, limit));
}

/**
 * Obtém nó por ID (ignora tombstone por padrão)
 */
export async function getNodeById(id, includeTombstone = false) {
  const node = await db.nodes.get(id);
  if (!node) return null;
  if (!includeTombstone && node.deleted_at) return null;
  return node;
}

/**
 * Obtém arestas de um nó (entrada + saída)
 */
export async function getNodeEdges(nodeId) {
  const [outgoing, incoming] = await Promise.all([
    db.edges.where('from_id').equals(nodeId).toArray(),
    db.edges.where('to_id').equals(nodeId).toArray(),
  ]);
  return { outgoing, incoming };
}

/**
 * Obtém subgrafo ao redor de um nó (até N saltos)
 */
export async function getSubgraph(nodeId, hops = 2) {
  const visited = new Set();
  const nodes = new Map();
  const edges = [];

  async function traverse(currentId, currentHop) {
    if (visited.has(currentId) || currentHop > hops) return;
    visited.add(currentId);

    const node = await getNodeById(currentId);
    if (node) nodes.set(currentId, node);

    const { outgoing, incoming } = await getNodeEdges(currentId);

    for (const edge of [...outgoing, ...incoming]) {
      edges.push(edge);
      const nextId = edge.from_id === currentId ? edge.to_id : edge.from_id;
      await traverse(nextId, currentHop + 1);
    }
  }

  await traverse(nodeId, 0);

  return {
    nodes: Array.from(nodes.values()),
    edges,
  };
}

/**
 * Obtém grafo completo (para visualização)
 */
export async function getFullGraph({ limit = 500 } = {}) {
  const nodes = await db.nodes
    .where('status')
    .notEqual('tombstoned')
    .limit(limit)
    .toArray();

  const nodeIds = new Set(nodes.map(n => n.id));
  const edges = await db.edges
    .filter(e => nodeIds.has(e.from_id) && nodeIds.has(e.to_id))
    .toArray();

  return { nodes, edges };
}

/**
 * Obtém influências de uma decisão
 */
export async function getInfluences(decisionId) {
  return await db.influences.where('decision_id').equals(decisionId).toArray();
}

// ============================================
// OPERAÇÕES DE ESCRITA (com tombstone)
// ============================================

/**
 * Soft delete (tombstone) - NUNCA delete real
 */
export async function softDeleteNode(id, reason = 'user_delete') {
  const node = await db.nodes.get(id);
  if (!node) throw new Error(`Nó não encontrado: ${id}`);

  await db.nodes.update(id, {
    deleted_at: Date.now(),
    status: 'tombstoned',
    content: `[REMOVIDO: ${reason}] ${node.content}`,
  });

  // Marcar arestas conectadas como órfãs (opcional: manter para auditoria)
  return true;
}

/**
 * Atualiza status de um nó (ex: hypothesis → fact)
 */
export async function updateNodeStatus(id, status, reason = '') {
  const validStatuses = Object.values(NODE_STATUSES);
  if (!validStatuses.includes(status)) {
    throw new Error(`Status inválido: ${status}`);
  }

  const update = { status, updated_at: Date.now() };
  if (reason) update.content = `[${status.toUpperCase()}: ${reason}] ` + (await db.nodes.get(id)).content;

  return await db.nodes.update(id, update);
}

/**
 * Promove hipótese para fato (agente sono)
 */
export async function promoteHypothesisToFact(hypothesisId, evidence) {
  const hypothesis = await getNodeById(hypothesisId);
  if (!hypothesis || hypothesis.kind !== NODE_KINDS.HYPOTHESIS) {
    throw new Error('Não é uma hipótese válida');
  }

  // Criar novo nó fato
  const factId = await addNode({
    kind: NODE_KINDS.FACT,
    label: hypothesis.label,
    content: hypothesis.content,
    metadata: {
      promoted_from: hypothesisId,
      evidence,
      original_created_at: hypothesis.created_at,
    },
    status: 'confirmed',
  });

  // Conectar hipótese → fato
  await addEdge(hypothesisId, factId, EDGE_KINDS.ORIGINA, 1.0);

  // Tombstone na hipótese
  await softDeleteNode(hypothesisId, 'promovida a fato');

  return factId;
}

// ============================================
// ESTADO DO PERSONAGEM E AMBIENTE (singletons)
// ============================================

export async function saveCharacterState(state) {
  await db.character_state.put({ id: 'main', ...state, updated_at: Date.now() });
}

export async function getCharacterState() {
  return await db.character_state.get('main') || {};
}

export async function saveEnvironment(env) {
  await db.environment.put({ id: 'main', ...env, updated_at: Date.now() });
}

export async function getEnvironment() {
  return await db.environment.get('main') || {};
}

// ============================================
// CHAT HISTORY
// ============================================

export async function addChatMessage(sender, message) {
  return await db.chat_history.add({ sender, message });
}

export async function getChatHistory(limit = 50) {
  return await db.chat_history
    .orderBy('timestamp')
    .reverse()
    .limit(limit)
    .toArray()
    .then(arr => arr.reverse());
}

// ============================================
// ESTATÍSTICAS
// ============================================

export async function getMemoryStats() {
  const [nodesCount, edgesCount, influencesCount, runsCount, drawingsCount] = await Promise.all([
    db.nodes.where('status').notEqual('tombstoned').count(),
    db.edges.count(),
    db.influences.count(),
    db.runs.count(),
    db.drawings.count(),
  ]);

  const nodesByKind = {};
  for (const kind of NODE_KINDS_LIST) {
    nodesByKind[kind] = await db.nodes.where('kind').equals(kind).and(n => n.status !== 'tombstoned').count();
  }

  return {
    nodes: nodesCount,
    edges: edgesCount,
    influences: influencesCount,
    runs: runsCount,
    drawings: drawingsCount,
    nodesByKind,
  };
}

// ============================================
// INICIALIZAÇÃO / LIMPEZA
// ============================================

export async function initMemory() {
  await db.open();
  console.log('[Memory] IndexedDB aberta:', db.name);
}

export async function closeMemory() {
  await db.close();
}

export async function clearAllMemory() {
  // CUIDADO: Apaga tudo! Apenas para debug.
  await Promise.all([
    db.nodes.clear(),
    db.edges.clear(),
    db.influences.clear(),
    db.runs.clear(),
    db.drawings.clear(),
    db.chat_history.clear(),
  ]);
  console.warn('[Memory] TODOS OS DADOS LIMPOS');
}

export default db;