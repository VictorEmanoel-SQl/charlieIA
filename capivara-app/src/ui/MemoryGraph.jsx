/**
 * MemoryGraph.jsx — Visualização do grafo de memória com D3.js
 * Nós coloridos por kind, clicáveis, com detalhes no painel lateral
 * Force-directed layout com zoom/pan
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { KIND_COLORS, KIND_LABELS, NODE_KINDS } from '../memory/useMemory';

// ============================================
// CONFIGURAÇÃO DO GRAFO
// ============================================

const GRAPH_CONFIG = {
  width: 800,
  height: 600,
  linkDistance: 80,
  chargeStrength: -300,
  centerForce: 0.1,
  collisionRadius: 20,
  minZoom: 0.1,
  maxZoom: 4,
};

/** Mapear kind para cor (já definido em useMemory, replicado aqui para independência) */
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

const NODE_LABELS_MAP = {
  idea: 'Ideia',
  world_event: 'Evento',
  thought: 'Pensamento',
  artifact: 'Desenho',
  question: 'Pergunta',
  hypothesis: 'Hipótese',
  goal: 'Meta',
  fact: 'Fato',
};

/** Tamanho do nó baseado no kind */
const NODE_SIZES = {
  idea: 12,
  world_event: 10,
  thought: 11,
  artifact: 14,
  question: 13,
  hypothesis: 12,
  goal: 11,
  fact: 10,
};

export function MemoryGraph({
  nodes = [],
  edges = [],
  onNodeClick,
  selectedNodeId,
  highlightNodeIds = [],
  width = GRAPH_CONFIG.width,
  height = GRAPH_CONFIG.height,
}) {
  const svgRef = useRef(null);
  const simulationRef = useRef(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });

  // Inicializar D3
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const container = svg.select('g.graph-container') || svg.append('g').attr('class', 'graph-container');

    // Zoom behavior
    const zoom = d3.zoom()
      .scaleExtent([GRAPH_CONFIG.minZoom, GRAPH_CONFIG.maxZoom])
      .on('zoom', (event) => {
        setTransform(event.transform);
        container.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Definições de marcadores (setas nas arestas)
    const defs = svg.append('defs');
    defs.append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 20)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 8)
      .attr('markerHeight', 8)
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#999');

    // Simulation
    const simulation = d3.forceSimulation()
      .force('link', d3.forceLink().id(d => d.id).distance(GRAPH_CONFIG.linkDistance))
      .force('charge', d3.forceManyBody().strength(GRAPH_CONFIG.chargeStrength))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(d => NODE_SIZES[d.kind] + 5))
      .force('x', d3.forceX(width / 2).strength(GRAPH_CONFIG.centerForce))
      .force('y', d3.forceY(height / 2).strength(GRAPH_CONFIG.centerForce))
      .alphaDecay(0.02)
      .velocityDecay(0.4);

    simulationRef.current = simulation;

    // Cleanup
    return () => {
      simulation.stop();
    };
  }, [width, height]);

  // Atualizar grafo quando dados mudam
  useEffect(() => {
    if (!simulationRef.current || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const container = svg.select('g.graph-container');

    // Preparar dados
    const nodeMap = new Map(nodes.map(n => [n.id, { ...n }]));
    const linkData = edges.map(e => ({
      source: typeof e.from_id === 'object' ? e.from_id.id : e.from_id,
      target: typeof e.to_id === 'object' ? e.to_id.id : e.to_id,
      kind: e.kind,
      weight: e.weight || 1,
      id: e.id,
    }));

    // Atualizar simulation
    simulationRef.current.nodes(nodes);
    simulationRef.current.force('link').links(linkData);
    simulationRef.current.alpha(0.3).restart();

    // ===== LINKS =====
    const link = container.selectAll('.link')
      .data(linkData, d => d.id);

    link.exit().remove();

    const linkEnter = link.enter()
      .append('line')
      .attr('class', 'link')
      .attr('stroke', '#aaa')
      .attr('stroke-width', d => Math.max(1, d.weight * 2))
      .attr('stroke-opacity', 0.6)
      .attr('marker-end', 'url(#arrowhead)')
      .style('cursor', 'default');

    const linkUpdate = link.merge(linkEnter);

    // ===== NODES =====
    const node = container.selectAll('.node')
      .data(nodes, d => d.id);

    node.exit()
      .transition()
      .duration(200)
      .style('opacity', 0)
      .remove();

    const nodeEnter = node.enter()
      .append('g')
      .attr('class', 'node')
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        event.stopPropagation();
        onNodeClick?.(d.id);
      })
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    // Círculo do nó
    nodeEnter.append('circle')
      .attr('r', d => NODE_SIZES[d.kind] || 10)
      .attr('fill', d => NODE_COLORS[d.kind] || '#888')
      .attr('stroke', d => d.id === selectedNodeId ? '#fff' : (highlightNodeIds.includes(d.id) ? '#ffd93d' : '#333'))
      .attr('stroke-width', d => d.id === selectedNodeId ? 3 : (highlightNodeIds.includes(d.id) ? 2 : 1.5))
      .attr('filter', d => d.id === selectedNodeId ? 'drop-shadow(0 0 8px #ffd93d)' : 'none');

    // Label do nó (aparece no hover)
    nodeEnter.append('text')
      .attr('class', 'node-label')
      .attr('text-anchor', 'middle')
      .attr('dy', d => -(NODE_SIZES[d.kind] + 8))
      .attr('font-size', '10px')
      .attr('fill', '#333')
      .attr('pointer-events', 'none')
      .style('opacity', 0)
      .text(d => `${NODE_LABELS_MAP[d.kind] || d.kind}: ${d.label?.slice(0, 30) || ''}`);

    const nodeUpdate = node.merge(nodeEnter);

    // Atualizar propriedades visuais
    nodeUpdate.select('circle')
      .attr('r', d => NODE_SIZES[d.kind] || 10)
      .attr('fill', d => NODE_COLORS[d.kind] || '#888')
      .attr('stroke', d => d.id === selectedNodeId ? '#fff' : (highlightNodeIds.includes(d.id) ? '#ffd93d' : '#333'))
      .attr('stroke-width', d => d.id === selectedNodeId ? 3 : (highlightNodeIds.includes(d.id) ? 2 : 1.5))
      .attr('filter', d => d.id === selectedNodeId ? 'drop-shadow(0 0 8px #ffd93d)' : 'none');

    nodeUpdate.select('.node-label')
      .text(d => `${NODE_LABELS_MAP[d.kind] || d.kind}: ${d.label?.slice(0, 30) || ''}`);

    // Hover para mostrar label
    nodeUpdate
      .on('mouseenter', function() {
        d3.select(this).select('.node-label')
          .transition().duration(150)
          .style('opacity', 1);
      })
      .on('mouseleave', function() {
        d3.select(this).select('.node-label')
          .transition().duration(150)
          .style('opacity', 0);
      });

    // Tick da simulação
    simulationRef.current.on('tick', () => {
      linkUpdate
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      nodeUpdate
        .attr('transform', d => `translate(${d.x},${d.y})`);
    });

    // Drag functions
    function dragstarted(event, d) {
      if (!event.active) simulationRef.current.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) simulationRef.current.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Centralizar no início se não houver transform
    if (transform.k === 1 && transform.x === 0 && transform.y === 0 && nodes.length > 0) {
      const bounds = container.node().getBBox();
      const fullWidth = bounds.width;
      const fullHeight = bounds.height;
      const midX = bounds.x + fullWidth / 2;
      const midY = bounds.y + fullHeight / 2;

      if (fullWidth > 0 && fullHeight > 0) {
        const scale = Math.min(width / fullWidth, height / fullHeight) * 0.8;
        const translateX = width / 2 - midX * scale;
        const translateY = height / 2 - midY * scale;

        svg.transition().duration(750).call(
          d3.zoom().transform,
          d3.zoomIdentity.translate(translateX, translateY).scale(scale)
        );
      }
    }

  }, [nodes, edges, selectedNodeId, highlightNodeIds, transform, onNodeClick]);

  // Reset zoom
  const resetZoom = useCallback(() => {
    if (svgRef.current) {
      d3.select(svgRef.current).transition().duration(500).call(
        d3.zoom().transform,
        d3.zoomIdentity
      );
    }
  }, []);

  // Legenda
  const kindsPresent = [...new Set(nodes.map(n => n.kind))].filter(k => NODE_COLORS[k]);

  return (
    <div className="memory-graph-container">
      <div className="graph-header">
        <h3>🧠 Grafo de Memória</h3>
        <div className="graph-controls">
          <button onClick={resetZoom} title="Resetar zoom">🔍 Reset</button>
          <span className="node-count">{nodes.length} nós, {edges.length} conexões</span>
        </div>
      </div>
      <div className="graph-legend">
        {kindsPresent.map(kind => (
          <span key={kind} className="legend-item" style={{ borderLeftColor: NODE_COLORS[kind] }}>
            <span className="legend-dot" style={{ background: NODE_COLORS[kind] }}></span>
            {NODE_LABELS_MAP[kind]} ({nodes.filter(n => n.kind === kind).length})
          </span>
        ))}
      </div>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="memory-graph-svg"
        style={{ background: 'var(--warm-white)', borderRadius: '12px' }}
      >
        <g className="graph-container" />
      </svg>
    </div>
  );
}

export default MemoryGraph;