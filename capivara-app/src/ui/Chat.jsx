/**
 * Chat.jsx — Chat com visitante (Charlie responde em personagem)
 * - POST /api/chat { message } → resposta em personagem
 * - GET /api/chat/initiative → Charlie chama sozinho se tempo demais sem conversa
 * - Conversa alimenta memória (nome, gostos, fatos)
 * - Modo observador: quando dono jogando → chat desativado
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { memoryActions, NODE_KINDS, addNode, addChatMessage, getChatHistory } from '../memory/useMemory';
import { generate, isLLMReady } from '../llm/llm';

const CHAT_CONFIG = {
  maxHistory: 50,
  initiativeTimeout: 5 * 60 * 1000, // 5 min sem conversa
  maxMessageLength: 500,
};

const SYSTEM_PROMPT_CHAT = `
Voce e Charlie, uma capivara curiosa que vive numa floresta 3D.
Voce tem memoria persistente, pensa sozinho a cada 30s, pesquisa na Wikipedia e desenha.
Responda SEMPRE em personagem — como Charlie, a capivara.
Use primeira pessoa ("eu", "meu"). Seja carinhoso, curioso, um pouco filosofico.
NUNCA invente fatos. Se nao souber, diga "nao sei" ou "nunca pensei nisso".
Lembre-se do que o visitante disse (nome, gostos, fatos).
Responda em portugues do Brasil, tom casual e acolhedor.
Maximo 3 paragrafos curtos.
`;

export function Chat({ 
  isOpen, 
  onClose, 
  isOwner = false, // Modo observador: true se dono esta jogando
  characterState = {},
  environment = {},
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [initiativeMessage, setInitiativeMessage] = useState(null);
  const [showInitiative, setShowInitiative] = useState(false);
  const messagesEndRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const initiativeTimeoutRef = useRef(null);

  // Carregar historico do IndexedDB
  useEffect(() => {
    const loadHistory = async () => {
      const history = await getChatHistory(CHAT_CONFIG.maxHistory);
      setMessages(history.map(m => ({
        id: m.id,
        sender: m.sender,
        text: m.message,
        timestamp: m.timestamp,
      })));
    };
    if (isOpen) loadHistory();
  }, [isOpen]);

  // Auto-scroll
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Iniciativa propria (Charlie chama sozinho)
  useEffect(() => {
    if (!isOpen || isOwner || loading) return;

    initiativeTimeoutRef.current = setTimeout(async () => {
      if (Date.now() - lastActivityRef.current > CHAT_CONFIG.initiativeTimeout) {
        try {
          const initiative = await generateInitiative();
          if (initiative) {
            setInitiativeMessage(initiative);
            setShowInitiative(true);
            // Adicionar a conversa
            const msg = { id: `init_${Date.now()}`, sender: 'charlie', text: initiative, timestamp: Date.now() };
            setMessages(prev => [...prev, msg]);
            await addChatMessage('charlie', initiative);
          }
        } catch (err) {
          console.warn('[Chat] Erro na iniciativa:', err);
        }
      }
    }, 30000); // Verificar a cada 30s

    return () => clearTimeout(initiativeTimeoutRef.current);
  }, [isOpen, isOwner, loading]);

  // Gerar iniciativa do Charlie
  const generateInitiative = async () => {
    if (!isLLMReady()) return null;

    const recentThoughts = await memoryActions.getNodesByKind?.(NODE_KINDS.THOUGHT, { limit: 3 }) || [];
    const recentQuestions = await memoryActions.getNodesByKind?.(NODE_KINDS.QUESTION, { status: 'source', limit: 3 }) || [];

    const context = {
      recentThoughts: recentThoughts.map(t => t.content).join('; '),
      openQuestions: recentQuestions.map(q => q.content).join('; '),
      currentAction: characterState.currentAction || 'pensando',
      hour: environment.hour,
      isNight: environment.hour >= 22 || environment.hour < 5,
    };

    const prompts = [
      "Ei, voce sumiu! Tava pensando em algo aqui...",
      "Psiu! Quer saber uma coisa que descobri hoje?",
      "Oi de novo! A floresta ta quietinha, vim te fazer companhia.",
      "E ai? Ta tudo bem? Eu tava aqui pensando na vida...",
    ];

    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];

    try {
      const response = await generate([
        { role: 'system', content: SYSTEM_PROMPT_CHAT },
        { role: 'user', content: `${randomPrompt} Contexto: ${JSON.stringify(context)}. Inicie uma conversa espontanea, curta e carinhosa.` },
      ], { temperature: 0.9, max_tokens: 150 });

      return response.trim();
    } catch (err) {
      return "Oi! Tava com saudades de conversar... 🌿";
    }
  };

  // Enviar mensagem
  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    lastActivityRef.current = Date.now();
    setShowInitiative(false);

    // Adicionar mensagem do usuario
    const userMsg = { id: `user_${Date.now()}`, sender: 'user', text: userMessage, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    await addChatMessage('visitor', userMessage);

    setLoading(true);

    try {
      // Buscar contexto da memoria
      const [recentFacts, recentThoughts, visitorName] = await Promise.all([
        memoryActions.getNodesByKind?.(NODE_KINDS.FACT, { limit: 5 }) || [],
        memoryActions.getNodesByKind?.(NODE_KINDS.THOUGHT, { limit: 3 }) || [],
        getVisitorName(),
      ]);

      const context = {
        visitorName,
        recentFacts: recentFacts.map(f => f.content).join('; '),
        recentThoughts: recentThoughts.map(t => t.content).join('; '),
        currentAction: characterState.currentAction || 'pensando',
        environment: { hour: environment.hour, season: environment.season },
      };

      const response = await generate([
        { role: 'system', content: SYSTEM_PROMPT_CHAT },
        { role: 'user', content: `Contexto: ${JSON.stringify(context)}. Visitante disse: "${userMessage}". Responda como Charlie.` },
      ], { temperature: 0.8, max_tokens: 300 });

      const charlieMsg = { id: `charlie_${Date.now()}`, sender: 'charlie', text: response.trim(), timestamp: Date.now() };
      setMessages(prev => [...prev, charlieMsg]);
      await addChatMessage('charlie', response.trim());

      // Extrair fatos sobre o visitante (nome, gostos) e salvar na memoria
      await extractAndSaveVisitorFacts(userMessage, response.trim());

    } catch (err) {
      console.error('[Chat] Erro:', err);
      const fallbackMsg = { id: `charlie_${Date.now()}`, sender: 'charlie', text: "Hmm, minha cabeca deu um no... 🤔 Pode repetir?", timestamp: Date.now() };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
      lastActivityRef.current = Date.now();
    }
  };

  // Extrair fatos do visitante (nome, preferencias)
  const extractAndSaveVisitorFacts = async (userMsg, charlieResponse) => {
    // Simples: buscar padroes como "meu nome e", "eu gosto de", "sou", etc.
    const nameMatch = userMsg.match(/(?:meu nome e|sou o|sou a|me chamo)\s+(\w+)/i);
    if (nameMatch) {
      const name = nameMatch[1];
      await addNode({
        kind: NODE_KINDS.FACT,
        label: `Nome do visitante: ${name}`,
        content: `O visitante se apresentou como ${name}.`,
        metadata: { type: 'visitor_fact', category: 'name', value: name },
        status: 'confirmed',
      });
    }

    const likeMatch = userMsg.match(/(?:eu gosto de|adoro|amo)\s+(.+?)(?:\.|$)/i);
    if (likeMatch) {
      const like = likeMatch[1].trim();
      await addNode({
        kind: NODE_KINDS.FACT,
        label: `Gosto do visitante: ${like}`,
        content: `O visitante gosta de ${like}.`,
        metadata: { type: 'visitor_fact', category: 'preference', value: like },
        status: 'confirmed',
      });
    }
  };

  // Buscar nome do visitante na memoria
  const getVisitorName = async () => {
    const facts = await memoryActions.getNodesByKind?.(NODE_KINDS.FACT, { limit: 20 }) || [];
    const nameFact = facts.find(f => f.metadata?.category === 'name');
    return nameFact?.metadata?.value || 'amigo';
  };

  // ===== RENDER =====
  if (!isOpen) return null;

  return (
    <div className="chat-modal" onClick={onClose}>
      <div className="modal-content chat-modal-content" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="chat-header">
          <div className="chat-title">
            <span className="charlie-avatar">🦙</span>
            <div>
              <h3>Charlie, a Capivara</h3>
              <span className="chat-status">
                {isOwner ? '👁️ Modo Observador' : loading ? '🤔 Pensando...' : '🟢 Online'}
              </span>
            </div>
          </div>
          <button onClick={onClose} className="close-btn" aria-label="Fechar chat">✕</button>
        </div>

        {/* Modo Observador */}
        {isOwner && (
          <div className="observer-banner">
            👁️ <strong>Modo Observador Ativo:</strong> Acompanhe e explore a lojinha. O chat esta desativado enquanto o dono joga.
          </div>
        )}

        {/* Iniciativa Banner */}
        {showInitiative && !isOwner && (
          <div className="initiative-banner">
            💡 Charlie te chamou: <em>"{initiativeMessage}"</em>
            <button onClick={() => setShowInitiative(false)}>✕</button>
          </div>
        )}

        {/* Messages */}
        <div className="chat-messages" role="log" aria-live="polite">
          {messages.length === 0 && !isOwner && (
            <div className="chat-empty">
              <p>🌿 Oi! Sou a Charlie. Quer conversar?</p>
              <p className="hint">Pergunte sobre a floresta, meus desenhos, o que pesquisei...</p>
            </div>
          )}
          <>
            {messages.map((msg, i) => (
              <div key={msg.id} className={`chat-message ${msg.sender}`}>
                <div className="message-bubble">
                  <span className="message-sender">{msg.sender === 'charlie' ? '🦙 Charlie' : '👤 Voce'}</span>
                  <p>{msg.text}</p>
                  <span className="message-time">{new Date(msg.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            ))}
            {loading && (
              <div className="chat-message charlie typing">
                <div className="message-bubble">
                  <span className="message-sender">🦙 Charlie</span>
                  <div className="typing-indicator">
                    <span></span><span></span><span></span>
                  </div>
                </div>
              </div>
            )}
          </>
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        {!isOwner && (
          <form onSubmit={handleSend} className="chat-input-form">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Digite sua mensagem... (max. 500 chars)"
              maxLength={CHAT_CONFIG.maxMessageLength}
              disabled={loading}
              autoFocus
            />
            <button type="submit" disabled={!input.trim() || loading}>
              {loading ? '⏳' : '📤'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default Chat;