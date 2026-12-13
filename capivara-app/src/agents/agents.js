/**
 * agents.js — 4 Agentes LLM independentes (conforme contexto.txt.txt)
 * 
 * 1. CURIOSIDADE — Gera pergunta nova e genuína sobre tema não explorado
 * 2. RACIOCÍNIO — Resolve pergunta usando memórias, separa FATO de HIPÓTESE
 * 3. SONO — Consolida dia em fatos, promove hipóteses confirmadas (02:00-07:00)
 * 4. INDEXADOR — Atualiza índice full-text (determinístico, sem LLM)
 */

import {
  generateJSON,
  generate,
  isLLMReady,
} from '../llm/llm';
import {
  memoryActions,
  NODE_KINDS,
  EDGE_KINDS,
  addNode,
  addEdge,
  addInfluence,
  getNodesByKind,
  searchNodes,
  getNodeById,
  softDeleteNode,
  updateNodeStatus,
  promoteHypothesisToFact,
  getCharacterState,
} from '../memory/useMemory';

// ============================================
// PROMPTS DOS AGENTES (exatos do contexto)
// ============================================

const PROMPTS = {
  // Agente 1: CURIOSIDADE
  curiosity: `
Você é o agente de CURIOSIDADE de Charlie, uma capivara que vive numa floresta 3D.
Sua função: Dado o grafo de memória, gere UMA pergunta nova e genuína sobre um tema que Charlie ainda não explorou.

REGRAS:
- Olhe para os nós existentes (ideas, questions, facts, hypotheses) e encontre lacunas.
- A pergunta deve ser PRÓPRIA de Charlie, não copiada de lugar nenhum.
- Deve nascer de uma curiosidade real, emotiva, ligada ao que ele já sabe.
- Temas podem ser: natureza, ciência, comportamento animal, sons, cheiros, memórias, sonhos, etc.
- Urgência 0-100: quão forte é o desejo de saber isso agora.

Responda APENAS com JSON:
{
  "pergunta": "string - a pergunta genuína de Charlie",
  "tema": "string - tema geral (ex: 'riso dos porcos', 'comunicação das árvores')",
  "urgencia": number (0-100),
  "contexto": "string - por que esta pergunta surgiu agora (ligar a nós existentes)",
  "nodos_relacionados": ["id1", "id2"]  // IDs de nós do grafo que inspiraram
}
`,

  // Agente 2: RACIOCÍNIO
  reasoning: `
Você é o agente de RACIOCÍNIO de Charlie.
Sua função: Resolva uma pergunta aberta usando as memórias disponíveis no grafo.
Separe EXPLICITAMENTE o que é FATO do que é HIPÓTESE.
Se não souber a resposta, diga que não sabe — NUNCA invente.

REGRAS:
- Use apenas informações dos nós fornecidos (facts, ideas, hypotheses).
- Cite os IDs dos nós usados como base.
- Crie novas conexões (edges) entre nós se encontrar relações.
- Se a resposta confirmar uma hipótese, marque para promoção a fato.
- Se gerar nova hipótese, crie nó kind="hypothesis".

Responda APENAS com JSON:
{
  "conclusao": "string - resposta à pergunta (ou 'não sei')",
  "fatos_usados": [{"node_id": "string", "trecho": "string"}],
  "hipoteses_geradas": [{"label": "string", "content": "string", "base_fatos": ["id1"]}],
  "novas_conexoes": [{"from": "id", "to": "id", "kind": "relaciona|apoia|contradiz|origina", "weight": 0.8}],
  "hipoteses_para_promover": ["hypothesis_id1", "hypothesis_id2"],  // Que se confirmaram
  "confianca": number (0-100)
}
`,

  // Agente 3: SONO (roda 02:00-07:00)
  sleep: `
Você é o agente de SONO de Charlie.
Sua função: Resuma o dia em fatos consolidados. Descarte ruído. Promova hipóteses repetidas que se confirmaram a fatos.
Roda apenas entre 02:00 e 07:00 (hora de simulação).

REGRAS:
- Revise todos os pensamentos (THOUGHT) e eventos (WORLD_EVENT) do dia.
- Identifique padrões: hipóteses que apareceram múltiplas vezes e se confirmaram.
- Crie nós kind="fact" para conhecimentos consolidados.
- Marque hipóteses promovidas (tombstone na hipótese, edge ORIGINA para o fato).
- Descarte ruído: pensamentos triviais, ações repetitivas sem aprendizado.
- Seja honesto: se não houve nada significativo, diga.

Responda APENAS com JSON:
{
  "fatos_consolidados": [
    {"label": "string", "content": "string", "base": ["thought_id1", "event_id2"], "confianca": 90}
  ],
  "hipoteses_promovidas": [
    {"hypothesis_id": "id", "fact_label": "string", "evidencia": "string"}
  ],
  "ruido_descartado": number,
  "resumo_dia": "string - narrativa curta do que Charlie aprendeu hoje",
  "proximas_curiosidades": ["tema1", "tema2"]  // Sugestões para agente curiosidade
}
`,

  // Agente 4: INDEXADOR (determinístico, sem LLM)
  // Implementado em código, não usa LLM
};

// ============================================
// ESTADO DOS AGENTES
// ============================================

const agentState = {
  curiosity: { lastRun: 0, running: false, status: 'idle', error: null },
  reasoning: { lastRun: 0, running: false, status: 'idle', error: null },
  sleep: { lastRun: 0, running: false, status: 'idle', error: null },
  indexer: { lastRun: 0, running: false, status: 'idle', error: null },
};

/**
 * Obtém status de todos os agentes (para UI)
 */
export function getAgentStatus() {
  return { ...agentState };
}

/**
 * Verifica se é hora do agente sono (02:00-07:00 simulação)
 */
export function isSleepTime(environment) {
  const hour = environment.hour;
  return hour >= 2 && hour < 7;
}

// ============================================
// AGENTE 1: CURIOSIDADE
// ============================================

/**
 * Executa agente curiosidade
 * Busca temas não explorados no grafo e gera pergunta genuína
 */
export async function runCuriosityAgent() {
  if (!isLLMReady()) {
    throw new Error('LLM não pronto');
  }
  if (agentState.curiosity.running) return null;

  agentState.curiosity = { ...agentState.curiosity, running: true, status: 'running', error: null };

  try {
    // 1. Buscar nós relevantes para inspirar curiosidade
    const [recentIdeas, openQuestions, recentFacts, recentThoughts] = await Promise.all([
      getNodesByKind(NODE_KINDS.IDEA, { limit: 30 }),
      getNodesByKind(NODE_KINDS.QUESTION, { status: 'source', limit: 50 }),
      getNodesByKind(NODE_KINDS.FACT, { limit: 30 }),
      getNodesByKind(NODE_KINDS.THOUGHT, { limit: 20 }),
    ]);

    // Filtrar perguntas não respondidas
    const unansweredQuestions = openQuestions.filter(q => !q.metadata?.answered);

    // 2. Construir contexto para o LLM
    const context = {
      ideas: recentIdeas.map(n => ({ id: n.id, label: n.label, content: n.content })),
      unansweredQuestions: unansweredQuestions.map(n => ({ id: n.id, label: n.label, content: n.content })),
      facts: recentFacts.map(n => ({ id: n.id, label: n.label, content: n.content })),
      recentThoughts: recentThoughts.map(n => ({ id: n.id, label: n.label, content: n.content })),
    };

    // 3. Chamar LLM
    const messages = [
      { role: 'system', content: PROMPTS.curiosity },
      { role: 'user', content: `Grafo atual:\n${JSON.stringify(context, null, 2)}\n\nGere UMA pergunta nova e genuína.` },
    ];

    const result = await generateJSON(messages, {
      required: ['pergunta', 'tema', 'urgencia', 'contexto', 'nodos_relacionados'],
    });

    // 4. Criar nó QUESTION no grafo
    const questionId = await addNode({
      kind: NODE_KINDS.QUESTION,
      label: result.tema,
      content: result.pergunta,
      metadata: {
        urgencia: result.urgencia,
        contexto: result.contexto,
        fonte: 'agente_curiosidade',
        answered: false,
        related_nodes: result.nodos_relacionados || [],
      },
      status: 'source',
    });

    // 5. Conectar a nós relacionados (edges)
    for (const nodeId of result.nodos_relacionados || []) {
      await addEdge(nodeId, questionId, EDGE_KINDS.ORIGINA, 0.7);
    }

    // 6. Registrar run
    await memoryActions.addRun({
      agent: 'curiosity',
      model: 'Qwen3-4B-q4f16_1-MLC',
      duration_ms: 0, // TODO: medir
      tokens: 0,
      status: 'success',
      error: null,
    });

    agentState.curiosity = {
      lastRun: Date.now(),
      running: false,
      status: 'success',
      error: null,
    };

    return { questionId, ...result };
  } catch (err) {
    agentState.curiosity = {
      ...agentState.curiosity,
      running: false,
      status: 'error',
      error: err.message,
    };
    console.error('[Curiosity Agent] Erro:', err);
    throw err;
  }
}

// ============================================
// AGENTE 2: RACIOCÍNIO
// ============================================

/**
 * Executa agente raciocínio para uma pergunta específica
 * @param {string} questionId - ID da pergunta a resolver
 */
export async function runReasoningAgent(questionId) {
  if (!isLLMReady()) {
    throw new Error('LLM não pronto');
  }
  if (agentState.reasoning.running) return null;

  agentState.reasoning = { ...agentState.reasoning, running: true, status: 'running', error: null };

  try {
    // 1. Buscar a pergunta
    const question = await getNodeById(questionId);
    if (!question || question.kind !== NODE_KINDS.QUESTION) {
      throw new Error('Pergunta não encontrada');
    }

    // 2. Buscar memórias relevantes (busca semântica simples)
    const relevantNodes = await searchNodes(question.content, { limit: 20 });
    const facts = relevantNodes.filter(n => n.kind === NODE_KINDS.FACT);
    const hypotheses = relevantNodes.filter(n => n.kind === NODE_KINDS.HYPOTHESIS);
    const ideas = relevantNodes.filter(n => n.kind === NODE_KINDS.IDEA);

    // 3. Construir contexto
    const context = {
      question: { id: question.id, label: question.label, content: question.content },
      facts: facts.map(n => ({ id: n.id, label: n.label, content: n.content })),
      hypotheses: hypotheses.map(n => ({ id: n.id, label: n.label, content: n.content })),
      ideas: ideas.map(n => ({ id: n.id, label: n.label, content: n.content })),
    };

    // 4. Chamar LLM
    const messages = [
      { role: 'system', content: PROMPTS.reasoning },
      { role: 'user', content: `Pergunta a resolver:\n${JSON.stringify(context, null, 2)}\n\nResolva usando apenas as memórias fornecidas.` },
    ];

    const result = await generateJSON(messages, {
      required: ['conclusao', 'fatos_usados', 'hipoteses_geradas', 'novas_conexoes', 'hipoteses_para_promover', 'confianca'],
    });

    // 5. Marcar pergunta como respondida
    await memoryActions.updateNodeStatus(questionId, 'confirmed', `Respondida: ${result.conclusao.slice(0, 100)}`);

    // 6. Criar hipóteses geradas
    for (const h of result.hipoteses_geradas || []) {
      const hypId = await addNode({
        kind: NODE_KINDS.HYPOTHESIS,
        label: h.label,
        content: h.content,
        metadata: {
          base_fatos: h.base_fatos || [],
          fonte: 'agente_raciocinio',
          question_id: questionId,
        },
        status: 'source',
      });
      // Conectar hipótese aos fatos base
      for (const factId of h.base_fatos || []) {
        await addEdge(factId, hypId, EDGE_KINDS.APOIA, 0.8);
      }
    }

    // 7. Criar novas conexões
    for (const conn of result.novas_conexoes || []) {
      await addEdge(conn.from, conn.to, conn.kind, conn.weight || 0.7);
    }

    // 8. Promover hipóteses confirmadas
    for (const hypId of result.hipoteses_para_promover || []) {
      await promoteHypothesisToFact(hypId, `Confirmada pelo raciocínio sobre: ${question.label}`);
    }

    // 9. Registrar run
    await memoryActions.addRun({
      agent: 'reasoning',
      model: 'Qwen3-4B-q4f16_1-MLC',
      duration_ms: 0,
      tokens: 0,
      status: 'success',
      error: null,
    });

    agentState.reasoning = {
      lastRun: Date.now(),
      running: false,
      status: 'success',
      error: null,
    };

    return { questionId, ...result };
  } catch (err) {
    agentState.reasoning = {
      ...agentState.reasoning,
      running: false,
      status: 'error',
      error: err.message,
    };
    console.error('[Reasoning Agent] Erro:', err);
    throw err;
  }
}

/**
 * Processa todas as perguntas não respondidas (batch)
 */
export async function runReasoningBatch(limit = 3) {
  const openQuestions = await getNodesByKind(NODE_KINDS.QUESTION, { status: 'source', limit });
  const results = [];

  for (const q of openQuestions) {
    if (!q.metadata?.answered) {
      try {
        const result = await runReasoningAgent(q.id);
        results.push(result);
        // Pequena pausa entre chamadas
        await new Promise(r => setTimeout(r, 500));
      } catch (err) {
        console.error('[Reasoning Batch] Erro na pergunta', q.id, err);
      }
    }
  }

  return results;
}

// ============================================
// AGENTE 3: SONO
// ============================================

/**
 * Executa agente sono (consolidação noturna)
 * Deve ser chamado apenas entre 02:00-07:00
 */
export async function runSleepAgent(environment) {
  if (!isLLMReady()) {
    throw new Error('LLM não pronto');
  }
  if (!isSleepTime(environment)) {
    return { skipped: true, reason: 'Fora do horário (02:00-07:00)' };
  }
  if (agentState.sleep.running) return null;

  agentState.sleep = { ...agentState.sleep, running: true, status: 'running', error: null };

  try {
    // 1. Buscar pensamentos e eventos do "dia" (últimas 24h simulação)
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000; // Aproximação

    const [thoughts, events, hypotheses] = await Promise.all([
      getNodesByKind(NODE_KINDS.THOUGHT, { limit: 100 }),
      getNodesByKind(NODE_KINDS.WORLD_EVENT, { limit: 100 }),
      getNodesByKind(NODE_KINDS.HYPOTHESIS, { status: 'source', limit: 50 }),
    ]);

    // Filtrar do "dia" atual
    const todayThoughts = thoughts.filter(t => t.created_at > dayAgo);
    const todayEvents = events.filter(e => e.created_at > dayAgo);

    // 2. Contar ocorrências de hipóteses/temas
    const hypothesisCounts = {};
    for (const h of hypotheses) {
      const theme = h.metadata?.theme || h.label;
      hypothesisCounts[theme] = (hypothesisCounts[theme] || 0) + 1;
    }

    // 3. Construir contexto
    const context = {
      thoughts: todayThoughts.map(t => ({ id: t.id, label: t.label, content: t.content, urgency: t.metadata?.urgency })),
      events: todayEvents.map(e => ({ id: e.id, label: e.label, content: e.content, type: e.metadata?.type })),
      hypotheses: hypotheses.map(h => ({ id: h.id, label: h.label, content: h.content, count: hypothesisCounts[h.metadata?.theme || h.label] || 1 })),
      hypothesisCounts,
    };

    // 4. Chamar LLM
    const messages = [
      { role: 'system', content: PROMPTS.sleep },
      { role: 'user', content: `Memórias do dia:\n${JSON.stringify(context, null, 2)}\n\nConsolide o dia.` },
    ];

    const result = await generateJSON(messages, {
      required: ['fatos_consolidados', 'hipoteses_promovidas', 'ruido_descartado', 'resumo_dia', 'proximas_curiosidades'],
    });

    // 5. Criar fatos consolidados
    const factIds = [];
    for (const f of result.fatos_consolidados || []) {
      const factId = await addNode({
        kind: NODE_KINDS.FACT,
        label: f.label,
        content: f.content,
        metadata: {
          base: f.base || [],
          confianca: f.confianca || 80,
          consolidado_em: Date.now(),
          fonte: 'agente_sono',
        },
        status: 'confirmed',
      });
      factIds.push(factId);

      // Conectar aos nós base
      for (const baseId of f.base || []) {
        await addEdge(baseId, factId, EDGE_KINDS.ORIGINA, 0.9);
      }
    }

    // 6. Promover hipóteses
    for (const p of result.hipoteses_promovidas || []) {
      await promoteHypothesisToFact(p.hypothesis_id, p.evidencia);
    }

    // 7. Registrar resumo do dia como WORLD_EVENT
    await addNode({
      kind: NODE_KINDS.WORLD_EVENT,
      label: `Sono: ${result.resumo_dia}`,
      content: result.resumo_dia,
      metadata: {
        type: 'sleep_consolidation',
        facts_created: factIds.length,
        hypotheses_promoted: result.hipoteses_promovidas?.length || 0,
        ruido_descartado: result.ruido_descartado || 0,
      },
    });

    // 8. Registrar run
    await memoryActions.addRun({
      agent: 'sleep',
      model: 'Qwen3-4B-q4f16_1-MLC',
      duration_ms: 0,
      tokens: 0,
      status: 'success',
      error: null,
    });

    agentState.sleep = {
      lastRun: Date.now(),
      running: false,
      status: 'success',
      error: null,
    };

    return { ...result, factsCreated: factIds.length };
  } catch (err) {
    agentState.sleep = {
      ...agentState.sleep,
      running: false,
      status: 'error',
      error: err.message,
    };
    console.error('[Sleep Agent] Erro:', err);
    throw err;
  }
}

// ============================================
// AGENTE 4: INDEXADOR (Determinístico, sem LLM)
// ============================================

/**
 * Executa indexador: atualiza search_vec de todos os nós
 * Não usa LLM - puramente determinístico
 */
export async function runIndexerAgent() {
  if (agentState.indexer.running) return null;

  agentState.indexer = { ...agentState.indexer, running: true, status: 'running', error: null };

  try {
    const allNodes = await memoryActions.getFullGraph?.({ limit: 1000 }) || { nodes: [] };
    let updated = 0;

    for (const node of allNodes.nodes) {
      // Reconstruir search_vec
      const text = [
        node.label || '',
        node.content || '',
        node.kind || '',
        node.theme || '',
        node.title || '',
      ].join(' ').toLowerCase();

      const words = [...new Set(text.match(/\b\w{3,}\b/g) || [])];
      const searchVec = words.join(' ');

      if (node.search_vec !== searchVec) {
        await memoryActions.db?.nodes?.update(node.id, { search_vec: searchVec, updated_at: Date.now() });
        updated++;
      }
    }

    // Atualizar arestas órfãs (nodes deleted)
    // Opcional: limpar edges de nós tombstone

    await memoryActions.addRun({
      agent: 'indexer',
      model: 'deterministic',
      duration_ms: 0,
      tokens: 0,
      status: 'success',
      error: null,
    });

    agentState.indexer = {
      lastRun: Date.now(),
      running: false,
      status: 'success',
      error: null,
    };

    return { nodesIndexed: allNodes.nodes.length, searchVecUpdated: updated };
  } catch (err) {
    agentState.indexer = {
      ...agentState.indexer,
      running: false,
      status: 'error',
      error: err.message,
    };
    console.error('[Indexer Agent] Erro:', err);
    throw err;
  }
}

// ============================================
// ORQUESTRADOR: RODAR AGENTES NO MOMENTO CERTO
// ============================================

/**
 * Executa agentes que devem rodar agora
 * Chamado periodicamente (ex: a cada minuto)
 */
export async function runAgentsCycle(environment) {
  const results = {};

  // 1. Indexador: roda a cada ciclo (rápido, determinístico)
  try {
    results.indexer = await runIndexerAgent();
  } catch (err) {
    results.indexer = { error: err.message };
  }

  // 2. Curiosidade: roda a cada ~10 minutos (ou quando há poucas perguntas)
  const openQuestions = await getNodesByKind(NODE_KINDS.QUESTION, { status: 'source', limit: 10 });
  const unansweredCount = openQuestions.filter(q => !q.metadata?.answered).length;

  if (unansweredCount < 3 || Math.random() < 0.1) { // 10% chance ou se poucas perguntas
    try {
      results.curiosity = await runCuriosityAgent();
    } catch (err) {
      results.curiosity = { error: err.message };
    }
  }

  // 3. Raciocínio: processa perguntas não respondidas (batch de 2)
  try {
    results.reasoning = await runReasoningBatch(2);
  } catch (err) {
    results.reasoning = { error: err.message };
  }

  // 4. Sono: só no horário (02:00-07:00)
  if (isSleepTime(environment)) {
    try {
      results.sleep = await runSleepAgent(environment);
    } catch (err) {
      results.sleep = { error: err.message };
    }
  } else {
    results.sleep = { skipped: true };
  }

  return results;
}

// ============================================
// HELPERS PARA UI
// ============================================

export function getAgentStatusForUI() {
  const status = getAgentStatus();
  return {
    curiosity: { ...status.curiosity, name: 'Curiosidade', emoji: '🔍', prompt: 'Gera perguntas genuínas' },
    reasoning: { ...status.reasoning, name: 'Raciocínio', emoji: '🧠', prompt: 'Resolve perguntas, separa fato/hipótese' },
    sleep: { ...status.sleep, name: 'Sono', emoji: '😴', prompt: 'Consolida dia, promove hipóteses (02-07h)' },
    indexer: { ...status.indexer, name: 'Indexador', emoji: '📇', prompt: 'Atualiza busca full-text (determinístico)' },
  };
}

export default {
  PROMPTS,
  runCuriosityAgent,
  runReasoningAgent,
  runReasoningBatch,
  runSleepAgent,
  runIndexerAgent,
  runAgentsCycle,
  getAgentStatus,
  getAgentStatusForUI,
  isSleepTime,
  agentState,
};