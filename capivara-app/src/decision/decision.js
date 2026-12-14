/**
 * decision.js — Loop de decisão autônomo completo (30s)
 * Calcula urgência real baseada em necessidades, curiosidade, mundo, tempo, repetição
 * Usa memória persistente (IndexedDB) para estado do personagem e grafo
 */

import { memoryActions, NODE_KINDS } from '../memory/useMemory';

// ============================================
// CONSTANTES
// ============================================

/** 14 ações obrigatórias com labels pt-BR */
export const ACTIONS = {
  idle: { name: 'em espera', baseUrgency: 10, minInterval: 0 },
  wander: { name: 'passeando', baseUrgency: 20, minInterval: 30000 },
  seek_food: { name: 'procurando comida', baseUrgency: 30, minInterval: 60000 },
  sleep: { name: 'dormindo', baseUrgency: 0, minInterval: 0 }, // Calculado dinamicamente
  explore: { name: 'explorando', baseUrgency: 15, minInterval: 45000 },
  play: { name: 'brincando', baseUrgency: 10, minInterval: 120000 },
  socialize: { name: 'buscando companhia', baseUrgency: 10, minInterval: 180000 },
  hide: { name: 'se escondendo', baseUrgency: 5, minInterval: 300000 },
  come_to_user: { name: 'vindo até você', baseUrgency: 25, minInterval: 60000 },
  go_to: { name: 'caminhando até um lugar', baseUrgency: 20, minInterval: 45000 },
  experiment: { name: 'testando uma ideia', baseUrgency: 15, minInterval: 180000 },
  research: { name: 'pesquisando', baseUrgency: 25, minInterval: 120000 },
  draw: { name: 'desenhando', baseUrgency: 15, minInterval: 180000 },
  request: { name: 'pedindo ajuda', baseUrgency: 5, minInterval: 300000 },
};

export const ACTION_NAMES = Object.keys(ACTIONS);
export const ACTION_LABELS = Object.fromEntries(
  Object.entries(ACTIONS).map(([k, v]) => [k, v.name])
);

/** Necessidades do personagem (0-100) */
export const NEEDS_DECAY = {
  hunger: 0.5,      // Por tick (30s)
  energy: -0.3,     // Recupera dormindo, gasta acordado
  hygiene: 0.1,     // Muito lento
  social: 0.05,     // Necessidade de companhia
  curiosity: 0.2,   // Aumenta com perguntas não respondidas
};

/** Limiares para ações */
export const THRESHOLDS = {
  sleepEnergy: 40,      // Dormir se energia < isso (à noite)
  wakeEnergy: 80,       // Acordar se energia > isso (de manhã)
  eatHunger: 70,        // Comer se fome > isso
  drinkThirst: 60,      // Beber se sede > isso
  exploreCuriosity: 30, // Explorar se curiosidade > isso
  researchCuriosity: 50,// Pesquisar se curiosidade > isso
  drawCuriosity: 40,    // Desenhar se curiosidade > isso
  playEnergy: 60,       // Brincar se energia > isso
  socialNeed: 50,       // Socializar se necessidade social > isso
};

// ============================================
// CÁLCULO DE URGÊNCIA
// ============================================

/**
 * Calcula urgência para uma ação específica
 * @param {string} action - Nome da ação
 * @param {Object} context - Contexto completo
 * @returns {number} Urgência 0-100
 */
export function calculateUrgency(action, context) {
  const {
    needs,           // { hunger, energy, hygiene, social, curiosity }
    time,            // { hour, isNight, isMorning, period }
    world,           // { foodSources, waterSources, interestingObjects, visitorOnline }
    memory,          // { openQuestions, recentIdeas, recentActions, influences }
    characterState,  // { position, isMoving, isSleeping, lastAction, lastActionTime }
  } = context;

  const actionConfig = ACTIONS[action];
  if (!actionConfig) return 0;

  let urgency = actionConfig.baseUrgency;

  // ===== FATORES DE NECESSIDADES =====
  switch (action) {
    case 'sleep':
      if (time.isNight) {
        urgency += Math.max(0, (THRESHOLDS.sleepEnergy - needs.energy) * 2);
        // Boost forte se muito cansado
        if (needs.energy < 20) urgency += 40;
      } else {
        urgency = 0; // Não dorme de dia
      }
      break;

    case 'seek_food':
      urgency += Math.max(0, (needs.hunger - THRESHOLDS.eatHunger) * 1.5);
      if (needs.hunger > 90) urgency += 30; // Crítico
      break;

    case 'explore':
    case 'wander':
      urgency += Math.max(0, (needs.curiosity - THRESHOLDS.exploreCuriosity) * 0.8);
      break;

    case 'research':
      urgency += Math.max(0, (needs.curiosity - THRESHOLDS.researchCuriosity) * 1.2);
      // Boost se há perguntas abertas
      urgency += Math.min(30, memory.openQuestions * 5);
      break;

    case 'draw':
      urgency += Math.max(0, (needs.curiosity - THRESHOLDS.drawCuriosity) * 0.8);
      // Boost se há ideias recentes sem desenho
      urgency += Math.min(20, memory.recentIdeasWithoutDrawing * 3);
      break;

    case 'play':
      if (!time.isNight && needs.energy > THRESHOLDS.playEnergy) {
        urgency += (needs.energy - THRESHOLDS.playEnergy) * 0.5;
      } else {
        urgency = 0;
      }
      break;

    case 'socialize':
      urgency += Math.max(0, (needs.social - THRESHOLDS.socialNeed) * 0.7);
      if (world.visitorOnline) urgency += 20;
      break;

    case 'come_to_user':
      if (world.visitorOnline) urgency += 30;
      break;

    case 'go_to':
      // Urgência baseada em objetos interessantes próximos
      urgency += Math.min(25, world.interestingObjects.length * 3);
      break;

    case 'experiment':
      // Se há hipóteses para testar
      urgency += Math.min(25, memory.recentHypotheses * 4);
      break;

    case 'hide':
      // Só se ameaça percebida (placeholder)
      urgency = 0;
      break;

    case 'request':
      // Só se travado/precisa ajuda
      urgency = 0;
      break;

    case 'idle':
      // Sempre elegível, urgência base baixa
      break;
  }

  // ===== FATORES TEMPORAIS =====
  if (action === 'sleep' && time.isMorning && needs.energy > THRESHOLDS.wakeEnergy) {
    urgency = 0; // Não dormir de manhã se descansado
  }

  if (action === 'seek_food' && needs.hunger < 30) {
    urgency *= 0.1; // Quase zero se não tem fome
  }

  // ===== FATORES DO MUNDO =====
  if (action === 'seek_food' && world.foodSources === 0) {
    urgency *= 0.5; // Reduz se não há comida disponível
  }

  if (action === 'go_to' && world.interestingObjects === 0) {
    urgency *= 0.3;
  }

  if (action === 'research' && !world.hasComputer) {
    urgency = 0; // Não pode pesquisar sem computador
  }

  // ===== PENALIZAÇÃO DE REPETIÇÃO =====
  // Penalizar ação feita recentemente
  const timeSinceLastAction = characterState.lastActionTime
    ? Date.now() - characterState.lastActionTime
    : Infinity;

  if (characterState.lastAction === action) {
    const minInterval = actionConfig.minInterval;
    if (timeSinceLastAction < minInterval) {
      // Penalização progressiva: 0% no minInterval, 80% logo após
      const penalty = 0.8 * (1 - timeSinceLastAction / minInterval);
      urgency *= (1 - penalty);
    }
  }

  // Penalizar se fez a mesma ação 2+ vezes seguidas
  if (characterState.actionStreak && characterState.actionStreak.action === action) {
    urgency *= Math.max(0.2, 1 - characterState.actionStreak.count * 0.25);
  }

  // ===== CURIOSIDADE BASEADA NO GRAFO =====
  // Perguntas abertas não respondidas aumentam curiosidade geral
  if (memory.openQuestions > 0) {
    const curiosityBoost = Math.min(15, memory.openQuestions * 2);
    if (['explore', 'research', 'draw', 'experiment', 'wander'].includes(action)) {
      urgency += curiosityBoost;
    }
  }

  // Ideias recentes sem desenvolvimento
  if (memory.recentIdeasWithoutDevelopment > 0) {
    const ideaBoost = Math.min(10, memory.recentIdeasWithoutDevelopment * 2);
    if (['research', 'draw', 'experiment', 'go_to'].includes(action)) {
      urgency += ideaBoost;
    }
  }

  // ===== LIMITES =====
  return Math.max(0, Math.min(100, Math.round(urgency * 10) / 10));
}

/**
 * Calcula urgências para TODAS as ações
 */
export function calculateAllUrgencies(context) {
  const urgencies = {};
  for (const action of ACTION_NAMES) {
    urgencies[action] = calculateUrgency(action, context);
  }
  return urgencies;
}

// ============================================
// FILTRO DE ELEGÍVEIS
// ============================================

/**
 * Verifica se uma ação é elegível no contexto atual
 */
export function isActionEligible(action, context) {
  const {
    needs, time, world, memory, characterState,
  } = context;

  // Regras duras (in elegível = false)
  switch (action) {
    case 'sleep':
      if (!time.isNight) return false;
      if (needs.energy > THRESHOLDS.wakeEnergy && time.isMorning) return false;
      break;

    case 'seek_food':
      if (needs.hunger < 30) return false;
      if (world.foodSources === 0) return false;
      break;

    case 'research':
      if (!world.hasComputer) return false;
      break;

    case 'play':
      if (time.isNight) return false;
      if (needs.energy < THRESHOLDS.playEnergy) return false;
      break;

    case 'socialize':
    case 'come_to_user':
      // Sempre elegível, mas urgência baixa se não há visitante
      break;

    case 'draw':
      // Precisa ter pelo menos uma ideia ou pergunta
      if (memory.openQuestions === 0 && memory.recentIdeas === 0) return false;
      break;

    case 'experiment':
      // Precisa ter hipóteses
      if (memory.recentHypotheses === 0) return false;
      break;

    case 'go_to':
      if (world.interestingObjects === 0) return false;
      break;

    case 'hide':
    case 'request':
      // Condicionais específicas (futuro)
      return false;

    case 'idle':
    case 'wander':
    case 'explore':
      // Sempre elegíveis
      break;
  }

  // Não elegível se já está executando outra ação
  if (characterState.isMoving || characterState.isSleeping) {
    if (action !== 'idle' && action !== characterState.currentAction) {
      return false;
    }
  }

  return true;
}

/**
 * Filtra ações elegíveis
 */
export function filterEligibleActions(urgencies, context) {
  return Object.entries(urgencies)
    .filter(([action, urgency]) => urgency > 0)
    .filter(([action]) => isActionEligible(action, context))
    .map(([action, urgency]) => ({ action, urgency }));
}

// ============================================
// ESCOLHA DA AÇÃO
// ============================================

/**
 * Escolhe a ação de maior urgência (empate: aleatório ponderado)
 */
export function chooseAction(eligibleActions) {
  if (eligibleActions.length === 0) {
    return { action: 'idle', urgency: 0, reason: 'Nenhuma ação elegível' };
  }

  // Ordenar por urgência decrescente
  eligibleActions.sort((a, b) => b.urgency - a.urgency);

  const maxUrgency = eligibleActions[0].urgency;
  const topActions = eligibleActions.filter(a => a.urgency >= maxUrgency - 0.1);

  // Empate: aleatório ponderado pela urgência
  let totalWeight = topActions.reduce((sum, a) => sum + a.urgency, 0);
  let random = Math.random() * totalWeight;

  for (const action of topActions) {
    random -= action.urgency;
    if (random <= 0) {
      return {
        action: action.action,
        urgency: action.urgency,
        reason: `Maior urgência (${action.urgency}) entre ${eligibleActions.length} elegíveis`,
      };
    }
  }

  // Fallback
  return {
    action: topActions[0].action,
    urgency: topActions[0].urgency,
    reason: `Primeiro do topo (${eligibleActions.length} elegíveis)`,
  };
}

// ============================================
// CONTEXTO COMPLETO (busca na memória)
// ============================================

/**
 * Monta contexto completo para decisão
 * Busca dados necessários no IndexedDB
 */
export async function buildDecisionContext(characterState, worldObjects, environment) {
  const now = Date.now();

  // Estado do personagem (persistido + local)
  const savedState = await memoryActions.getCharacterState?.() || {};
  const needs = {
    hunger: savedState.hunger ?? 50,
    energy: savedState.energy ?? 80,
    hygiene: savedState.hygiene ?? 70,
    social: savedState.social ?? 30,
    curiosity: savedState.curiosity ?? 20,
  };

  // Tempo
  const hour = environment.hour;
  const isNight = hour >= 22 || hour < 5;
  const isMorning = hour >= 5 && hour < 8;
  const period = isNight ? 'noite' : hour < 12 ? 'manhã' : hour < 18 ? 'tarde' : 'noite';

  // Mundo: fontes de comida, água, objetos interessantes
  const foodSources = worldObjects.filter(
    o => (o.type === 'bush' && o.state.berries > 0) || (o.type === 'tree' && o.state.fruits > 0)
  ).length;

  const waterSources = worldObjects.filter(o => o.type === 'pond').length;
  const hasComputer = worldObjects.some(o => o.type === 'computer');

  const interestingObjects = worldObjects.filter(o =>
    ['tree', 'pond', 'burrow', 'computer', 'rock'].includes(o.type)
  ).length;

  // Memória: perguntas abertas, ideias recentes, etc.
  const [
    openQuestions,
    recentThoughts,
    recentIdeas,
    recentHypotheses,
    recentActions,
  ] = await Promise.all([
    memoryActions.getNodesByKind?.(NODE_KINDS.QUESTION, { status: 'source', limit: 100 })
      .then(n => n.filter(q => !q.metadata?.answered)).catch(() => []),
    memoryActions.getNodesByKind?.(NODE_KINDS.THOUGHT, { limit: 20 }).catch(() => []),
    memoryActions.getNodesByKind?.(NODE_KINDS.IDEA, { limit: 20 }).catch(() => []),
    memoryActions.getNodesByKind?.(NODE_KINDS.HYPOTHESIS, { status: 'source', limit: 20 }).catch(() => []),
    memoryActions.getNodesByKind?.(NODE_KINDS.WORLD_EVENT, { limit: 30 }).catch(() => []),
  ]);

  // Ideias sem desenho associado
  const recentIdeasWithoutDrawing = recentIdeas.filter(idea => {
    // Verificar se há artifact/drawing conectado
    return !idea.metadata?.hasDrawing;
  }).length;

  // Ideias sem desenvolvimento (pesquisa, experimento, etc.)
  const recentIdeasWithoutDevelopment = recentIdeas.filter(idea => {
    return !idea.metadata?.developed;
  }).length;

  // Última ação do personagem
  const lastAction = characterState.lastAction || 'idle';
  const lastActionTime = characterState.lastActionTime || 0;
  const actionStreak = characterState.actionStreak || { action: null, count: 0 };

  // Visitante online (placeholder - futuro: detectar via WebRTC/presence)
  const visitorOnline = false;

  return {
    needs,
    time: { hour, isNight, isMorning, period },
    world: {
      foodSources,
      waterSources,
      hasComputer,
      interestingObjects,
      visitorOnline,
    },
    memory: {
      openQuestions: openQuestions.length,
      recentIdeas: recentIdeas.length,
      recentIdeasWithoutDrawing,
      recentIdeasWithoutDevelopment,
      recentHypotheses: recentHypotheses.length,
      recentActions: recentActions.length,
    },
    characterState: {
      position: characterState.position || [0, 0, 0],
      isMoving: characterState.isMoving || false,
      isSleeping: characterState.isSleeping || false,
      currentAction: characterState.currentAction || 'idle',
      lastAction,
      lastActionTime,
      actionStreak,
    },
  };
}

// ============================================
// EXECUÇÃO DA AÇÃO (fases: espera → execução → concluída)
// ============================================

/**
 * Executa a ação escolhida
 * Retorna promise que resolve quando ação termina
 */
export async function executeAction(action, context, callbacks = {}) {
  const {
    characterState,
    worldObjects,
    setWorldObjects,
    moveCharacterTo,
    setCharacterTarget,
    setIsCharacterMoving,
    setCharacterAction,
    setLookAtTarget,
    setIsCharacterSleeping,
  } = callbacks;

  const actionConfig = ACTIONS[action];
  const actionName = actionConfig?.name || action;

  // FASE 1: ESPERA (início)
  await memoryActions.addNode({
    kind: NODE_KINDS.WORLD_EVENT,
    label: `Iniciou: ${actionName}`,
    content: `Charlie começou a ${actionName}.`,
    metadata: { type: 'action_start', action, phase: 'waiting', timestamp: Date.now() },
  });

  setCharacterAction(action);

  // FASE 2: EXECUÇÃO
  await memoryActions.addNode({
    kind: NODE_KINDS.WORLD_EVENT,
    label: `Executando: ${actionName}`,
    content: `Charlie está ${actionName}.`,
    metadata: { type: 'action_executing', action, phase: 'executing', timestamp: Date.now() },
  });

  // Lógica específica por ação
  switch (action) {
    case 'sleep':
      setIsCharacterSleeping(true);
      await memoryActions.saveCharacterState({ sleeping: true, energy: 100 });
      // Duração do sono baseada na energia
      const sleepDuration = Math.max(3000, (100 - context.needs.energy) * 100);
      await new Promise(resolve => setTimeout(resolve, sleepDuration));
      setIsCharacterSleeping(false);
      await memoryActions.saveCharacterState({ sleeping: false, energy: 80 });
      break;

    case 'seek_food': {
      const foodSources = worldObjects.filter(
        o => (o.type === 'bush' && o.state.berries > 0) || (o.type === 'tree' && o.state.fruits > 0)
      );
      if (foodSources.length > 0) {
        const target = foodSources[Math.floor(Math.random() * foodSources.length)];
        moveCharacterTo([target.position.x, 0, target.position.z], action);
        setLookAtTarget([target.position.x, 0.5, target.position.z]);

        // Aguardar chegada + comer
        await waitForArrival(characterState, 30000);

        // Consumir comida
        if (setWorldObjects) {
          setWorldObjects(prev => prev.map(o =>
            o.id === target.id
              ? { ...o, state: { ...o.state, berries: Math.max(0, (o.state.berries || 0) - 1), fruits: Math.max(0, (o.state.fruits || 0) - 1) } }
              : o
          ));
        }
        await memoryActions.saveCharacterState({ hunger: Math.max(0, context.needs.hunger - 40) });
      }
      break;
    }

    case 'wander':
    case 'explore': {
      const angle = Math.random() * Math.PI * 2;
      const radius = 10 + Math.random() * 25;
      const target = [Math.cos(angle) * radius, 0, Math.sin(angle) * radius];
      moveCharacterTo(target, action);
      await waitForArrival(characterState, 30000);
      // Explorar pode descobrir coisas
      if (action === 'explore' && Math.random() < 0.3) {
        await discoverSomething(worldObjects);
      }
      break;
    }

    case 'go_to': {
      const interestingObjects = worldObjects.filter(o =>
        ['tree', 'pond', 'burrow', 'computer', 'rock'].includes(o.type)
      );
      if (interestingObjects.length > 0) {
        const target = interestingObjects[Math.floor(Math.random() * interestingObjects.length)];
        moveCharacterTo([target.position.x, 0, target.position.z], action);
        setLookAtTarget([target.position.x, 0.5, target.position.z]);
        await waitForArrival(characterState, 30000);

        // Interagir ao chegar
        if (target.interactions.includes('inspect')) {
          await memoryActions.addNode({
            kind: NODE_KINDS.WORLD_EVENT,
            label: `Inspecionou: ${target.name}`,
            content: `Charlie inspecionou ${target.name} de perto.`,
            metadata: { type: 'inspection', object: target.id, timestamp: Date.now() },
          });
          // Marcar como descoberto se for rock/flower
          if (['rock', 'flower'].includes(target.type) && setWorldObjects) {
            setWorldObjects(prev => prev.map(o =>
              o.id === target.id ? { ...o, state: { ...o.state, discovered: true } } : o
            ));
          }
        }
      }
      break;
    }

    case 'research': {
      const computer = worldObjects.find(o => o.type === 'computer');
      if (computer) {
        moveCharacterTo([computer.position.x, 0, computer.position.z], action);
        setLookAtTarget([computer.position.x, 0.5, computer.position.z]);
        await waitForArrival(characterState, 30000);

        // Disparar pesquisa (futuro: chamar agente curiosidade)
        await memoryActions.addNode({
          kind: NODE_KINDS.WORLD_EVENT,
          label: 'Iniciou pesquisa no terminal',
          content: 'Charlie sentou no terminal para pesquisar algo que o intriga.',
          metadata: { type: 'research_start', timestamp: Date.now() },
        });
      }
      break;
    }

    case 'draw': {
      const angle = Math.random() * Math.PI * 2;
      const radius = 5 + Math.random() * 10;
      moveCharacterTo([Math.cos(angle) * radius, 0, Math.sin(angle) * radius], action);
      await waitForArrival(characterState, 20000);

      // Disparar desenho (futuro: chamar pipeline de desenho)
      await memoryActions.addNode({
        kind: NODE_KINDS.WORLD_EVENT,
        label: 'Começou a desenhar',
        content: 'Charlie sentou para desenhar algo que imaginou.',
        metadata: { type: 'draw_start', timestamp: Date.now() },
      });
      break;
    }

    case 'experiment': {
      // Testar uma hipótese
      await memoryActions.addNode({
        kind: NODE_KINDS.WORLD_EVENT,
        label: 'Experimentando uma ideia',
        content: 'Charlie testa uma hipótese na prática.',
        metadata: { type: 'experiment', timestamp: Date.now() },
      });
      break;
    }

    case 'play': {
      await memoryActions.addNode({
        kind: NODE_KINDS.WORLD_EVENT,
        label: 'Brincando',
        content: 'Charlie está se divertindo sozinho.',
        metadata: { type: 'play', timestamp: Date.now() },
      });
      await new Promise(resolve => setTimeout(resolve, 5000));
      break;
    }

    case 'socialize':
    case 'come_to_user': {
      await memoryActions.addNode({
        kind: NODE_KINDS.WORLD_EVENT,
        label: action === 'come_to_user' ? 'Veio até o visitante' : 'Buscou companhia',
        content: action === 'come_to_user'
          ? 'Charlie notou a presença do visitante e foi até ele.'
          : 'Charlie procurou por companhia.',
        metadata: { type: 'social', timestamp: Date.now() },
      });
      break;
    }

    case 'idle':
    default:
      // Ficar parado, olhar ao redor
      await new Promise(resolve => setTimeout(resolve, 2000));
      break;
  }

  // FASE 3: CONCLUÍDA
  await memoryActions.addNode({
    kind: NODE_KINDS.WORLD_EVENT,
    label: `Concluiu: ${actionName}`,
    content: `Charlie terminou de ${actionName}.`,
    metadata: { type: 'action_complete', action, phase: 'completed', timestamp: Date.now() },
  });

  // Atualizar streak de ações
  const newStreak = context.characterState.actionStreak?.action === action
    ? { action, count: (context.characterState.actionStreak?.count || 0) + 1 }
    : { action, count: 1 };

  await memoryActions.saveCharacterState({
    lastAction: action,
    lastActionTime: Date.now(),
    actionStreak: newStreak,
  });

  setCharacterAction('idle');

  return { success: true, action };
}

/**
 * Aguarda personagem chegar ao destino
 */
function waitForArrival(characterState, timeout = 30000) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const checkInterval = setInterval(() => {
      if (!characterState.isMoving || Date.now() - startTime > timeout) {
        clearInterval(checkInterval);
        resolve();
      }
    }, 500);
  });
}

/**
 * Descoberta aleatória ao explorar
 */
async function discoverSomething(worldObjects) {
  const undiscovered = worldObjects.filter(o =>
    ['rock', 'flower'].includes(o.type) && !o.state.discovered
  );
  if (undiscovered.length > 0) {
    const target = undiscovered[Math.floor(Math.random() * undiscovered.length)];
    await memoryActions.addNode({
      kind: NODE_KINDS.WORLD_EVENT,
      label: `Descobriu: ${target.name}`,
      content: `Ao explorar, Charlie encontrou ${target.name} que não conhecia.`,
      metadata: { type: 'discovery', object: target.id, timestamp: Date.now() },
    });

    // Criar ideia baseada na descoberta
    await memoryActions.addNode({
      kind: NODE_KINDS.IDEA,
      label: target.name,
      content: `Descoberta durante exploração: ${target.name}. O que será isso?`,
      metadata: { discovered_from: target.id, timestamp: Date.now() },
    });
  }
}

// ============================================
// LOOP PRINCIPAL (chamado a cada ~30s)
// ============================================

/**
 * Executa um ciclo completo de decisão
 * Retorna objeto com ação escolhida, urgência, pensamento, etc.
 */
export async function runDecisionCycle(characterState, worldObjects, environment, callbacks) {
  // 1. Construir contexto
  const context = await buildDecisionContext(characterState, worldObjects, environment);

  // 2. Calcular urgências
  const urgencies = calculateAllUrgencies(context);

  // 3. Filtrar elegíveis
  const eligible = filterEligibleActions(urgencies, context);

  // 4. Escolher ação
  const choice = chooseAction(eligible);

  // 5. Registrar pensamento (formato obrigatório)
  const thoughtText = `Decidi ${choice.action}: ${ACTION_LABELS[choice.action] || choice.action} (urgencia ${choice.urgency}, ${eligible.length} elegiveis, ${ACTION_NAMES.length - eligible.length} inelegiveis)`;

  const thoughtId = await memoryActions.addNode({
    kind: NODE_KINDS.THOUGHT,
    label: ACTION_LABELS[choice.action] || choice.action,
    content: thoughtText,
    metadata: {
      action: choice.action,
      urgency: choice.urgency,
      eligibleCount: eligible.length,
      ineligibleCount: ACTION_NAMES.length - eligible.length,
      reason: choice.reason,
      allUrgencies: urgencies,
      timestamp: Date.now(),
    },
    status: 'source',
  });

  // 6. Registrar influências (quais memórias levaram à decisão)
  // Buscar nós relevantes recentes
  const recentNodes = await memoryActions.searchNodes?.(ACTION_LABELS[choice.action], { limit: 5 }) || [];
  for (const node of recentNodes) {
    if (node.id !== thoughtId) {
      await memoryActions.addInfluence(thoughtId, node.id, 0.5, `Relacionado a ${node.label}`);
    }
  }

  // 7. Executar ação
  const executionResult = await executeAction(choice.action, context, {
  ...callbacks,
  worldObjects,
  characterState,
});

  return {
    thoughtId,
    action: choice.action,
    urgency: choice.urgency,
    thoughtText,
    eligibleCount: eligible.length,
    ineligibleCount: ACTION_NAMES.length - eligible.length,
    allUrgencies: urgencies,
    execution: executionResult,
  };
}

// ============================================
// HELPERS PARA UI
// ============================================

/**
 * Formata urgências para exibição
 */
export function formatUrgenciesForUI(urgencies) {
  return Object.entries(urgencies)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([action, urgency]) => ({
      action,
      label: ACTION_LABELS[action] || action,
      urgency,
      barWidth: Math.min(100, urgency),
    }));
}

/**
 * Obtém descrição amigável de por que uma ação foi escolhida
 */
export function getDecisionReason(action, context, urgencies) {
  const reasons = [];

  if (context.needs.hunger > 70 && action === 'seek_food') {
    reasons.push(`fome alta (${context.needs.hunger})`);
  }
  if (context.time.isNight && context.needs.energy < 40 && action === 'sleep') {
    reasons.push(`noite + energia baixa (${context.needs.energy})`);
  }
  if (context.memory.openQuestions > 0 && ['research', 'explore', 'draw'].includes(action)) {
    reasons.push(`${context.memory.openQuestions} perguntas abertas`);
  }
  if (context.world.visitorOnline && ['come_to_user', 'socialize'].includes(action)) {
    reasons.push('visitante online');
  }
  if (context.characterState.lastAction === action) {
    reasons.push('repetição da ação anterior');
  }

  return reasons.length > 0 ? reasons.join(', ') : 'curiosidade/aleatório';
}

export default {
  ACTIONS,
  ACTION_NAMES,
  ACTION_LABELS,
  NEEDS_DECAY,
  THRESHOLDS,
  calculateUrgency,
  calculateAllUrgencies,
  isActionEligible,
  filterEligibleActions,
  chooseAction,
  buildDecisionContext,
  executeAction,
  runDecisionCycle,
  formatUrgenciesForUI,
  getDecisionReason,
};