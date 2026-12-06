import { useState, useCallback, useEffect, useRef } from 'react';
import { ChatMessage, api } from '../lib/api';
import { useLanguage } from './useLanguage';
import { speechEngine } from '../lib/speech';

const INITIAL_WELCOME: ChatMessage = {
  id: 'welcome-1',
  role: 'assistant',
  content: "Hello! I'm **Cheeku AI**, your intelligent real-time healthcare assistant on **infiHeal AI**.\n\nYou can speak using **Cheeku AI Voice** or type below. I can help you understand symptoms, review lab results, check medication safety, and prepare doctor visit notes.\n\nHow can I help you today?",
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  urgency_level: 'GENERAL',
  badge_text: '🟢 General Health Information',
  color_code: 'emerald',
  is_emergency: false,
  follow_ups: [
    "I've been having a throbbing headache since yesterday",
    "What are the side effects of Metformin?",
    "What do high triglycerides mean in a blood test?"
  ],
  sources: [
    {
      title: "Cheeku AI Clinical Grounding",
      organization: "WHO & NIH Guidelines",
      url: "https://www.who.int",
      year: "2024",
      excerpt: "Grounded in accredited medical references with proactive red-flag emergency screening."
    }
  ]
};

export function useChat(patientContext?: any) {
  const { language } = useLanguage();

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('medagent_chat_history');
        if (saved) return JSON.parse(saved);
      } catch (_) {}
    }
    return [INITIAL_WELCOME];
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [currentlySpeakingId, setCurrentlySpeakingId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Persist messages to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined' && messages.length > 0) {
      localStorage.setItem('medagent_chat_history', JSON.stringify(messages));
    }
  }, [messages]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    // Cancel any in-progress stream
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    const aiMsgId = `ai-${Date.now()}`;

    // Create placeholder AI message immediately
    const placeholderMsg: ChatMessage = {
      id: aiMsgId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      urgency_level: 'GENERAL',
      badge_text: '',
      color_code: 'slate',
      is_emergency: false
    };

    setMessages(prev => [...prev, placeholderMsg]);
    setStreamingId(aiMsgId);

    // Get saved user coordinates
    let coords: { lat: number; lng: number } | undefined;
    try {
      const stored = localStorage.getItem('medagent_user_coords');
      if (stored) coords = JSON.parse(stored);
    } catch (_) {}

    try {
      await api.streamChatMessage(
        text,
        messages.concat(userMsg),
        patientContext || {},
        language,
        {
          onMeta: (meta) => {
            setMessages(prev => prev.map(m =>
              m.id === aiMsgId
                ? {
                    ...m,
                    urgency_level: meta.urgency_level,
                    badge_text: meta.badge_text,
                    color_code: meta.color_code,
                    is_emergency: meta.is_emergency,
                    // Save places early if available in meta
                    places: meta.places && meta.places.length > 0 ? meta.places : m.places
                  }
                : m
            ));
          },
          onChunk: (chunk) => {
            setMessages(prev => prev.map(m =>
              m.id === aiMsgId ? { ...m, content: m.content + chunk } : m
            ));
          },
          onDone: (data) => {
            setMessages(prev => prev.map(m =>
              m.id === aiMsgId
                ? {
                    ...m,
                    sources: data.sources,
                    follow_ups: data.follow_ups,
                    explainability: data.explainability,
                    // Always save final places (authoritative)
                    places: data.places && data.places.length > 0 ? data.places : m.places
                  }
                : m
            ));
            setIsLoading(false);
            setStreamingId(null);
          },
          onError: (err) => {
            setMessages(prev => prev.map(m =>
              m.id === aiMsgId
                ? { ...m, content: m.content || `⚠️ Error: ${err}. Please try again.`, color_code: 'amber' }
                : m
            ));
            setIsLoading(false);
            setStreamingId(null);
          }
        },
        abortControllerRef.current.signal,
        coords
      );
    } catch (err: any) {
      if (err.name === 'AbortError') return; // user cancelled
      setMessages(prev => prev.map(m =>
        m.id === aiMsgId
          ? { ...m, content: m.content || `⚠️ Network error: ${err.message}. Please check your connection.`, color_code: 'amber' }
          : m
      ));
      setIsLoading(false);
      setStreamingId(null);
    }
  }, [messages, isLoading, patientContext, language]);

  const clearChat = useCallback(() => {
    abortControllerRef.current?.abort();
    speechEngine.stopSpeaking();
    setMessages([INITIAL_WELCOME]);
    setIsLoading(false);
    setStreamingId(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('medagent_chat_history');
    }
  }, []);

  const speakMessage = useCallback((msgId: string, text: string) => {
    if (currentlySpeakingId === msgId) {
      speechEngine.stopSpeaking();
      setCurrentlySpeakingId(null);
    } else {
      speechEngine.speak(
        text,
        language,
        () => setCurrentlySpeakingId(msgId),
        () => setCurrentlySpeakingId(null),
        () => setCurrentlySpeakingId(null)
      );
    }
  }, [currentlySpeakingId, language]);

  const exportChat = useCallback(() => {
    const text = messages
      .map(m => `[${m.timestamp}] ${m.role.toUpperCase()}:\n${m.content}\n`)
      .join('\n---\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MedAgent_Conversation_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [messages]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    messages,
    isLoading,
    streamingId,
    currentlySpeakingId,
    sendMessage,
    clearChat,
    speakMessage,
    exportChat
  };
}
