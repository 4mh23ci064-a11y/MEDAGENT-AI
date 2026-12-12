import { useState, useEffect, useRef, useCallback } from 'react';
import { speechEngine, VoiceGender } from '../lib/speech';
import { useLanguage } from './useLanguage';
import { LanguageCode } from '../lib/translations';
import { api, ChatMessage, HealthcarePlace } from '../lib/api';

export type VoiceState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'waiting' | 'error';

export function useVoiceAgent(patientContext?: any) {
  const { language: initialLanguage, setLanguage: setGlobalLanguage } = useLanguage();
  const [selectedLanguage, setSelectedLanguageState] = useState<LanguageCode>(initialLanguage);
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>(speechEngine.getVoiceGender());
  const [status, setStatus] = useState<VoiceState>('idle');
  const [liveUserTranscript, setLiveUserTranscript] = useState<string>('');
  const [liveAiTranscript, setLiveAiTranscript] = useState<string>('');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSources, setActiveSources] = useState<any[]>([]);
  const [activeFollowUps, setActiveFollowUps] = useState<string[]>([]);
  const [urgencyInfo, setUrgencyInfo] = useState<{ level: string; badge: string; isEmergency: boolean } | null>(null);
  const [places, setPlaces] = useState<HealthcarePlace[]>([]);

  const socketRef = useRef<WebSocket | null>(null);
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const statusRef = useRef(status);
  statusRef.current = status;
  const selectedLangRef = useRef<LanguageCode>(selectedLanguage);
  selectedLangRef.current = selectedLanguage;

  // TTS sentence queue
  const sentenceQueueRef = useRef<string[]>([]);
  const isTtsBusyRef = useRef(false);

  const vadIntervalRef = useRef<any>(null);
  const listeningRef = useRef(false);
  const isProcessingRef = useRef(false);
  const conversationHistoryRef = useRef<ChatMessage[]>([]);

  // Sync with initial language if it changes externally
  useEffect(() => {
    setSelectedLanguageState(initialLanguage);
  }, [initialLanguage]);

  // Set Voice Gender with optional voice confirmation
  const setVoiceGender = useCallback((gender: VoiceGender, preview: boolean = false) => {
    setVoiceGenderState(gender);
    speechEngine.setVoiceGender(gender);
    if (preview) {
      speechEngine.previewVoiceGender(gender, selectedLangRef.current);
    }
  }, []);


  // Set Language
  const setVoiceLanguage = useCallback((lang: LanguageCode) => {
    setSelectedLanguageState(lang);
    setGlobalLanguage(lang);
    speechEngine.stopSpeaking();

    // Reconfigure websocket if open
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'configure',
        language: lang,
        patient_context: patientContext || {}
      }));
    }

    // Restart mic listening with new speech language
    if (!isMutedRef.current && statusRef.current === 'listening') {
      speechEngine.stopListening();
      startMicListening(lang);
    }
  }, [setGlobalLanguage, patientContext]);

  // ── TTS sentence queue player ────────────────────────────────────────────
  const playNextSentence = useCallback(() => {
    if (isTtsBusyRef.current || sentenceQueueRef.current.length === 0) return;
    const sentence = sentenceQueueRef.current.shift()!;
    isTtsBusyRef.current = true;
    speechEngine.speak(
      sentence,
      selectedLangRef.current,
      () => setStatus('speaking'),
      () => {
        isTtsBusyRef.current = false;
        if (sentenceQueueRef.current.length > 0) {
          playNextSentence();
        }
      },
      (err) => {
        isTtsBusyRef.current = false;
        console.warn('[VoiceAgent] Speech playback failed:', err);
        setErrorMessage(
          err === 'tap-to-enable-audio'
            ? 'Tap Listen Now once to enable audio on this phone, then try speaking again.'
            : 'Cheeku AI could not play the mobile voice response. Check your internet connection and tap Listen Now to retry.'
        );
        setStatus('waiting');
      }
    );
  }, []);

  const enqueueSentence = useCallback((sentence: string) => {
    sentenceQueueRef.current.push(sentence);
    playNextSentence();
  }, [playNextSentence]);

  const clearSentenceQueue = useCallback(() => {
    sentenceQueueRef.current = [];
    isTtsBusyRef.current = false;
    speechEngine.stopSpeaking();
  }, []);

  // ── Barge-In: user interrupts AI speech ─────────────────────────────────
  const interruptAI = useCallback(() => {
    clearSentenceQueue();
    isProcessingRef.current = false;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      try { socketRef.current.send(JSON.stringify({ type: 'barge_in' })); } catch (_) {}
    }
    setStatus('waiting');
    setLiveAiTranscript(prev => prev ? prev + ' [Stopped]' : '');
  }, [clearSentenceQueue]);

  // ── Start microphone ─────────────────────────────────────────────────────
  const startMicListening = useCallback((langToUse?: LanguageCode) => {
    setErrorMessage(null);
    listeningRef.current = true;
    const targetLang = langToUse || selectedLangRef.current;
    speechEngine.startListening(
      targetLang,
      (text, isFinal) => {
        setErrorMessage(null);
        setLiveUserTranscript(text);
        if (isFinal && text.trim().length > 1) {
          handleUserSpeechFinal(text);
        }
      },
      (err) => {
        console.warn('Mic notice:', err);
        if (err === 'not-allowed') {
          const msgs: Record<LanguageCode, string> = {
            en: "Microphone blocked. Click the lock 🔒 icon in your browser address bar to Allow microphone, or type your question below.",
            kn: "ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ವಿಳಾಸ ಪಟ್ಟಿಯಲ್ಲಿ ಲಾಕ್ 🔒 ಕ್ಲಿಕ್ ಮಾಡಿ ಅನುಮತಿಸಿ, ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.",
            hi: "माइक्रोफ़ोन ब्लॉक है। ब्राउज़र एड्रेस बार में लॉक 🔒 आइकन पर क्लिक करके अनुमति दें, या नीचे लिखें।",
            ta: "மைக்ரோஃபோன் தடுக்கப்பட்டது. முகவரி பட்டியில் பூட்டு 🔒 ஐகானை கிளிக் செய்து அனுமதிக்கவும், அல்லது கீழே தட்டச்சு செய்யவும்.",
            te: "మైక్రోఫోన్ నిరోధించబడింది. బ్రౌజర్ అడ్రస్ బార్ లో లాక్ 🔒 ఐకాన్ పై క్లిక్ చేసి అనుమతించండి లేదా కింద టైప్ చేయండి.",
            ml: "മൈക്രോഫോൺ തടഞ്ഞിരിക്കുന്നു. വിലാസ ബാറിലെ ലോക്ക് 🔒 ഐക്കൺ ക്ലിക്ക് ചെയ്ത് അനുവദിക്കുക അല്ലെങ്കിൽ താഴെ ടൈപ്പ് ചെയ്യുക."
          };
          setErrorMessage(msgs[targetLang] || msgs.en);
        } else if (err === 'audio-capture') {
          setErrorMessage("No microphone was detected. Check that your phone microphone is available, then tap Listen Now.");
        } else if (err === 'media-recorder-unsupported') {
          setErrorMessage("This browser cannot record microphone audio. Update your phone browser or use Chrome on Android / Safari on iPhone.");
        } else if (err === 'mobile-microphone-start-failed' || err === 'mobile-recording-failed') {
          setErrorMessage("Phone microphone could not start recording. Tap Listen Now and allow microphone access for this site.");
        } else if (err === 'transcription-failed') {
          setErrorMessage("Your phone recorded audio, but speech transcription failed. Check your internet connection and tap Listen Now to retry.");
        } else if (err === 'speech-recognition-start-failed') {
          setErrorMessage("The browser could not start speech recognition. Tap Listen Now to retry microphone access.");
        } else {
          setErrorMessage("Voice input failed on this device. Check microphone permission and internet access, then tap Listen Now.");
        }
      }
    );
  }, []);

  // ── Handle finalized user speech ─────────────────────────────────────────
  const handleUserSpeechFinal = useCallback((transcript: string) => {
    const clean = transcript.trim();
    if (!clean) return;

    // Handle spoken "Stop" command immediately
    if (/^(stop|cancel|quiet|be quiet|shut up)[.!?]*$/i.test(clean)) {
      speechEngine.stopListening();
      listeningRef.current = false;
      interruptAI();
      return;
    }

    // Prevent duplicate concurrent submissions
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;

    // Always stop microphone capture immediately before processing/speaking
    speechEngine.stopListening();
    clearSentenceQueue();
    listeningRef.current = false;
    setStatus('thinking');
    setLiveUserTranscript(clean);
    setLiveAiTranscript('');
    setErrorMessage(null);

    let lat: number | undefined;
    let lng: number | undefined;
    try {
      const stored = localStorage.getItem('medagent_user_coords');
      if (stored) {
        const parsed = JSON.parse(stored);
        lat = parsed.lat;
        lng = parsed.lng;
      }
    } catch (_) {}

    const curLang = selectedLangRef.current;

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({
        type: 'user_speech_final',
        transcript: clean,
        language: curLang,
        lat,
        lng
      }));
    } else {
      // Direct API fallback with conversation history & TTS speech
      let fullAccumulated = '';
      const historySnapshot = [...conversationHistoryRef.current];
      api.streamChatMessage(clean, historySnapshot, patientContext || {}, curLang, {
        onMeta: (meta) => {
          setUrgencyInfo({ level: meta.urgency_level, badge: meta.badge_text, isEmergency: meta.is_emergency });
          if (meta.places && meta.places.length > 0) {
            setPlaces(meta.places);
          }
        },
        onChunk: (chunk) => {
          fullAccumulated += chunk;
          setLiveAiTranscript(prev => prev + chunk);
        },
        onDone: (data) => {
          isProcessingRef.current = false;
          setActiveSources(data.sources);
          setActiveFollowUps(data.follow_ups);
          if (data.places && data.places.length > 0) {
            setPlaces(data.places);
          }
          const finalReply = fullAccumulated.trim();
          if (finalReply) {
            conversationHistoryRef.current = [
              ...conversationHistoryRef.current,
              { id: `u_${Date.now()}`, role: 'user' as const, content: clean, timestamp: new Date().toISOString() },
              { id: `a_${Date.now()}`, role: 'assistant' as const, content: finalReply, timestamp: new Date().toISOString() }
            ].slice(-12);

            setStatus('speaking');
            speechEngine.speak(
              finalReply,
              curLang,
              () => setStatus('speaking'),
              () => {
                // Strict turn-by-turn: wait for user to initiate next turn
                setStatus('waiting');
              },
              (err) => {
                console.warn('[VoiceAgent] Speech playback failed:', err);
                setErrorMessage('Cheeku AI could not play the voice response. Please try Listen Again.');
                setStatus('waiting');
              }
            );
          } else {
            setStatus('waiting');
          }
        },
        onError: () => {
          isProcessingRef.current = false;
          setErrorMessage('Could not process your request. Please try again.');
          setStatus('waiting');
        }
      });
    }
  }, [patientContext, clearSentenceQueue, interruptAI]);

  // Note: Speaker-to-mic auto-VAD is intentionally disabled to prevent TTS feedback loops.
  // Users can click the VoiceOrb or "Stop Speaking" button to interrupt at any time.
  useEffect(() => {
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
  }, [status]);

  // ── Connect WebSocket voice session ──────────────────────────────────────
  const startSession = useCallback(async () => {
    setErrorMessage(null);
    setStatus('connecting');
    setLiveUserTranscript('');
    setLiveAiTranscript('');
    setActiveSources([]);
    setActiveFollowUps([]);
    setPlaces([]);
    clearSentenceQueue();

    // Mobile uses the HTTP chat/transcription flow directly. Avoid relying on
    // WebSocket support in mobile browsers and embedded webviews. The desktop
    // WebSocket + Web Speech path below is intentionally unchanged.
    if (speechEngine.isMobileDevice()) {
      setStatus('listening');
      startMicListening(selectedLangRef.current);
      return;
    }

    try {
      const host = window.location.host;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${host}/api/voice/ws`;

      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({
          type: 'configure',
          language: selectedLangRef.current,
          patient_context: patientContext || {}
        }));
        setStatus('listening');
        startMicListening(selectedLangRef.current);
      };



      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === 'state_change') {
          setStatus(msg.state);
          if (msg.state === 'thinking') {
            speechEngine.stopListening();
            listeningRef.current = false;
          }
        } else if (msg.type === 'emergency_alert') {
          setUrgencyInfo({ level: msg.urgency_level, badge: msg.badge_text, isEmergency: msg.is_emergency });
        } else if (msg.type === 'agent_sentence_ready') {
          setLiveAiTranscript(msg.full_text_so_far || '');
          enqueueSentence(msg.sentence);
        } else if (msg.type === 'agent_places_ready') {
          setPlaces(msg.places || []);
        } else if (msg.type === 'agent_speech_complete') {
          isProcessingRef.current = false;
          setLiveAiTranscript(msg.full_text);
          setActiveSources(msg.sources || []);
          setActiveFollowUps(msg.follow_ups || []);
          if (msg.places && msg.places.length > 0) {
            setPlaces(msg.places);
          }
          let checkCount = 0;
          const checkAndWait = () => {
            checkCount++;
            if ((sentenceQueueRef.current.length === 0 && !isTtsBusyRef.current) || checkCount > 40) {
              isTtsBusyRef.current = false;
              sentenceQueueRef.current = [];
              // Strict turn-by-turn: stop mic and wait for user to initiate next turn
              speechEngine.stopListening();
              listeningRef.current = false;
              setStatus('waiting');
            } else {
              setTimeout(checkAndWait, 200);
            }
          };
          checkAndWait();

        } else if (msg.type === 'agent_interrupted') {
          isProcessingRef.current = false;
          setLiveAiTranscript(msg.partial_text || '');
          setStatus('waiting');
        } else if (msg.type === 'barge_in_acknowledged') {
          isProcessingRef.current = false;
          setStatus('waiting');
        } else if (msg.type === 'error') {
          isProcessingRef.current = false;
          setErrorMessage(msg.message);
          setStatus('waiting');
        }
      };

      ws.onerror = () => {
        console.warn('WS fallback to direct HTTP');
        setStatus('listening');
        startMicListening(selectedLangRef.current);
      };

      ws.onclose = () => {
        if (statusRef.current !== 'idle') {
          setStatus('listening');
        }
      };

    } catch (e: any) {
      setStatus('listening');
      startMicListening(selectedLangRef.current);
    }
  }, [patientContext, startMicListening, enqueueSentence, clearSentenceQueue]);

  // ── End session ──────────────────────────────────────────────────────────
  const endSession = useCallback(() => {
    clearSentenceQueue();
    speechEngine.stopListening();
    listeningRef.current = false;
    isProcessingRef.current = false;
    conversationHistoryRef.current = [];
    if (socketRef.current) {
      try { socketRef.current.close(); } catch (_) {}
      socketRef.current = null;
    }
    setStatus('idle');
    setLiveUserTranscript('');
    setLiveAiTranscript('');
  }, [clearSentenceQueue]);

  // ── Mute toggle ──────────────────────────────────────────────────────────
  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const next = !prev;
      if (next) {
        speechEngine.stopListening();
        listeningRef.current = false;
      } else if (statusRef.current === 'listening') {
        startMicListening(selectedLangRef.current);
      }
      return next;
    });
  }, [startMicListening]);

  // ── Quick test simulation ────────────────────────────────────────────────
  const simulateVoicePrompt = useCallback((prompt: string) => {
    setLiveUserTranscript(prompt);
    handleUserSpeechFinal(prompt);
  }, [handleUserSpeechFinal]);

  const resetSession = useCallback(() => {
    // If the WebSocket is not connected, establish a new session which will configure and start mic.
    if (!socketRef.current) {
      startSession();
      return;
    }
    clearSentenceQueue();
    isTtsBusyRef.current = false;
    sentenceQueueRef.current = [];
    setStatus('listening');
    setLiveUserTranscript('');
    if (!isMutedRef.current) startMicListening(selectedLangRef.current);
  }, [clearSentenceQueue, startMicListening, startSession]);

  // ── Cleanup ──────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      clearSentenceQueue();
      speechEngine.stopListening();
      if (socketRef.current) {
        try { socketRef.current.close(); } catch (_) {}
      }
    };
  }, [clearSentenceQueue]);

  return {
    status,
    selectedLanguage,
    setVoiceLanguage,
    voiceGender,
    setVoiceGender,
    liveUserTranscript,
    liveAiTranscript,
    isMuted,
    errorMessage,
    clearError: () => setErrorMessage(null),
    activeSources,
    activeFollowUps,
    urgencyInfo,
    places,
    startSession,
    endSession,
    interruptAI,
    toggleMute,
    simulateVoicePrompt,
    resetSession
  };
}

