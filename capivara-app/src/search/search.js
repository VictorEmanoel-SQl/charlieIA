/**
 * search.js — Pesquisa autônoma na Wikipedia (PT)
 * Fluxo 7 etapas obrigatório do contexto.txt.txt
 */

import { memoryActions, NODE_KINDS, EDGE_KINDS, addNode, addEdge, addInfluence } from '../memory/useMemory';

// ============================================
// CONFIGURAÇÃO WIKIPEDIA
// ============================================

const WIKIPEDIA_API = 'https://pt.wikipedia.org/api/rest_v1/page/summary/';
const WIKIPEDIA_SEARCH = 'https://pt.wikipedia.org/w/api.php?action=query&list=search&srsearch=';

/** Fallback local: sementes de curiosidade se sem internet */
const CURIOSITY_SEEDS = [
  'Capivara comportamento social',
  'Comunicação animal ultrasom',
  'Fotossíntese noturna plantas',
  'Memória de elefantes',
  'Navegação de pássaros migratórios',
  'Simbiose fungos raízes',
  'Linguagem de baleias',
  'Inteligência de corvos',
  'Hibernação de mamíferos',
  'Bioluminescência fungos',
  'Polinização noturna',
  'Comunicação química formigas',
  'Memória de golfinhos',
  'Construção de castores',
  'Camuflagem de polvos',
];

// ============================================
// ETAPA 2: RESEARCH - Buscar na Wikipedia
// ============================================

/**
 * Busca resumo de um artigo na Wikipedia PT
 * @param {string} title - Título do artigo
 * @returns {Promise<Object|null>} { title, extract, url } ou null se erro
 */
export async function searchWikipedia(title) {
  try {
    const encodedTitle = encodeURIComponent(title);
    const response = await fetch(`${WIKIPEDIA_API}${encodedTitle}`, {
      headers: { 'Accept': 'application/json' },
    });

    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    return {
      title: data.title,
      extract: data.extract,
      url: data.content_urls?.desktop?.page || `https://pt.wikipedia.org/wiki/${encodedTitle}`,
      thumbnail: data.thumbnail?.source,
    };
  } catch (err) {
    console.warn('[Wikipedia] Erro ao buscar:', title, err);
    return null;
  }
}

/**
 * Busca artigos relacionados (para encontrar título exato)
 */
export async function searchWikipediaTitles(query, limit = 5) {
  try {
    const encoded = encodeURIComponent(query);
    const response = await fetch(
  `${WIKIPEDIA_SEARCH}${encoded}&srlimit=${limit}&format=json&origin=*`
);
    const data = await response.json();
    return data.query?.search?.map(r => r.title) || [];
  } catch (err) {
    console.warn('[Wikipedia] Erro na busca de títulos:', err);
    return [];
  }
}

// ============================================
// FLUXO 7 ETAPAS COMPLETO
// ============================================

/**
 * Executa o fluxo completo de pesquisa autônoma
 * 1. OPPORTUNITY → Detecta tema do grafo
 * 2. RESEARCH → Busca Wikipedia
 * 3. IDEA → Cria nó idea
 * 4. QUESTION → Cria pergunta PRÓPRIA
 * 5. THOUGHT → Conecta com grafo
 * 6. DRAWING → Desenha inspirado no tema
 * 7. MEMORY → Grava artifact + influência
 * 
 * @param {string} theme - Tema detectado (ou null para usar seed)
 * @returns {Promise<Object>} Resultado completo
 */
export async function runResearchFlow(theme = null) {
  const startTime = Date.now();

  // ETAPA 1: OPPORTUNITY
  // Se não foi passado tema, escolher seed aleatório ou buscar do grafo
  let researchTheme = theme;
  let opportunitySource = 'seed';

  if (!researchTheme) {
    // Tentar buscar do grafo: ideias sem pesquisa, perguntas não respondidas
    const [ideas, questions] = await Promise.all([
      memoryActions.getNodesByKind?.(NODE_KINDS.IDEA, { limit: 20 }) || [],
      memoryActions.getNodesByKind?.(NODE_KINDS.QUESTION, { status: 'source', limit: 20 }) || [],
    ]);

    const unresearchedIdeas = ideas.filter(i => !i.metadata?.researched);
    const unansweredQuestions = questions.filter(q => !q.metadata?.answered);

    if (unresearchedIdeas.length > 0) {
      researchTheme = unresearchedIdeas[Math.floor(Math.random() * unresearchedIdeas.length)].label;
      opportunitySource = 'idea';
    } else if (unansweredQuestions.length > 0) {
      researchTheme = unansweredQuestions[Math.floor(Math.random() * unansweredQuestions.length)].label;
      opportunitySource = 'question';
    } else {
      // Fallback: seed aleatório
      researchTheme = CURIOSITY_SEEDS[Math.floor(Math.random() * CURIOSITY_SEEDS.length)];
      opportunitySource = 'seed';
    }
  }

  // Marcar ideia como pesquisada se veio do grafo
  if (opportunitySource === 'idea') {
    const ideas = await memoryActions.getNodesByKind?.(NODE_KINDS.IDEA, { limit: 20 }) || [];
    const matchingIdea = ideas.find(i => i.label === researchTheme);
    if (matchingIdea) {
      await memoryActions.db?.nodes?.update(matchingIdea.id, {
        metadata: { ...matchingIdea.metadata, researched: true, researched_at: Date.now() }
      });
    }
  }

  // ETAPA 2: RESEARCH - Buscar na Wikipedia
  let wikiData = await searchWikipedia(researchTheme);

  // Se não encontrou, tentar busca de títulos
  if (!wikiData) {
    const titles = await searchWikipediaTitles(researchTheme, 3);
    for (const title of titles) {
      wikiData = await searchWikipedia(title);
      if (wikiData) break;
    }
  }

  // Se ainda não encontrou, criar pesquisa "manual" baseada no tema
  if (!wikiData) {
    wikiData = {
      title: researchTheme,
      extract: `Informações sobre ${researchTheme} não encontradas na Wikipedia. Charlie vai explorar por conta própria.`,
      url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(researchTheme)}`,
      offline: true,
    };
  }

  // Salvar dados da pesquisa como WORLD_EVENT
  const researchEventId = await addNode({
    kind: NODE_KINDS.WORLD_EVENT,
    label: `Pesquisa: ${wikiData.title}`,
    content: `Charlie pesquisou sobre "${wikiData.title}" na Wikipedia. Resumo: ${wikiData.extract.slice(0, 300)}...`,
    metadata: {
      type: 'research',
      source: 'wikipedia',
      theme: researchTheme,
      wiki_title: wikiData.title,
      wiki_extract: wikiData.extract,
      wiki_url: wikiData.url,
      opportunity_source: opportunitySource,
      timestamp: Date.now(),
    },
  });

  // ETAPA 3: IDEA - Criar nó idea inspirado na pesquisa
  const ideaId = await addNode({
    kind: NODE_KINDS.IDEA,
    label: wikiData.title,
    content: `Ideia nascida da pesquisa sobre ${wikiData.title}: ${wikiData.extract.slice(0, 500)}`,
    metadata: {
      source: 'research',
      wiki_title: wikiData.title,
      wiki_url: wikiData.url,
      researched_at: Date.now(),
      has_drawing: false,
      developed: false,
    },
    status: 'source',
  });

  // Conectar pesquisa → ideia
  await addEdge(researchEventId, ideaId, EDGE_KINDS.ORIGINA, 1.0);

  // ETAPA 4: QUESTION - Criar pergunta PRÓPRIA (não copiada da Wikipedia)
  // A pergunta deve ser genuína de Charlie, emotiva
  const ownQuestion = generateOwnQuestion(wikiData.title, wikiData.extract);

  const questionId = await addNode({
    kind: NODE_KINDS.QUESTION,
    label: `Pergunta sobre ${wikiData.title}`,
    content: ownQuestion,
    metadata: {
      source: 'own_curiosity',
      theme: wikiData.title,
      wiki_url: wikiData.url,
      answered: false,
      urgencia: 50 + Math.random() * 30,
    },
    status: 'source',
  });

  // Conectar ideia → pergunta
  await addEdge(ideaId, questionId, EDGE_KINDS.ORIGINA, 0.9);

  // ETAPA 5: THOUGHT - Conectar com ideias antigas do grafo
  // Buscar nós semanticamente relacionados
  const relatedNodes = await memoryActions.searchNodes?.(wikiData.title, { limit: 5 }) || [];

  const thoughtId = await addNode({
    kind: NODE_KINDS.THOUGHT,
    label: `Conexão: ${wikiData.title}`,
    content: `Conectei a pesquisa sobre ${wikiData.title} com ${relatedNodes.length} memórias antigas. ${ownQuestion}`,
    metadata: {
      source: 'research_connection',
      theme: wikiData.title,
      question_id: questionId,
      idea_id: ideaId,
      related_nodes: relatedNodes.map(n => n.id),
      urgencia: 40,
    },
    status: 'source',
  });

  // Criar arestas de conexão (thought → related nodes)
  for (const related of relatedNodes) {
    if (related.id !== ideaId && related.id !== questionId) {
      await addEdge(thoughtId, related.id, EDGE_KINDS.RELACIONA, 0.6);
    }
  }

  // Registrar influências
  await addInfluence(thoughtId, ideaId, 0.8, 'Ideia originou o pensamento');
  await addInfluence(thoughtId, questionId, 0.7, 'Pergunta guiou a conexão');
  for (const related of relatedNodes.slice(0, 3)) {
    await addInfluence(thoughtId, related.id, 0.5, `Memória relacionada: ${related.label}`);
  }

  // ETAPA 6: DRAWING - Será chamado separadamente via draw.js
  // Aqui apenas marcamos a ideia como pronta para desenho
  await memoryActions.db?.nodes?.update(ideaId, {
    metadata: { ...(await memoryActions.getNodeById?.(ideaId))?.metadata, ready_for_drawing: true }
  }).catch(() => {});

  // ETAPA 7: MEMORY - Artifact será criado quando o desenho for feito
  // Por enquanto, registramos o evento completo

  const duration = Date.now() - startTime;

  return {
    success: true,
    theme: researchTheme,
    opportunitySource,
    wikiData,
    nodesCreated: {
      researchEvent: researchEventId,
      idea: ideaId,
      question: questionId,
      thought: thoughtId,
    },
    question: ownQuestion,
    relatedCount: relatedNodes.length,
    duration,
  };
}

/**
 * Gera pergunta PRÓPRIA de Charlie baseada no tema
 * Não copia da Wikipedia - é uma curiosidade genuína
 */
function generateOwnQuestion(title, extract) {
  const templates = [
    `Será que ${title.toLowerCase()} tem segredos que ainda não descobri?`,
    `Por que ${title.toLowerCase()} me fascina tanto?`,
    `O que ${title.toLowerCase()} sentiria se pudesse falar comigo?`,
    `Como ${title.toLowerCase()} se conecta com minhas memórias da floresta?`,
    `Será que existe mais em ${title.toLowerCase()} do que os humanos sabem?`,
    `O que faz ${title.toLowerCase()} ser tão especial no mundo?`,
    `Por que sinto essa curiosidade sobre ${title.toLowerCase()} agora?`,
    `Como seria ver o mundo através de ${title.toLowerCase()}?`,
  ];

  // Escolher template e personalizar com trecho do extract
  const template = templates[Math.floor(Math.random() * templates.length)];
  const keywords = extract.match(/\b\w{5,}\b/g) || [];
  const keyword = keywords[Math.floor(Math.random() * keywords.length)] || '';

  if (keyword && Math.random() < 0.5) {
    return template.replace(title.toLowerCase(), `${title.toLowerCase()} (especialmente ${keyword})`);
  }

  return template;
}

/**
 * Processa fila de pesquisas pendentes
 * @param {number} limit - Máximo de pesquisas por ciclo
 */
export async function processResearchQueue(limit = 1) {
  const results = [];

  for (let i = 0; i < limit; i++) {
    try {
      const result = await runResearchFlow();
      results.push(result);

      // Pausa entre pesquisas para não sobrecarregar API
      await new Promise(r => setTimeout(r, 2000));
    } catch (err) {
      console.error('[Research] Erro no fluxo:', err);
      results.push({ success: false, error: err.message });
    }
  }

  return results;
}

/**
 * Verifica se deve fazer pesquisa agora (baseado em curiosidade, tempo, etc.)
 */
export async function shouldResearchNow(characterState, environment) {
  // Não pesquisar se dormindo
  if (characterState.isSleeping) return false;

  // Não pesquisar se energia muito baixa
  const state = await memoryActions.getCharacterState?.() || {};
  if ((state.energy || 80) < 30) return false;

  // Verificar se há perguntas não respondidas
  const openQuestions = await memoryActions.getNodesByKind?.(NODE_KINDS.QUESTION, { status: 'source', limit: 10 }) || [];
  const unanswered = openQuestions.filter(q => !q.metadata?.answered).length;

  // Pesquisar se curiosidade alta ou poucas perguntas
  const curiosity = state.curiosity || 20;
  return curiosity > 60 || unanswered < 2 || Math.random() < 0.05; // 5% chance aleatória
}

export default {
  searchWikipedia,
  searchWikipediaTitles,
  runResearchFlow,
  processResearchQueue,
  shouldResearchNow,
  CURIOSITY_SEEDS,
  WIKIPEDIA_API,
};