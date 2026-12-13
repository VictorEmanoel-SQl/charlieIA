/**
 * draw.js — Pipeline de desenho (2 estágios)
 * Estágio 1: LLM decide O QUÊ e POR QUÊ (intenção + motivation)
 * Estágio 2: Gerador procedural SVG executa os traços
 * Regra de ouro: IA decide, gerador executa
 */

import { memoryActions, NODE_KINDS, addNode, addEdge } from '../memory/useMemory';
import { generateJSON, isLLMReady } from '../llm/llm';

// ============================================
// CATEGORIAS DE DESENHO E GERADORES SVG
// ============================================

const DRAW_CATEGORIES = {
  nature: { name: 'Natureza', color: '#2d5d2d', bg: '#e8f5e9' },
  animal: { name: 'Animal', color: '#8b6f4f', bg: '#f5efe6' },
  abstract: { name: 'Abstrato', color: '#4d96ff', bg: '#e8f0fe' },
  memory: { name: 'Memória', color: '#ffd93d', bg: '#fffde7' },
  dream: { name: 'Sonho', color: '#c44dff', bg: '#f3e5f5' },
  research: { name: 'Pesquisa', color: '#ff6b9d', bg: '#fce4ec' },
  radio: { name: 'Rádio/Som', color: '#ff9f43', bg: '#fff3e0' },
  water: { name: 'Água', color: '#00d4aa', bg: '#e0f7fa' },
};

/**
 * Gera SVG procedural baseado na categoria e número de traços
 * @param {string} category - Categoria do desenho
 * @param {number} strokes - Número de traços (1-8)
 * @param {string} seed - Seed para reprodutibilidade
 * @returns {string} SVG string
 */
export function generateProceduralSVG(category, strokes = 4, seed = '') {
  const cat = DRAW_CATEGORIES[category] || DRAW_CATEGORIES.abstract;
  const width = 400;
  const height = 400;
  const cx = width / 2;
  const cy = height / 2;

  // PRNG determinístico baseado na seed
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }

  function rand() {
    hash = (hash * 1664525 + 1013904223) & 0xffffffff;
    return (hash >>> 0) / 0xffffffff;
  }

  function randRange(min, max) {
    return min + rand() * (max - min);
  }

  function randInt(min, max) {
    return Math.floor(randRange(min, max + 1));
  }

  const paths = [];

  // Gerar traços baseados na categoria
  for (let i = 0; i < strokes; i++) {
    const strokeType = randInt(0, 3);
    const color = cat.color;
    const opacity = 0.7 + rand() * 0.3;
    const strokeWidth = randRange(1.5, 4);

    let pathData = '';

    switch (strokeType) {
      case 0: // Curva orgânica (natureza)
        pathData = generateOrganicCurve(cx, cy, rand, width, height);
        break;
      case 1: // Forma geométrica simples
        pathData = generateGeometricShape(cx, cy, rand, width, height);
        break;
      case 2: // Linha fluida (água, vento)
        pathData = generateFlowLine(cx, cy, rand, width, height);
        break;
      case 3: // Pontos/padrão (memória, sonho)
        pathData = generateDotPattern(cx, cy, rand, width, height);
        break;
    }

    paths.push({
      d: pathData,
      stroke: color,
      strokeWidth,
      opacity,
      fill: 'none',
    });
  }

  // Montar SVG
  const pathStrings = paths.map((p, i) => 
    `<path d="${p.d}" stroke="${p.stroke}" stroke-width="${p.strokeWidth}" fill="${p.fill}" opacity="${p.opacity}" stroke-linecap="round" stroke-linejoin="round" />`
  ).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="${cat.bg}"/>
  <g transform="translate(0,0)">
    ${pathStrings}
  </g>
</svg>`;
}

/** Curva orgânica estilo natureza */
function generateOrganicCurve(cx, cy, rand, width, height) {
  const points = randInt(3, 6);
  const radius = randRange(50, 150);
  let path = `M ${cx} ${cy}`;

  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2 + randRange(-0.3, 0.3);
    const r = radius * randRange(0.5, 1.5);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;

    if (i === 0) {
      path += ` Q ${cx + randRange(-30, 30)} ${cy + randRange(-30, 30)} ${x} ${y}`;
    } else {
      const prevAngle = ((i - 1) / points) * Math.PI * 2;
      const cpX = cx + Math.cos(prevAngle) * radius * 0.7;
      const cpY = cy + Math.sin(prevAngle) * radius * 0.7;
      path += ` Q ${cpX} ${cpY} ${x} ${y}`;
    }
  }

  return path;
}

/** Forma geométrica simples */
function generateGeometricShape(cx, cy, rand, width, height) {
  const sides = randInt(3, 6);
  const radius = randRange(30, 100);
  const rotation = randRange(0, Math.PI * 2);
  let path = '';

  for (let i = 0; i <= sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + rotation;
    const r = radius * randRange(0.7, 1.3);
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;

    if (i === 0) path = `M ${x} ${y}`;
    else path += ` L ${x} ${y}`;
  }

  path += ' Z';
  return path;
}

/** Linha fluida (água, vento) */
function generateFlowLine(cx, cy, rand, width, height) {
  const segments = randInt(4, 8);
  let path = `M ${randRange(20, width - 20)} ${randRange(20, height - 20)}`;

  let x = parseFloat(path.split(' ')[1]);
  let y = parseFloat(path.split(' ')[2]);

  for (let i = 0; i < segments; i++) {
    const angle = randRange(0, Math.PI * 2);
    const length = randRange(20, 60);
    const cp1x = x + Math.cos(angle + randRange(-0.5, 0.5)) * length * 0.5;
    const cp1y = y + Math.sin(angle + randRange(-0.5, 0.5)) * length * 0.5;
    x += Math.cos(angle) * length;
    y += Math.sin(angle) * length;

    // Manter dentro dos limites
    x = Math.max(20, Math.min(width - 20, x));
    y = Math.max(20, Math.min(height - 20, y));

    path += ` Q ${cp1x} ${cp1y} ${x} ${y}`;
  }

  return path;
}

/** Padrão de pontos */
function generateDotPattern(cx, cy, rand, width, height) {
  const count = randInt(5, 15);
  let paths = '';

  for (let i = 0; i < count; i++) {
    const x = randRange(30, width - 30);
    const y = randRange(30, height - 30);
    const r = randRange(2, 8);
    paths += `M ${x} ${y} m -${r}, 0 a ${r},${r} 0 1,0 ${r * 2},0 a ${r},${r} 0 1,0 -${r * 2},0 `;
  }

  return paths;
}

// ============================================
// ESTÁGIO 1: INTENÇÃO (LLM)
// ============================================

const DRAW_INTENT_PROMPT = `
Você é Charlie, a capivara. Vai desenhar algo inspirado no que pesquisou/pensou.
Decida O QUÊ desenhar e POR QUÊ (motivation obrigatória e emotiva).

Responda APENAS com JSON:
{
  "title": "string - título curto do desenho",
  "theme": "string - tema central (ex: 'rádio antigo', 'árvore falante')",
  "motivation": "string - POR QUÊ desenhar isto? Deve ser emotivo, ligado a curiosidade real. Ex: 'Sinto curiosidade em saber que músicas tocam nesse rádio antigo.'",
  "category": "string - categoria: nature|animal|abstract|memory|dream|research|radio|water",
  "strokes": number (1-8),
  "subtitle": "string - subtítulo opcional"
}
`;

/**
 * Gera intenção de desenho via LLM
 * @param {string} inspiration - Tema/inspiração (título da ideia, pergunta, etc.)
 * @param {string} context - Contexto adicional (memória, pesquisa)
 * @returns {Promise<Object>} Intenção { title, theme, motivation, category, strokes, subtitle }
 */
export async function generateDrawIntention(inspiration, context = '') {
  if (!isLLMReady()) {
    // Fallback sem LLM
    return generateFallbackIntention(inspiration);
  }

  try {
    const messages = [
      { role: 'system', content: DRAW_INTENT_PROMPT },
      { role: 'user', content: `Inspiração: "${inspiration}"\nContexto: ${context}\n\nDecida o que desenhar e por quê.` },
    ];

    const result = await generateJSON(messages, {
      required: ['title', 'theme', 'motivation', 'category', 'strokes'],
    });

    // Validar e normalizar
    return {
      title: result.title?.slice(0, 100) || 'Desenho sem título',
      theme: result.theme?.slice(0, 100) || inspiration,
      motivation: result.motivation?.slice(0, 500) || `Curiosidade sobre ${inspiration}`,
      category: DRAW_CATEGORIES[result.category] ? result.category : 'abstract',
      strokes: Math.max(1, Math.min(8, result.strokes || 4)),
      subtitle: result.subtitle?.slice(0, 200) || '',
    };
  } catch (err) {
    console.warn('[Draw] LLM falhou, usando fallback:', err);
    return generateFallbackIntention(inspiration);
  }
}

/** Fallback determinístico sem LLM */
function generateFallbackIntention(inspiration) {
  const categories = Object.keys(DRAW_CATEGORIES);
  const category = categories[Math.floor(Math.random() * categories.length)];
  const cat = DRAW_CATEGORIES[category];

  const motivations = [
    `Sinto curiosidade em entender ${inspiration} melhor.`,
    `Algo em ${inspiration} me toca profundamente.`,
    `Quero guardar a memória de ${inspiration} para sempre.`,
    `Imagino como ${inspiration} seria se pudesse ser desenhado.`,
    `Há uma história escondida em ${inspiration} que quero revelar.`,
  ];

  return {
    title: inspiration.slice(0, 50),
    theme: inspiration,
    motivation: motivations[Math.floor(Math.random() * motivations.length)],
    category,
    strokes: 3 + Math.floor(Math.random() * 4),
    subtitle: `Inspirado em ${inspiration}`,
  };
}

// ============================================
// ESTÁGIO 2: EXECUÇÃO (Gerador SVG)
// ============================================

/**
 * Executa desenho completo: intenção + SVG
 * @param {string} inspiration - Tema base
 * @param {string} context - Contexto da memória
 * @param {string} [sourceNodeId] - ID do nó que originou (idea/question)
 * @returns {Promise<Object>} Desenho completo com metadados
 */
export async function executeDrawing(inspiration, context = '', sourceNodeId = null) {
  // Estágio 1: Intenção
  const intention = await generateDrawIntention(inspiration, context);

  // Estágio 2: SVG procedural
  const seed = `${intention.title}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const svg = generateProceduralSVG(intention.category, intention.strokes, seed);

  // Metadados obrigatórios
  const drawing = {
    id: `drawing_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    title: intention.title,
    theme: intention.theme,
    subtitle: intention.subtitle,
    motivation: intention.motivation,
    category: intention.category,
    strokes: intention.strokes,
    engine: 'procedural_svg_v1',
    model: 'deterministic',
    created_at: Date.now(),
    exhibited: false,
    file: svg,
    source_node: sourceNodeId,
    intention,
  };

  // Salvar no IndexedDB
  const drawingId = await addNode({
    kind: NODE_KINDS.ARTIFACT,
    label: intention.title,
    content: `Desenho: ${intention.title}. Motivação: ${intention.motivation}. SVG gerado proceduralmente.`,
    metadata: {
      ...intention,
      drawing_id: drawing.id,
      svg_length: svg.length,
      category: intention.category,
      strokes: intention.strokes,
    },
    status: 'source',
  });

  // Conectar ao nó fonte se houver
  if (sourceNodeId) {
    await addEdge(sourceNodeId, drawingId, 'origina', 0.9);
  }

  // Atualizar idea/question se vier deles
  if (sourceNodeId) {
    const sourceNode = await memoryActions.getNodeById?.(sourceNodeId);
    if (sourceNode && (sourceNode.kind === NODE_KINDS.IDEA || sourceNode.kind === NODE_KINDS.QUESTION)) {
      await memoryActions.db?.nodes?.update(sourceNodeId, {
        metadata: { ...sourceNode.metadata, has_drawing: true, drawing_id: drawingId }
      }).catch(() => {});
    }
  }

  return { drawingId, ...drawing };
}

/**
 * Anima traços do SVG (stroke-dasharray) para exibição no 3D
 * @param {string} svg - SVG string
 * @param {number} duration - Duração total em ms
 * @returns {string} SVG com animação CSS
 */
export function animateSVGStrokes(svg, duration = 3000) {
  // Injetar CSS de animação nos paths
  const style = `
    <style>
      @keyframes drawStroke {
        from { stroke-dashoffset: var(--dash-length); }
        to { stroke-dashoffset: 0; }
      }
      .animated-stroke {
        stroke-dasharray: var(--dash-length);
        stroke-dashoffset: var(--dash-length);
        animation: drawStroke ${duration}ms ease-out forwards;
      }
    </style>
  `;

  // Calcular comprimento de cada path e adicionar variáveis CSS
  // Nota: stroke-dasharray precisa do comprimento real, que só o browser conhece
  // Usamos abordagem com JS no componente de exibição
  
  return svg.replace('<svg', '<svg class="drawing-animated"') + style;
}

/**
 * Prepara SVG para animação progressiva (retorna array de paths com comprimentos)
 * Usado pelo componente 3D para animar via stroke-dashoffset
 */
export function prepareSVGForAnimation(svg) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svg, 'image/svg+xml');
  const paths = doc.querySelectorAll('path');

  const strokes = Array.from(paths).map((path, i) => {
    // No browser real, path.getTotalLength() dá o comprimento
    // Aqui retornamos dados para o componente calcular
    return {
      index: i,
      d: path.getAttribute('d'),
      stroke: path.getAttribute('stroke'),
      strokeWidth: path.getAttribute('stroke-width'),
      opacity: path.getAttribute('opacity') || '1',
    };
  });

  return {
    width: doc.documentElement.getAttribute('width') || '400',
    height: doc.documentElement.getAttribute('height') || '400',
    viewBox: doc.documentElement.getAttribute('viewBox') || '0 0 400 400',
    bgColor: doc.querySelector('rect')?.getAttribute('fill') || '#f5efe6',
    strokes,
  };
}

export default {
  DRAW_CATEGORIES,
  generateProceduralSVG,
  generateDrawIntention,
  executeDrawing,
  animateSVGStrokes,
  prepareSVGForAnimation,
};