/**
 * App.jsx — Componente principal completo
 * Integra: Mundo 3D, Personagem, Memória IndexedDB, Loop de Decisão,
 * 4 Agentes LLM (WebLLM), Pesquisa Wikipedia, Desenho Procedural
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { WorldScene, useEnvironmentSimulation, generateWorldObjects } from './world/World';
import { Character, CHARACTER_ACTIONS } from './character/Character';
import { INITIAL_ENVIRONMENT } from './world/environment';
import { useMemoryInit, useNodes, memoryActions, NODE_KINDS } from './memory/useMemory';
import { EnvironmentProvider, useEnvironment } from './world/EnvironmentContext';
import {
  runDecisionCycle,
  formatUrgenciesForUI,
  ACTION_LABELS,
} from './decision/decision';
import {
  initLLM,
  isLLMReady,
  onInitProgress,
  disposeLLM,
} from './llm/llm';
import {
  runAgentsCycle,
  getAgentStatusForUI,
  isSleepTime,
} from './agents/agents';
import {
  runResearchFlow,
  shouldResearchNow,
  processResearchQueue,
} from './search/search';
import {
  executeDrawing,
  prepareSVGForAnimation,
} from './draw/draw';
import { DrawingEasel } from './draw/DrawingDisplay';
import { Diary } from './ui/Diary';
import { Chat } from './ui/Chat';
import { useSpeechSynthesis } from './ui/useSpeech';
import './App.css';

// ============================================
// COMPONENTE 3D PRINCIPAL (dentro do Canvas)
// ============================================

function GameCanvas({
  worldObjects,
  onObjectInteract,
  characterPosition,
  characterTarget,
  isCharacterMoving,
  isCharacterSleeping,
  characterAction,
  lookAtTarget,
  onCharacterArrive,
  exhibitedDrawings,
  setEnvironment,
}) {
  // Rodar simulação do ambiente DENTRO do Canvas
  const { environment } = useEnvironmentSimulation(INITIAL_ENVIRONMENT, 1.0);
  
  // Sincronizar com context externo
  useEffect(() => {
    setEnvironment(environment);
  }, [environment, setEnvironment]);

  return (
    <>
      <WorldScene
        objects={worldObjects}
        environment={environment}
        onObjectInteract={onObjectInteract}
        characterPosition={characterPosition}
      />
      <Character
        position={characterPosition}
        targetPosition={characterTarget}
        isMoving={isCharacterMoving}
        isSleeping={isCharacterSleeping}
        lookAtTarget={lookAtTarget}
        onArrive={onCharacterArrive}
      />
      {/* Galeria de desenhos expostos */}
      {exhibitedDrawings.length > 0 && (
        <group name="drawing-gallery">
          {exhibitedDrawings.map((drawing, i) => {
            const angle = (i / Math.max(1, exhibitedDrawings.length - 1)) * Math.PI - Math.PI / 2;
            const radius = 10;
            const position = [
              Math.cos(angle) * radius,
              0,
              Math.sin(angle) * radius - 8,
            ];
            return (
              <DrawingEasel
                key={drawing.id}
                position={position}
                drawing={drawing}
              />
            );
          })}
        </group>
      )}
    </>
  );
}

// ============================================
// CARREGADORES DE MEMÓRIA
// ============================================

function ThoughtsLoader({ onThoughtsLoaded }) {
  const { nodes: thoughts, loading } = useNodes(NODE_KINDS.THOUGHT, { limit: 20 });

  useEffect(() => {
    if (!loading && thoughts.length > 0) {
      const formatted = thoughts.map(t => ({
        id: t.id,
        timestamp: t.created_at,
        action: t.metadata?.action || 'unknown',
        description: t.label,
        urgency: t.metadata?.urgency || 0,
        eligibleCount: t.metadata?.eligibleCount || 0,
        ineligibleCount: t.metadata?.ineligibleCount || 0,
        text: t.content,
      })).sort((a, b) => b.timestamp - a.timestamp);
      onThoughtsLoaded(formatted);
    }
  }, [thoughts, loading, onThoughtsLoaded]);

  return null;
}

function ActionLogLoader({ onLogLoaded }) {
  const { nodes: logs, loading } = useNodes(NODE_KINDS.WORLD_EVENT, { limit: 50 });

  useEffect(() => {
    if (!loading && logs.length > 0) {
      const formatted = logs.map(l => ({
        id: l.id,
        timestamp: l.created_at,
        type: l.metadata?.type || 'event',
        action: l.metadata?.action,
        target: l.metadata?.target,
        object: l.metadata?.object,
        interaction: l.metadata?.interaction,
        characterAction: l.metadata?.characterAction,
        text: l.content,
      })).sort((a, b) => b.timestamp - a.timestamp);
      onLogLoaded(formatted);
    }
  }, [logs, loading, onLogLoaded]);

  return null;
}

function DrawingsLoader({ onDrawingsLoaded }) {
  const { nodes: drawings, loading } = useNodes(NODE_KINDS.ARTIFACT, { limit: 20 });

  useEffect(() => {
    if (!loading && drawings.length > 0) {
      const formatted = drawings
        .filter(d => d.metadata?.drawing_id)
        .map(d => ({
          id: d.metadata.drawing_id || d.id,
          title: d.label,
          theme: d.metadata?.theme,
          motivation: d.metadata?.motivation,
          category: d.metadata?.category,
          strokes: d.metadata?.strokes,
          file: d.metadata?.file,
          exhibited: d.metadata?.exhibited || false,
          created_at: d.created_at,
        }))
        .sort((a, b) => b.created_at - a.timestamp);
      onDrawingsLoaded(formatted);
    }
  }, [drawings, loading, onDrawingsLoaded]);

  return null;
}

// ============================================
// PAINÉIS DE UI
// ============================================

function UrgencyPanel({ urgencies }) {
  const formatted = formatUrgenciesForUI(urgencies);
  if (formatted.length === 0) return null;

  return (
    <aside className="urgency-panel">
      <h3>📊 Urgências Atuais</h3>
      <div className="urgency-list">
        {formatted.slice(0, 8).map((u) => (
          <div key={u.action} className="urgency-item">
            <div className="urgency-header">
              <span className="urgency-label">{u.label}</span>
              <span className="urgency-value">{u.urgency}</span>
            </div>
            <div className="urgency-bar-bg">
              <div className="urgency-bar" style={{ width: `${u.barWidth}%` }}></div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}

function AgentStatusPanel({ agents }) {
  return (
    <aside className="agent-panel">
      <h3>🤖 Status dos Agentes</h3>
      <div className="agent-list">
        {Object.entries(agents).map(([key, agent]) => (
          <div key={key} className={`agent-item ${agent.status}`}>
            <span className="agent-emoji">{agent.emoji}</span>
            <span className="agent-name">{agent.name}</span>
            <span className={`agent-status ${agent.status}`}>
              {agent.status === 'running' ? '⚙️ Rodando' :
               agent.status === 'success' ? '✅ Ok' :
               agent.status === 'error' ? `❌ ${agent.error?.slice(0, 30)}` :
               agent.status === 'idle' ? '⏳ Aguardando' : agent.status}
            </span>
            <span className="agent-last-run">
              {agent.lastRun ? new Date(agent.lastRun).toLocaleTimeString('pt-BR') : 'Nunca'}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}

function ResearchPanel({ onResearch }) {
  return (
    <aside className="research-panel">
      <h3>🔬 Pesquisa Autônoma</h3>
      <button onClick={onResearch} className="research-btn">
        🔍 Fazer Pesquisa Agora
      </button>
      <p className="research-hint">
        Charlie pesquisa na Wikipedia sozinho e cria pergunta própria
      </p>
    </aside>
  );
}

function DrawingPanel({ onDraw, exhibitedCount }) {
  return (
    <aside className="drawing-panel">
      <h3>🎨 Desenhos</h3>
      <button onClick={onDraw} className="draw-btn">
        ✏️ Desenhar Agora
      </button>
      <p className="draw-hint">
        {exhibitedCount} expostos no cavalete
      </p>
    </aside>
  );
}

// ============================================
// APP PRINCIPAL
// ============================================

function App() {
  // ===== INICIALIZAÇÃO =====
  const { ready: memoryReady, error: memoryError } = useMemoryInit();
  const [llmProgress, setLlmProgress] = useState({ progress: 0, text: 'Iniciando...' });
  const [llmReady, setLlmReady] = useState(false);
  const llmProgressCleanup = useRef(null);

  // Mundo
  const [worldObjects, setWorldObjects] = useState(() => generateWorldObjects());
  const { environment, setEnvironment } = useEnvironment();

  // Personagem
  const [characterPosition, setCharacterPosition] = useState([0, 0, 0]);
  const [characterTarget, setCharacterTarget] = useState(null);
  const [isCharacterMoving, setIsCharacterMoving] = useState(false);
  const [isCharacterSleeping, setIsCharacterSleeping] = useState(false);
  const [characterAction, setCharacterAction] = useState('idle');
  const [lookAtTarget, setLookAtTarget] = useState(null);

  // Estado do ciclo de decisão
  const [lastDecision, setLastDecision] = useState(null);
  const [currentUrgencies, setCurrentUrgencies] = useState({});
  const [decisionInProgress, setDecisionInProgress] = useState(false);

  // Agentes
  const [agentStatus, setAgentStatus] = useState({});

  // UI State
  const [selectedObject, setSelectedObject] = useState(null);
  const [showDiary, setShowDiary] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showUrgencies, setShowUrgencies] = useState(false);
  const [showAgents, setShowAgents] = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [showDrawing, setShowDrawing] = useState(false);
  const [gameTime, setGameTime] = useState(0);
  const [thoughts, setThoughts] = useState([]);
  const [actionLog, setActionLog] = useState([]);
  const [exhibitedDrawings, setExhibitedDrawings] = useState([]);

  // Refs
  const actionLogRef = useRef(actionLog);
  actionLogRef.current = actionLog;

  const thoughtsRef = useRef(thoughts);
  thoughtsRef.current = thoughts;

  const characterStateRef = useRef({
    position: characterPosition,
    isMoving: isCharacterMoving,
    isSleeping: isCharacterSleeping,
    currentAction: characterAction,
    lastAction: 'idle',
    lastActionTime: 0,
    actionStreak: { action: null, count: 0 },
  });

  useEffect(() => {
    characterStateRef.current = {
      position: characterPosition,
      isMoving: isCharacterMoving,
      isSleeping: isCharacterSleeping,
      currentAction: characterAction,
      lastAction: characterStateRef.current.lastAction,
      lastActionTime: characterStateRef.current.lastActionTime,
      actionStreak: characterStateRef.current.actionStreak,
    };
  }, [characterPosition, isCharacterMoving, isCharacterSleeping, characterAction]);

  const decisionCallbacks = useRef({
    setWorldObjects,
    moveCharacterTo,
    setCharacterTarget,
    setIsCharacterMoving,
    setCharacterAction,
    setLookAtTarget,
    setIsCharacterSleeping,
  });
  decisionCallbacks.current = {
    setWorldObjects,
    moveCharacterTo,
    setCharacterTarget,
    setIsCharacterMoving,
    setCharacterAction,
    setLookAtTarget,
    setIsCharacterSleeping,
  };

  // ===== INICIALIZAR WEMLLM =====
  useEffect(() => {
    if (!memoryReady) return;

    llmProgressCleanup.current = onInitProgress(setLlmProgress);

    initLLM()
      .then(() => {
        setLlmReady(true);
        console.log('[App] WebLLM pronto!');
      })
      .catch(err => {
        console.error('[App] Erro ao inicializar WebLLM:', err);
        setLlmProgress({ progress: 0, text: `Erro: ${err.message}` });
      });

    return () => {
      if (llmProgressCleanup.current) llmProgressCleanup.current();
    };
  }, [memoryReady]);

  // ===== CICLO DOS AGENTES (a cada 60s) =====
  const agentsIntervalRef = useRef(null);

  useEffect(() => {
    if (!memoryReady || !llmReady) return;

    agentsIntervalRef.current = setInterval(async () => {
      try {
        // Atualizar status dos agentes
        setAgentStatus(getAgentStatusForUI());

        // Rodar ciclo dos agentes
        const results = await runAgentsCycle(environment);
        console.log('[Agents Cycle] Resultados:', results);

        // Atualizar status após ciclo
        setAgentStatus(getAgentStatusForUI());

        // Se agente curiosidade criou pergunta, disparar raciocínio
        if (results.curiosity?.questionId) {
          // Raciocínio já roda no batch
        }
      } catch (err) {
        console.error('[Agents Cycle] Erro:', err);
      }
    }, 60000); // A cada minuto

    // Primeira execução após 10s
    const initialTimeout = setTimeout(async () => {
      try {
        setAgentStatus(getAgentStatusForUI());
        await runAgentsCycle(environment);
        setAgentStatus(getAgentStatusForUI());
      } catch (err) {
        console.error('[Agents Initial] Erro:', err);
      }
    }, 10000);

    return () => {
      clearInterval(agentsIntervalRef.current);
      clearTimeout(initialTimeout);
    };
  }, [memoryReady, llmReady, environment]);

  // ===== LOOP DE DECISÃO (30s) =====
  const decisionIntervalRef = useRef(null);

  useEffect(() => {
    if (!memoryReady) return;

    decisionIntervalRef.current = setInterval(() => {
      runDecisionCycleNow();
    }, 30000);

    const initialTimeout = setTimeout(() => {
      runDecisionCycleNow();
    }, 5000);

    return () => {
      clearInterval(decisionIntervalRef.current);
      clearTimeout(initialTimeout);
    };
  }, [memoryReady]);

  // ===== PESQUISA AUTÔNOMA (verificar a cada ciclo) =====
  const researchIntervalRef = useRef(null);

  useEffect(() => {
    if (!memoryReady || !llmReady) return;

    researchIntervalRef.current = setInterval(async () => {
      try {
        const charState = await memoryActions.getCharacterState?.() || {};
        const should = await shouldResearchNow(
          { isSleeping: isCharacterSleeping, ...charState },
          environment
        );

        if (should) {
          console.log('[Research] Iniciando pesquisa autônoma...');
          await runResearchFlow();
          // Atualizar desenhos carregados
        }
      } catch (err) {
        console.error('[Research] Erro:', err);
      }
    }, 120000); // A cada 2 minutos

    return () => clearInterval(researchIntervalRef.current);
  }, [memoryReady, llmReady, environment, isCharacterSleeping]);

  // ===== EXECUTAR CICLO DE DECISÃO =====
  const runDecisionCycleNow = useCallback(async () => {
    if (decisionInProgress) return;
    setDecisionInProgress(true);

    try {
      const result = await runDecisionCycle(
        characterStateRef.current,
        worldObjects,
        environment,
        decisionCallbacks.current
      );

      setLastDecision(result);
      setCurrentUrgencies(result.allUrgencies || {});
      setThoughts((prev) => [{
        id: result.thoughtId,
        timestamp: Date.now(),
        action: result.action,
        description: ACTION_LABELS[result.action] || result.action,
        urgency: result.urgency,
        eligibleCount: result.eligibleCount,
        ineligibleCount: result.ineligibleCount,
        text: result.thoughtText,
      }, ...prev].slice(0, 20));

      setActionLog((prev) => [{
        id: `log_${Date.now()}`,
        timestamp: Date.now(),
        type: 'decision',
        action: result.action,
        urgency: result.urgency,
        thought: result.thoughtText,
      }, ...prev].slice(0, 50));

    } catch (err) {
      console.error('[Decision] Erro:', err);
    } finally {
      setDecisionInProgress(false);
    }
  }, [worldObjects, environment, decisionInProgress]);

  // ===== FORÇAR DECISÃO =====
  const forceDecision = useCallback(() => {
    runDecisionCycleNow();
  }, [runDecisionCycleNow]);

  // ===== PESQUISA MANUAL =====
  const forceResearch = useCallback(async () => {
    try {
      const result = await runResearchFlow();
      console.log('[Research Manual] Resultado:', result);
      // Disparar desenho se ideia pronta
      if (result.nodesCreated?.idea) {
        setTimeout(() => forceDraw(result.nodesCreated.idea), 2000);
      }
    } catch (err) {
      console.error('[Research Manual] Erro:', err);
    }
  }, []);

  // ===== DESENHO MANUAL =====
  const forceDraw = useCallback(async (sourceNodeId = null) => {
    try {
      // Buscar última ideia/pergunta pronta para desenho
      let inspiration = 'Curiosidade aleatória';
      let context = '';
      let nodeId = sourceNodeId;

      if (!nodeId) {
        const ideas = await memoryActions.getNodesByKind?.(NODE_KINDS.IDEA, { limit: 10 }) || [];
        const readyIdeas = ideas.filter(i => i.metadata?.ready_for_drawing && !i.metadata?.has_drawing);
        if (readyIdeas.length > 0) {
          const idea = readyIdeas[0];
          inspiration = idea.label;
          context = idea.content;
          nodeId = idea.id;
        }
      } else {
        const sourceNode = await memoryActions.getNodeById?.(nodeId);
        if (sourceNode) {
          inspiration = sourceNode.label;
          context = sourceNode.content;
        }
      }

      const result = await executeDrawing(inspiration, context, nodeId);
      console.log('[Draw Manual] Resultado:', result);

      // Se desenho criado, adicionar à galeria exibida
      if (result.drawingId && result.file) {
        const drawingData = {
          id: result.drawingId,
          title: result.title,
          theme: result.theme,
          motivation: result.motivation,
          category: result.category,
          strokes: result.strokes,
          file: result.file,
          exhibited: true,
          created_at: result.created_at,
        };

        setExhibitedDrawings(prev => [drawingData, ...prev].slice(0, 6));

        // Marcar como exibido no banco
        await memoryActions.db?.nodes?.update(result.drawingId, {
          metadata: { ...result.intention, exhibited: true, exhibited_at: Date.now() }
        }).catch(() => {});
      }
    } catch (err) {
      console.error('[Draw Manual] Erro:', err);
    }
  }, []);

  // ===== INTERAÇÃO COM OBJETOS =====
  const handleObjectInteract = useCallback(async (objectId, interaction) => {
    const obj = worldObjects.find((o) => o.id === objectId);
    if (!obj) return;

    setSelectedObject({ ...obj, lastInteraction: interaction });

    const logEntry = {
      type: 'interaction',
      object: obj.name,
      interaction,
      characterAction,
      timestamp: Date.now(),
    };

    await memoryActions.addNode({
      kind: NODE_KINDS.WORLD_EVENT,
      label: `Interação: ${obj.name} (${interaction})`,
      content: `Charlie interagiu com ${obj.name} via ${interaction} enquanto ${CHARACTER_ACTIONS[characterAction]?.name || characterAction}.`,
      metadata: { ...logEntry, type: 'interaction' },
    });

    setActionLog((prev) => [{
      id: `log_${Date.now()}`,
      ...logEntry,
    }, ...prev].slice(0, 50));
  }, [worldObjects, characterAction]);

  // ===== MOVIMENTO =====
  const moveCharacterTo = useCallback((targetPos, action = 'go_to') => {
    setCharacterTarget(targetPos);
    setIsCharacterMoving(true);
    setCharacterAction(action);

    const logEntry = {
      id: `log_${Date.now()}`,
      timestamp: Date.now(),
      type: 'movement',
      action,
      target: targetPos,
    };
    setActionLog((prev) => [logEntry, ...prev].slice(0, 50));
  }, []);

  const handleCharacterArrive = useCallback(async () => {
    const arrivedAction = characterAction;
    setIsCharacterMoving(false);
    setCharacterAction('idle');

    await memoryActions.addNode({
      kind: NODE_KINDS.WORLD_EVENT,
      label: `Chegou ao destino (${arrivedAction})`,
      content: `Charlie completou a ação ${arrivedAction} e chegou ao destino.`,
      metadata: { type: 'arrival', action: arrivedAction },
    });

    setActionLog((prev) => [{
      id: `log_${Date.now()}`,
      timestamp: Date.now(),
      type: 'arrival',
      action: arrivedAction,
    }, ...prev].slice(0, 50));
  }, [characterAction]);

  // ===== TEMPO =====
  useEffect(() => {
    const interval = setInterval(() => setGameTime(p => p + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // ===== CARREGAR DESENHOS EXIBIDOS =====
  useEffect(() => {
    const loadExhibited = async () => {
      const drawings = await memoryActions.getNodesByKind?.(NODE_KINDS.ARTIFACT, { limit: 20 }) || [];
      const exhibited = drawings
        .filter(d => d.metadata?.exhibited && d.metadata?.file)
        .map(d => ({
          id: d.metadata.drawing_id || d.id,
          title: d.label,
          theme: d.metadata.theme,
          motivation: d.metadata.motivation,
          category: d.metadata.category,
          strokes: d.metadata.strokes,
          file: d.metadata.file,
          exhibited: true,
          created_at: d.created_at,
        }))
        .slice(0, 6);
      setExhibitedDrawings(exhibited);
    };
    if (memoryReady) loadExhibited();
  }, [memoryReady]);

  // ===== RENDER =====
  if (!memoryReady) {
    return (
      <div className="app loading">
        <div className="loading-screen">
          <div className="loading-spinner"></div>
          <p>Carregando memória da capivara... 🦙</p>
          {memoryError && <p className="error">Erro: {memoryError.message}</p>}
        </div>
      </div>
    );
  }

  if (!llmReady) {
    return (
      <div className="app loading">
        <div className="loading-screen">
          <div className="loading-spinner"></div>
          <p>Carregando modelo de IA (WebLLM)... 🧠</p>
          <div className="llm-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${llmProgress.progress}%` }}></div>
            </div>
            <p className="progress-text">{llmProgress.text}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Carregadores de memória */}
      <ThoughtsLoader onThoughtsLoaded={setThoughts} />
      <ActionLogLoader onLogLoaded={setActionLog} />

      <EnvironmentProvider>
        <div className="game-container">
          <Canvas
            camera={{ position: [0, 15, 20], fov: 60 }}
            shadows
            gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
            style={{ width: '100%', height: '100%', outline: 'none' }}
          >
            <GameCanvas
              worldObjects={worldObjects}
              onObjectInteract={handleObjectInteract}
              characterPosition={characterPosition}
              characterTarget={characterTarget}
              isCharacterMoving={isCharacterMoving}
              isCharacterSleeping={isCharacterSleeping}
              characterAction={characterAction}
              lookAtTarget={lookAtTarget}
              onCharacterArrive={handleCharacterArrive}
              exhibitedDrawings={exhibitedDrawings}
              setEnvironment={setEnvironment}
            />
          </Canvas>
        </div>
      </EnvironmentProvider>

      {/* UI Overlay */}
      <div className="ui-overlay">
        {/* Header */}
        <header className="game-header">
          <div className="env-info">
            <span className="season">🌱 {environment.season}</span>
            <span className="time">
              {String(Math.floor(environment.hour)).padStart(2, '0')}:{String(Math.floor((environment.hour % 1) * 60)).padStart(2, '0')} {environment.period}
            </span>
            <span className="light">☀️ {Math.round(environment.light * 100)}%</span>
            <span className="temp">🌡️ {environment.temperature}°C</span>
            {environment.rain && <span className="rain">🌧️ Chuva</span>}
            {isSleepTime(environment) && <span className="sleep-time">🌙 Hora do Sono</span>}
          </div>
          <div className="character-status">
            <span className={`action-badge ${isCharacterMoving ? 'moving' : ''}`}>
              {CHARACTER_ACTIONS[characterAction]?.name || characterAction}
            </span>
            {isCharacterSleeping && <span className="sleeping">😴 Dormindo</span>}
            {decisionInProgress && <span className="thinking">🤔 Pensando...</span>}
            {llmReady && <span className="llm-ready">🧠 IA Pronta</span>}
          </div>
        </header>

        {/* Painéis laterais */}
        <div className="side-panels">
          <aside className="thoughts-panel">
            <h3>💭 Pensamentos Recentes</h3>
            <div className="thoughts-list">
              {thoughts.slice(0, 5).map((thought) => (
                <div key={thought.id} className="thought-item">
                  <span className="thought-urgency">Urg: {thought.urgency}</span>
                  <span className="thought-text">{thought.text}</span>
                  <span className="thought-time">
                    {new Date(thought.timestamp).toLocaleTimeString('pt-BR')}
                  </span>
                </div>
              ))}
              {thoughts.length === 0 && (
                <div className="empty-state">Aguardando primeiro pensamento... (nada é inventado)</div>
              )}
            </div>
          </aside>

          {showUrgencies && <UrgencyPanel urgencies={currentUrgencies} />}
          {showAgents && <AgentStatusPanel agents={agentStatus} />}
          {showResearch && <ResearchPanel onResearch={forceResearch} />}
          {showDrawing && <DrawingPanel onDraw={forceDraw} exhibitedCount={exhibitedDrawings.length} />}
        </div>

        {/* Log de ações */}
        <footer className="action-log-panel">
          <h3>📋 Diário de Ações</h3>
          <div className="action-log">
            {actionLog.slice(0, 10).map((log) => (
              <div key={log.id} className={`log-entry ${log.type}`}>
                <span className="log-time">{new Date(log.timestamp).toLocaleTimeString('pt-BR')}</span>
                <span className="log-action">
                  {log.type === 'interaction'
                    ? `Interagiu com ${log.object} (${log.interaction})`
                    : log.type === 'movement'
                    ? `Começou a ${log.action} para [${log.target[0].toFixed(1)}, ${log.target[2].toFixed(1)}]`
                    : log.type === 'arrival'
                    ? `Chegou ao destino (${log.action})`
                    : log.type === 'decision'
                    ? `Decisão: ${log.thought}`
                    : log.action
                  }
                </span>
              </div>
            ))}
            {actionLog.length === 0 && (
              <div className="empty-state">Nenhum registro ainda. (nada é inventado)</div>
            )}
          </div>
        </footer>

        {/* Objeto selecionado */}
        {selectedObject && (
          <div className="object-inspect-panel">
            <h3>🔍 {selectedObject.name}</h3>
            <p>Tipo: {selectedObject.type}</p>
            <p>Interações: {selectedObject.interactions.join(', ')}</p>
            <p>Estado: {JSON.stringify(selectedObject.state)}</p>
            {selectedObject.lastInteraction && (
              <p className="last-interaction">Última: {selectedObject.lastInteraction}</p>
            )}
            <button onClick={() => setSelectedObject(null)}>Fechar</button>
          </div>
        )}

        {/* Controles */}
        <div className="controls">
          <button onClick={() => setShowDiary(!showDiary)}>📖 Diário Completo</button>
          <button onClick={() => setShowChat(!showChat)}>💬 Chat</button>
          <button onClick={() => setShowUrgencies(!showUrgencies)}>
            {showUrgencies ? '📊 Ocultar Urgências' : '📊 Mostrar Urgências'}
          </button>
          <button onClick={() => setShowAgents(!showAgents)}>
            {showAgents ? '🤖 Ocultar Agentes' : '🤖 Mostrar Agentes'}
          </button>
          <button onClick={() => setShowResearch(!showResearch)}>
            {showResearch ? '🔬 Ocultar Pesquisa' : '🔬 Mostrar Pesquisa'}
          </button>
          <button onClick={() => setShowDrawing(!showDrawing)}>
            {showDrawing ? '🎨 Ocultar Desenho' : '🎨 Mostrar Desenho'}
          </button>
          <button onClick={forceDecision}>⚡ Forçar Decisão</button>
        </div>
      </div>

      {/* Diário Completo */}
      {showDiary && (
        <Diary 
          onClose={() => setShowDiary(false)} 
          agentStatus={agentStatus}
        />
      )}

      {/* Chat com Charlie */}
      {showChat && (
        <Chat 
          isOpen={showChat}
          onClose={() => setShowChat(false)}
          isOwner={false} // TODO: detectar se dono está jogando
          characterState={characterStateRef.current}
          environment={environment}
        />
      )}

      {/* Última decisão toast */}
      {lastDecision && (
        <div className="last-decision-toast">
          <strong>Última decisão:</strong> {lastDecision.thoughtText}
        </div>
      )}
    </div>
  );
}

export default App;