/**
 * Diary.jsx — Diário Público Completo (Prova de Vida)
 * Pensamentos, Log de ações, Grafo visualizável, Investigações, Desenhos, Estatísticas
 * Estados vazios honestos: "Nenhum registro. (nada é inventado)"
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNodes, useFullGraph, useMemoryStats } from '../memory/useMemory';
import { MemoryGraph } from './MemoryGraph';
import { NODE_KINDS } from '../memory/useMemory';
import { formatUrgenciesForUI, ACTION_LABELS } from '../decision/decision';

const TABS = [
  { id: 'thoughts', label: '💭 Pensamentos', icon: '💭' },
  { id: 'actions', label: '📋 Ações', icon: '📋' },
  { id: 'graph', label: '🧠 Grafo', icon: '🧠' },
  { id: 'investigations', label: '🔬 Investigações', icon: '🔬' },
  { id: 'drawings', label: '🎨 Desenhos', icon: '🎨' },
  { id: 'stats', label: '📊 Estatísticas', icon: '📊' },
  { id: 'agents', label: '🤖 Agentes', icon: '🤖' },
];

export function Diary({ onClose, agentStatus = {} }) {
  const [activeTab, setActiveTab] = useState('thoughts');
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeDetail, setNodeDetail] = useState(null);
  const [highlightNodes, setHighlightNodes] = useState([]);

  // Carregar dados da memória
  const { nodes: thoughts, loading: thoughtsLoading } = useNodes(NODE_KINDS.THOUGHT, { limit: 100 });
  const { nodes: actions, loading: actionsLoading } = useNodes(NODE_KINDS.WORLD_EVENT, { limit: 200 });
  const { nodes: questions, loading: questionsLoading } = useNodes(NODE_KINDS.QUESTION, { limit: 100 });
  const { nodes: ideas, loading: ideasLoading } = useNodes(NODE_KINDS.IDEA, { limit: 100 });
  const { nodes: hypotheses, loading: hypothesesLoading } = useNodes(NODE_KINDS.HYPOTHESIS, { limit: 100 });
  const { nodes: facts, loading: factsLoading } = useNodes(NODE_KINDS.FACT, { limit: 100 });
  const { nodes: artifacts, loading: artifactsLoading } = useNodes(NODE_KINDS.ARTIFACT, { limit: 50 });

  const { graph, loading: graphLoading } = useFullGraph(500);
  const { stats, loading: statsLoading } = useMemoryStats();

  // Processar pensamentos para exibição
  const formattedThoughts = thoughts.map(t => ({
    id: t.id,
    timestamp: t.created_at,
    action: t.metadata?.action || 'unknown',
    description: t.label,
    urgency: t.metadata?.urgency || 0,
    eligibleCount: t.metadata?.eligibleCount || 0,
    ineligibleCount: t.metadata?.ineligibleCount || 0,
    text: t.content,
    reason: t.metadata?.reason,
    allUrgencies: t.metadata?.allUrgencies,
  })).sort((a, b) => b.timestamp - a.timestamp);

  // Processar ações para exibição
  const formattedActions = actions.map(a => ({
    id: a.id,
    timestamp: a.created_at,
    type: a.metadata?.type || 'event',
    action: a.metadata?.action,
    target: a.metadata?.target,
    object: a.metadata?.object,
    interaction: a.metadata?.interaction,
    characterAction: a.metadata?.characterAction,
    text: a.content,
    phase: a.metadata?.phase,
  })).sort((a, b) => b.timestamp - a.timestamp);

  // Investigaciones: agrupar por tema (ideas + questions + hypotheses + facts)
  const investigations = ideas.map(idea => {
    const relatedQuestions = questions.filter(q => q.metadata?.theme === idea.label);
    const relatedHypotheses = hypotheses.filter(h => h.metadata?.theme === idea.label || h.metadata?.base_fatos?.includes(idea.id));
    const relatedFacts = facts.filter(f => f.metadata?.base?.includes(idea.id));
    const relatedArtifacts = artifacts.filter(art => art.metadata?.source_node === idea.id || art.metadata?.theme === idea.label);

    return {
      theme: idea.label,
      idea,
      questions: relatedQuestions,
      hypotheses: relatedHypotheses,
      facts: relatedFacts,
      artifacts: relatedArtifacts,
      timeline: [
        { time: idea.created_at, type: 'idea', label: 'Ideia criada', content: idea.content },
        ...relatedQuestions.map(q => ({ time: q.created_at, type: 'question', label: 'Pergunta', content: q.content })),
        ...relatedHypotheses.map(h => ({ time: h.created_at, type: 'hypothesis', label: 'Hipótese', content: h.content })),
        ...relatedFacts.map(f => ({ time: f.created_at, type: 'fact', label: 'Fato verificado', content: f.content })),
        ...relatedArtifacts.map(a => ({ time: a.created_at, type: 'artifact', label: 'Desenho', content: a.label })),
      ].sort((a, b) => a.time - b.time),
    };
  }).filter(inv => inv.timeline.length > 1);

  // Desenhos para galeria
  const formattedDrawings = artifacts
    .filter(a => a.metadata?.file)
    .map(a => ({
      id: a.metadata?.drawing_id || a.id,
      title: a.label,
      theme: a.metadata?.theme,
      motivation: a.metadata?.motivation,
      category: a.metadata?.category,
      strokes: a.metadata?.strokes,
      file: a.metadata?.file,
      exhibited: a.metadata?.exhibited || false,
      created_at: a.created_at,
      svg: a.metadata?.file,
    }))
    .sort((a, b) => b.created_at - a.created_at);

  // Handler para clique no nó do grafo
  const handleNodeClick = useCallback((nodeId) => {
    setSelectedNodeId(nodeId);
    // Buscar detalhes completos
    const allNodes = [...thoughts, ...actions, ...questions, ...ideas, ...hypotheses, ...facts, ...artifacts];
    const node = allNodes.find(n => n.id === nodeId);
    if (node) {
      setNodeDetail(node);
      // Highlight conexões
      const connected = graph.edges
        .filter(e => e.from_id === nodeId || e.to_id === nodeId)
        .flatMap(e => [e.from_id, e.to_id]);
      setHighlightNodes([...new Set(connected)]);
    }
  }, [thoughts, actions, questions, ideas, hypotheses, facts, artifacts, graph.edges]);

  const closeDetail = useCallback(() => {
    setSelectedNodeId(null);
    setNodeDetail(null);
    setHighlightNodes([]);
  }, []);

  // ===== RENDER =====
  const loading = thoughtsLoading || actionsLoading || questionsLoading || ideasLoading || 
                  hypothesesLoading || factsLoading || artifactsLoading || graphLoading || statsLoading;

  if (loading) {
    return (
      <div className="diary-modal" onClick={onClose}>
        <div className="modal-content large" onClick={e => e.stopPropagation()}>
          <div className="diary-header">
            <h2>📖 Diário Público de Charlie</h2>
            <button onClick={onClose} className="close-btn">✕</button>
          </div>
          <div className="loading-center">Carregando memórias... 🦙</div>
        </div>
      </div>
    );
  }

  return (
    <div className="diary-modal" onClick={onClose}>
      <div className="modal-content large diary-content" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="diary-header">
          <h2>📖 Diário Público de Charlie — Prova de Vida</h2>
          <p className="diary-subtitle">
            Todos os dados são reais. Estados vazios mostram "(nada é inventado)".
            <br/>Última atualização: {new Date().toLocaleString('pt-BR')}
          </p>
          <button onClick={onClose} className="close-btn" aria-label="Fechar diário">✕</button>
        </div>

        {/* Tabs */}
        <div className="diary-tabs">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`diary-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="diary-tab-content">
          {activeTab === 'thoughts' && (
            <ThoughtsTab thoughts={formattedThoughts} onNodeClick={handleNodeClick} />
          )}
          {activeTab === 'actions' && (
            <ActionsTab actions={formattedActions} onNodeClick={handleNodeClick} />
          )}
          {activeTab === 'graph' && (
            <GraphTab 
              nodes={graph.nodes} 
              edges={graph.edges} 
              onNodeClick={handleNodeClick}
              selectedNodeId={selectedNodeId}
              highlightNodeIds={highlightNodes}
            />
          )}
          {activeTab === 'investigations' && (
            <InvestigationsTab investigations={investigations} onNodeClick={handleNodeClick} />
          )}
          {activeTab === 'drawings' && (
            <DrawingsTab drawings={formattedDrawings} onNodeClick={handleNodeClick} />
          )}
          {activeTab === 'stats' && (
            <StatsTab stats={stats} />
          )}
          {activeTab === 'agents' && (
            <AgentsTab agentStatus={agentStatus} />
          )}
        </div>

        {/* Node Detail Panel */}
        {nodeDetail && (
          <NodeDetailPanel 
            node={nodeDetail} 
            onClose={closeDetail}
            allNodes={[...thoughts, ...actions, ...questions, ...ideas, ...hypotheses, ...facts, ...artifacts]}
          />
        )}
      </div>
    </div>
  );
}

// ============================================
// SUB-COMPONENTES DE ABA
// ============================================

function ThoughtsTab({ thoughts, onNodeClick }) {
  if (thoughts.length === 0) {
    return (
      <div className="empty-state-large">
        <p>💭 Nenhum pensamento registrado ainda.</p>
        <p className="honest">(nada é inventado — Charlie pensa a cada ~30s)</p>
      </div>
    );
  }

  return (
    <div className="thoughts-list-full">
      {thoughts.map(thought => (
        <div key={thought.id} className="thought-card" onClick={() => onNodeClick(thought.id)}>
          <div className="thought-header">
            <span className="thought-action">{ACTION_LABELS[thought.action] || thought.action}</span>
            <span className="thought-urgency">Urg: {thought.urgency}</span>
            <span className="thought-time">{new Date(thought.timestamp).toLocaleString('pt-BR')}</span>
          </div>
          <div className="thought-text">{thought.text}</div>
          {thought.reason && <div className="thought-reason">Razão: {thought.reason}</div>}
          {thought.eligibleCount !== undefined && (
            <div className="thought-meta">
              {thought.eligibleCount} elegíveis, {thought.ineligibleCount} inelegíveis
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ActionsTab({ actions, onNodeClick }) {
  if (actions.length === 0) {
    return (
      <div className="empty-state-large">
        <p>📋 Nenhuma ação registrada ainda.</p>
        <p className="honest">(nada é inventado)</p>
      </div>
    );
  }

  return (
    <div className="actions-list-full">
      {actions.map(action => (
        <div key={action.id} className={`action-card ${action.type}`} onClick={() => onNodeClick(action.id)}>
          <div className="action-header">
            <span className="action-type-badge">{action.type}</span>
            <span className="action-time">{new Date(action.timestamp).toLocaleString('pt-BR')}</span>
          </div>
          <div className="action-text">
            {action.type === 'decision' 
              ? action.text 
              : action.type === 'interaction'
              ? `Interagiu com ${action.object} (${action.interaction})`
              : action.type === 'movement'
              ? `Moveu-se para ${action.action} [${action.target?.[0]?.toFixed(1)}, ${action.target?.[2]?.toFixed(1)}]`
              : action.type === 'arrival'
              ? `Chegou ao destino (${action.action})`
              : action.text}
          </div>
          {action.phase && <div className="action-phase">Fase: {action.phase}</div>}
        </div>
      ))}
    </div>
  );
}

function GraphTab({ nodes, edges, onNodeClick, selectedNodeId, highlightNodeIds }) {
  return (
    <div className="graph-tab">
      <MemoryGraph
        nodes={nodes}
        edges={edges}
        onNodeClick={onNodeClick}
        selectedNodeId={selectedNodeId}
        highlightNodeIds={highlightNodeIds}
        width={900}
        height={600}
      />
      <p className="graph-hint">
        Clique nos nós para ver detalhes. Arraste para mover. Scroll para zoom.
        Nós coloridos por tipo: 💡 Ideias, 🌍 Eventos, 💭 Pensamentos, 🎨 Desenhos, ❓ Perguntas, 🔮 Hipóteses, ✅ Fatos.
      </p>
    </div>
  );
}

function InvestigationsTab({ investigations, onNodeClick }) {
  if (investigations.length === 0) {
    return (
      <div className="empty-state-large">
        <p>🔬 Nenhuma investigação completa ainda.</p>
        <p className="honest">(nada é inventado — investigações surgem quando Charlie pesquisa e conecta ideias)</p>
      </div>
    );
  }

  return (
    <div className="investigations-list">
      {investigations.map((inv, i) => (
        <div key={i} className="investigation-card">
          <div className="investigation-header">
            <h4>🔬 {inv.theme}</h4>
            <span className="inv-count">{inv.timeline.length} eventos</span>
          </div>
          <div className="investigation-timeline">
            {inv.timeline.map((event, idx) => (
              <div key={idx} className={`timeline-event ${event.type}`} onClick={() => onNodeClick?.(event.id)}>
                <div className="timeline-marker"></div>
                <div className="timeline-content">
                  <div className="timeline-label">{event.label}</div>
                  <div className="timeline-time">{new Date(event.time).toLocaleString('pt-BR')}</div>
                  <div className="timeline-content-text">{event.content?.slice(0, 200)}...</div>
                </div>
              </div>
            ))}
          </div>
          {inv.artifacts.length > 0 && (
            <div className="investigation-artifacts">
              <strong>🎨 Desenhos relacionados:</strong>
              <div className="artifact-mini-list">
                {inv.artifacts.map(a => (
                  <span key={a.id} className="artifact-mini">{a.label}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function DrawingsTab({ drawings, onNodeClick }) {
  if (drawings.length === 0) {
    return (
      <div className="empty-state-large">
        <p>🎨 Nenhum desenho criado ainda.</p>
        <p className="honest">(nada é inventado — desenhos surgem após pesquisas)</p>
      </div>
    );
  }

  return (
    <div className="drawings-gallery">
      {drawings.map(drawing => (
        <div key={drawing.id} className="drawing-card" onClick={() => onNodeClick(drawing.id)}>
          <div className="drawing-preview" dangerouslySetInnerHTML={{ __html: drawing.svg }} />
          <div className="drawing-info">
            <h4>{drawing.title}</h4>
            <p className="drawing-motivation">"{drawing.motivation}"</p>
            <div className="drawing-meta">
              <span>{drawing.category}</span>
              <span>{drawing.strokes} traços</span>
              <span>{new Date(drawing.created_at).toLocaleDateString('pt-BR')}</span>
              {drawing.exhibited && <span className="exhibited-badge">🖼️ Exposto</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function StatsTab({ stats }) {
  if (!stats) return <div className="empty-state-large">Carregando estatísticas...</div>;

  return (
    <div className="stats-grid">
      <StatCard label="Total de Nós" value={stats.nodes} icon="🧠" />
      <StatCard label="Total de Arestas" value={stats.edges} icon="🔗" />
      <StatCard label="Influências" value={stats.influences} icon="🧭" />
      <StatCard label="Execuções Agentes" value={stats.runs} icon="⚙️" />
      <StatCard label="Desenhos" value={stats.drawings} icon="🎨" />
      
      <div className="stats-detail">
        <h4>Nós por Tipo</h4>
        <table className="stats-table">
          <thead>
            <tr><th>Tipo</th><th>Quantidade</th></tr>
          </thead>
          <tbody>
            {Object.entries(stats.nodesByKind || {}).map(([kind, count]) => (
              <tr key={kind}>
                <td><span className="kind-badge" style={{ background: `var(--kind-${kind})` }}>{kind}</span></td>
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

function AgentsTab({ agentStatus }) {
  const agents = [
    { key: 'curiosity', name: 'Curiosidade', emoji: '🔍', desc: 'Gera perguntas genuínas' },
    { key: 'reasoning', name: 'Raciocínio', emoji: '🧠', desc: 'Resolve perguntas, separa fato/hipótese' },
    { key: 'sleep', name: 'Sono', emoji: '😴', desc: 'Consolida dia (02-07h)' },
    { key: 'indexer', name: 'Indexador', emoji: '📇', desc: 'Atualiza busca full-text' },
  ];

  return (
    <div className="agents-status-grid">
      {agents.map(agent => {
        const status = agentStatus[agent.key] || { status: 'idle', lastRun: 0, error: null };
        return (
          <div key={agent.key} className={`agent-status-card ${status.status}`}>
            <div className="agent-header">
              <span className="agent-emoji">{agent.emoji}</span>
              <h4>{agent.name}</h4>
            </div>
            <p className="agent-desc">{agent.desc}</p>
            <div className="agent-status-badge">
              {status.status === 'running' ? '⚙️ Rodando' :
               status.status === 'success' ? '✅ Última execução ok' :
               status.status === 'error' ? `❌ Erro: ${status.error?.slice(0, 50)}` :
               '⏳ Aguardando ciclo'}
            </div>
            {status.lastRun && (
              <div className="agent-last-run">Última execução: {new Date(status.lastRun).toLocaleString('pt-BR')}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============================================
// PAINEL DE DETALHE DO NÓ
// ============================================

function NodeDetailPanel({ node, onClose, allNodes }) {
  const connectedEdges = []; // TODO: buscar edges conectadas
  const connectedNodes = allNodes.filter(n => n.id !== node.id).slice(0, 10);

  return (
    <div className="node-detail-overlay" onClick={onClose}>
      <div className="node-detail-panel" onClick={e => e.stopPropagation()}>
        <div className="detail-header">
          <h3>{NODE_LABELS_MAP[node.kind] || node.kind}: {node.label}</h3>
          <button onClick={onClose} className="close-btn">✕</button>
        </div>
        <div className="detail-content">
          <div className="detail-field">
            <label>ID</label>
            <code>{node.id}</code>
          </div>
          <div className="detail-field">
            <label>Tipo</label>
            <span className="kind-badge" style={{ background: NODE_COLORS[node.kind] }}>{node.kind}</span>
          </div>
          <div className="detail-field">
            <label>Status</label>
            <span>{node.status}</span>
          </div>
          <div className="detail-field">
            <label>Criado em</label>
            <span>{new Date(node.created_at).toLocaleString('pt-BR')}</span>
          </div>
          <div className="detail-field">
            <label>Atualizado em</label>
            <span>{node.updated_at ? new Date(node.updated_at).toLocaleString('pt-BR') : '—'}</span>
          </div>
          {node.deleted_at && (
            <div className="detail-field warning">
              <label>⚠️ Tombstone</label>
              <span>Removido em {new Date(node.deleted_at).toLocaleString('pt-BR')}</span>
            </div>
          )}
          <div className="detail-field full">
            <label>Conteúdo</label>
            <pre>{node.content}</pre>
          </div>
          {node.metadata && Object.keys(node.metadata).length > 0 && (
            <div className="detail-field full">
              <label>Metadados</label>
              <pre>{JSON.stringify(node.metadata, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Constantes para labels
const NODE_LABELS_MAP = {
  idea: 'Ideia',
  world_event: 'Evento do Mundo',
  thought: 'Pensamento',
  artifact: 'Artefato/Desenho',
  question: 'Pergunta',
  hypothesis: 'Hipótese',
  goal: 'Meta',
  fact: 'Fato Verificado',
};

const NODE_COLORS = {
  idea: '#ffd93d',
  world_event: '#6bcb77',
  thought: '#4d96ff',
  artifact: '#ff9f43',
  question: '#ff6b9d',
  hypothesis: '#c44dff',
  goal: '#00d4aa',
  fact: '#2d5d2d',
};

export default Diary;