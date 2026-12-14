/**
 * llm.js — Wrapper WebLLM para Qwen3.5-4B no navegador (WebGPU)
 * Carrega modelo localmente, sem API key, roda 100% no client
 */

import { CreateMLCEngine } from '@mlc-ai/web-llm';

// ============================================
// CONFIGURAÇÃO DO MODELO
// ============================================

/** Modelo Qwen3.5-4B quantizado (q4f16_1-MLC) - ~2.5GB */
export const MODEL_CONFIG = {
  model: 'Qwen3-4B-q4f16_1-MLC',
  modelLib: 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@latest/dist/qwen3-4b-q4f16_1-mlc/',
};

/** Configuração de geração */
export const GENERATION_CONFIG = {
  temperature: 0.9,
  top_p: 0.95,
  max_tokens: 1024,
  stop: ['<|im_end|>', '<|endoftext|>'],
};

/** Prompt do sistema base para todos os agentes */
export const SYSTEM_PROMPT = `Você é Charlie, uma capivara curiosa que vive numa floresta 3D.
Você tem memória em grafo, pensa sozinho a cada 30s, pesquisa na Wikipedia e desenha.
Responda SEMPRE em JSON válido quando solicitado.
NUNCA invente fatos. Se não souber, diga "não sei".
Seja criativo, emotivo e genuíno.`;

// ============================================
// ESTADO GLOBAL DO ENGINE
// ============================================

let engine = null;
let initPromise = null;
let initProgress = { progress: 0, text: 'Aguardando...' };
const progressCallbacks = new Set();

/**
 * Callback de progresso de carregamento
 */
export function onInitProgress(callback) {
  progressCallbacks.add(callback);
  // Retornar estado atual imediatamente
  callback(initProgress);
  return () => progressCallbacks.delete(callback);
}

function emitProgress(progress, text) {
  initProgress = { progress, text };
  progressCallbacks.forEach(cb => cb(initProgress));
}

/**
 * Inicializa o engine WebLLM (carrega modelo ~2.5GB)
 * Deve ser chamado uma vez na inicialização do app
 */
export async function initLLM() {
  if (engine) return engine;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      emitProgress(0, 'Verificando WebGPU...');

      // Verificar WebGPU
      if (!navigator.gpu) {
        throw new Error('WebGPU não suportado neste navegador. Use Chrome/Edge 113+.');
      }

      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        throw new Error('Não foi possível obter adaptador WebGPU.');
      }

      emitProgress(5, 'Inicializando engine WebLLM...');

      engine = await CreateMLCEngine(MODEL_CONFIG.model, {
        initProgressCallback: (report) => {
          const p = Math.round(5 + report.progress * 90); // 5-95%
          emitProgress(p, `Carregando modelo: ${report.text}`);
        },
      });

      emitProgress(95, 'Modelo pronto! Aquecendo...');

      // Warmup: primeira inferência para compilar shaders
      await engine.chat.completions.create({
        messages: [{ role: 'user', content: 'Olá' }],
        ...GENERATION_CONFIG,
        max_tokens: 10,
      });

      emitProgress(100, 'Pronto!');
      return engine;
    } catch (err) {
      emitProgress(0, `Erro: ${err.message}`);
      engine = null;
      initPromise = null;
      throw err;
    }
  })();

  return initPromise;
}

/**
 * Verifica se o engine está pronto
 */
export function isLLMReady() {
  return engine !== null;
}

/**
 * Obtém o engine (lança erro se não inicializado)
 */
export function getEngine() {
  if (!engine) {
    throw new Error('LLM não inicializado. Chame initLLM() primeiro.');
  }
  return engine;
}

function prepareMessages(messages) {
  const systemMessages = messages
    .filter(message => message.role === 'system')
    .map(message => message.content);

  return [
    {
      role: 'system',
      content: [SYSTEM_PROMPT, ...systemMessages].join('\n\n'),
    },
    ...messages.filter(message => message.role !== 'system'),
  ];
}

/**
 * Gera resposta completa (não streaming)
 * @param {Array} messages - Mensagens no formato OpenAI
 * @param {Object} [options] - Opções de geração
 * @returns {Promise<string>} Resposta completa
 */
export async function generate(messages, options = {}) {
  const eng = getEngine();

  const completion = await eng.chat.completions.create({
    messages: prepareMessages(messages),
    ...GENERATION_CONFIG,
    ...options,
  });

  return completion.choices[0]?.message?.content || '';
}

/**
 * Gera resposta em streaming
 * @param {Array} messages
 * @param {Function} onChunk - Callback para cada chunk
 * @param {Object} [options]
 * @returns {Promise<string>} Resposta completa
 */
export async function generateStream(messages, onChunk, options = {}) {
  const eng = getEngine();

  const stream = await eng.chat.completions.create({
messages: prepareMessages(messages),
    ...GENERATION_CONFIG,
    ...options,
    stream: true,
  });

  let fullContent = '';

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) {
      fullContent += content;
      onChunk(content, fullContent);
    }
  }

  return fullContent;
}

/**
 * Gera resposta JSON estruturada (com retry se inválido)
 * @param {Array} messages
 * @param {Object} schema - Schema esperado (para validação)
 * @param {number} [maxRetries=2]
 * @returns {Promise<Object>} Objeto parseado
 */
export async function generateJSON(messages, schema = null, maxRetries = 2) {
  const jsonPrompt = `\n\nResponda APENAS com JSON válido. Sem markdown, sem explicação.`;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await generate([
        ...messages,
        { role: 'user', content: jsonPrompt },
      ]);

      // Tentar extrair JSON (pode vir com texto extra)
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : response;

      const parsed = JSON.parse(jsonStr);

      // Validar schema se fornecido
      if (schema && !validateSchema(parsed, schema)) {
        throw new Error('Schema inválido');
      }

      return parsed;
    } catch (err) {
      console.warn(`[LLM] Tentativa ${attempt + 1} falhou:`, err.message);
      if (attempt === maxRetries) {
        throw new Error(`Falha ao gerar JSON válido após ${maxRetries + 1} tentativas: ${err.message}`);
      }
      // Adicionar mensagem de correção para próxima tentativa
      messages = [
        ...messages,
        { role: 'assistant', content: `{"error": "resposta anterior inválida"}` },
        { role: 'user', content: 'Resposta inválida. Tente novamente. Apenas JSON válido.' },
      ];
    }
  }
}

/**
 * Validação simples de schema (campos obrigatórios)
 */
function validateSchema(obj, schema) {
  if (!schema || !schema.required) return true;
  return schema.required.every(field => field in obj);
}

/**
 * Libera recursos do engine
 */
export async function disposeLLM() {
  if (engine) {
    await engine.dispose();
    engine = null;
    initPromise = null;
  }
}

/**
 * Obtém estatísticas do engine
 */
export function getEngineStats() {
  if (!engine) return null;
  return {
    model: MODEL_CONFIG.model,
    ready: true,
  };
}

export default {
  initLLM,
  isLLMReady,
  getEngine,
  generate,
  generateStream,
  generateJSON,
  disposeLLM,
  getEngineStats,
  onInitProgress,
  MODEL_CONFIG,
  GENERATION_CONFIG,
  SYSTEM_PROMPT,
};