/**
 * useSpeech.js — Hook para síntese de voz (speechSynthesis pt-BR)
 * Permite que Charlie "fale" os pensamentos e mensagens
 */

import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Hook para síntese de voz em pt-BR
 * @returns {Object} { speak, stop, pause, resume, voices, speaking }
 */
export function useSpeechSynthesis() {
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState([]);
  const utteranceRef = useRef(null);
  const synthRef = useRef(null);

  // Verificar suporte
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Carregar vozes
  useEffect(() => {
    if (!supported) return;

    const synth = window.speechSynthesis;
    synthRef.current = synth;

    const loadVoices = () => {
      const availableVoices = synth.getVoices();
      // Filtrar vozes pt-BR
      const ptBRVoices = availableVoices.filter(v => v.lang.startsWith('pt'));
      setVoices(ptBRVoices.length > 0 ? ptBRVoices : availableVoices);
    };

    loadVoices();
    synth.onvoiceschanged = loadVoices;

    return () => {
      synth.onvoiceschanged = null;
    };
  }, [supported]);

  /**
   * Falar texto
   * @param {string} text - Texto para falar
   * @param {Object} options - Opções: lang, rate, pitch, voice
   */
  const speak = useCallback((text, options = {}) => {
    if (!supported || !text.trim()) return;

    const synth = synthRef.current || window.speechSynthesis;
    
    // Parar fala anterior
    if (synth.speaking) {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options.lang || 'pt-BR';
    utterance.rate = options.rate || 1.0;
    utterance.pitch = options.pitch || 1.0;
    utterance.volume = options.volume || 0.8;

    // Selecionar voz pt-BR se disponível
    if (voices.length > 0) {
      const preferredVoice = voices.find(v => v.lang === 'pt-BR') || voices[0];
      utterance.voice = preferredVoice;
    } else if (options.voice) {
      utterance.voice = options.voice;
    }

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    utteranceRef.current = utterance;
    synth.speak(utterance);
  }, [supported, voices]);

  /**
   * Parar fala atual
   */
  const stop = useCallback(() => {
    if (supported && synthRef.current) {
      synthRef.current.cancel();
      setSpeaking(false);
    }
  }, [supported]);

  /**
   * Pausar fala
   */
  const pause = useCallback(() => {
    if (supported && synthRef.current) {
      synthRef.current.pause();
    }
  }, [supported]);

  /**
   * Retomar fala pausada
   */
  const resume = useCallback(() => {
    if (supported && synthRef.current) {
      synthRef.current.resume();
    }
  }, [supported]);

  return {
    speak,
    stop,
    pause,
    resume,
    voices,
    speaking,
    supported,
  };
}

export default useSpeechSynthesis;