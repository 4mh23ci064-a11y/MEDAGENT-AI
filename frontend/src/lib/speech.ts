import { LanguageCode, LANGUAGES } from './translations';

export type VoiceGender = 'female' | 'male';

export class SpeechEngine {
  private recognition: any = null;
  private isListening: boolean = false;
  private shouldKeepListening: boolean = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private sentenceQueue: string[] = [];
  private isSpeakingQueue: boolean = false;
  private silenceTimer: any = null;
  private currentTranscript: string = '';
  private onResultCallback: ((transcript: string, isFinal: boolean) => void) | null = null;
  private onErrorCallback: ((err: string) => void) | null = null;
  private activeLang: LanguageCode = 'en';
  private voiceGender: VoiceGender = 'female';
  private _lastNetworkErrorMs: number = 0;
  private _networkRetryTimer: any = null;

  // ── Gemini MediaRecorder fallback (for IDE / sandboxed browsers) ──────────
  private _mediaRecorder: MediaRecorder | null = null;
  private _mrChunks: BlobPart[] = [];
  private _mrPollTimer: any = null;
  private _mrStream: MediaStream | null = null;
  private _usingMrFallback: boolean = false;
  private _mrSilenceCount: number = 0;         // consecutive silent polls
  private _mrLastTranscript: string = '';       // debounce identical results

  constructor() {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.setupRecognitionListeners();
      }

      // Preload browser voices
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.getVoices();
        };
      }
    }
  }

  public setVoiceGender(gender: VoiceGender) {
    this.voiceGender = gender;
  }

  public getVoiceGender(): VoiceGender {
    return this.voiceGender;
  }

  public previewVoiceGender(gender: VoiceGender, lang: LanguageCode) {
    this.setVoiceGender(gender);
    const messages: Record<LanguageCode, { male: string; female: string }> = {
      en: { male: "Male voice selected.", female: "Female voice selected." },
      kn: { male: "ಪುರುಷ ಧ್ವನಿ ಸಕ್ರಿಯವಾಗಿದೆ.", female: "ಮಹಿಳಾ ಧ್ವನಿ ಸಕ್ರಿಯವಾಗಿದೆ." },
      hi: { male: "पुरुष आवाज चुनी गई है।", female: "महिला आवाज चुनी गई है।" },
      ta: { male: "ஆண் குரல் தேர்ந்தெடுக்கப்பட்டது.", female: "பெண் குரல் தேர்ந்தெடுக்கப்பட்டது." },
      te: { male: "పురుష స్వరం ఎంపిక చేయబడింది.", female: "స్త్రీ స్వరం ఎంపిక చేయబడింది." },
      ml: { male: "പുരുഷ ശബ്ദം തിരഞ്ഞെടുത്തു.", female: "സ്ത്രീ ശബ്ദം തിരഞ്ഞെടുത്തു." }
    };
    const msg = messages[lang]?.[gender] || messages.en[gender];
    this.speak(msg, lang);
  }


  private setupRecognitionListeners() {
    if (!this.recognition) return;

    this.recognition.onresult = (event: any) => {
      if (this.isSpeakingQueue || !this.shouldKeepListening) return;
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const item = event.results[i];
        if (item.isFinal) {
          finalChunk += item[0].transcript;
        } else {
          interim += item[0].transcript;
        }
      }

      const combined = (this.currentTranscript + ' ' + (finalChunk || interim)).trim();
      
      if (combined) {
        // Emit live interim text for sub-second UI subtitle display
        this.onResultCallback?.(combined, false);

        // VAD: Reset 850ms silence debounce timer to quickly finalize turns without browser delays
        if (this.silenceTimer) clearTimeout(this.silenceTimer);
        this.silenceTimer = setTimeout(() => {
          if (combined.trim().length > 1) {
            const finalSpeech = combined.trim();
            this.currentTranscript = '';
            this.onResultCallback?.(finalSpeech, true);
          }
        }, 850);
      }

      if (finalChunk) {
        this.currentTranscript = combined;
      }
    };

    this.recognition.onerror = (event: any) => {
      console.warn("Speech recognition error:", event.error);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        this.shouldKeepListening = false;
        this.isListening = false;
        this.onErrorCallback?.('not-allowed');
      } else if (event.error === 'audio-capture') {
        this.shouldKeepListening = false;
        this.isListening = false;
        this.onErrorCallback?.('audio-capture');
      } else if (event.error === 'network') {
        // Web Speech API needs cloud connection — not available in IDE preview.
        // Switch seamlessly to Gemini MediaRecorder fallback instead.
        this.shouldKeepListening = false;
        this.isListening = false;
        if (this._networkRetryTimer) {
          clearTimeout(this._networkRetryTimer);
          this._networkRetryTimer = null;
        }
        // Activate Gemini audio fallback automatically
        console.info('[SpeechEngine] Web Speech API unavailable — switching to Gemini audio transcription fallback');
        this._startMediaRecorderFallback(this.activeLang);
        return;
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        this.onErrorCallback?.(event.error);
      }
    };

    this.recognition.onend = () => {
      this.isListening = false;
      // Auto-restart loop while active to prevent Chrome/Edge speech drops
      if (this.shouldKeepListening) {
        try {
          this.recognition.start();
          this.isListening = true;
        } catch (e) {
          // If restart fails, stop trying until user clicks Listen Now
          this.shouldKeepListening = false;
        }
      }
    };
  }

  public isSpeechRecognitionSupported(): boolean {
    return !!this.recognition;
  }

  public isSpeechSynthesisSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  public async startListening(
    lang: LanguageCode,
    onResult: (transcript: string, isFinal: boolean) => void,
    onError: (err: string) => void
  ) {
    this.activeLang = lang;
    this.onResultCallback = onResult;
    this.onErrorCallback = onError;
    this.shouldKeepListening = true;
    this.currentTranscript = '';

    if (!this.recognition) {
      // No Web Speech API at all — go straight to Gemini MediaRecorder fallback
      console.info('[SpeechEngine] No Web Speech API — using Gemini audio transcription');
      await this._startMediaRecorderFallback(lang);
      return;
    }

    const langObj = LANGUAGES.find(l => l.code === lang);
    this.recognition.lang = langObj?.speechCode || 'en-US';

    if (!this.isListening) {
      try {
        this.recognition.start();
        this.isListening = true;
      } catch (e: any) {
        // Already started or busy
      }
    }

    await this.initMicrophoneAnalyser();
  }

  // ── Gemini MediaRecorder Fallback ────────────────────────────────────────
  // Used automatically when Web Speech API fails with "network" error (IDE browser).
  // Records audio in 3-second chunks, sends each to /api/voice/transcribe (Gemini).

  private async _startMediaRecorderFallback(lang: LanguageCode) {
    if (this._usingMrFallback) return; // Already running
    this._usingMrFallback = true;
    this._mrSilenceCount = 0;
    this._mrLastTranscript = '';
    console.info('[MediaRecorder] Starting Gemini audio transcription fallback');

    try {
      // Reuse existing mic stream if already open (avoids double permission request)
      const stream = this.micStream || await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
      this._mrStream = stream;

      // Wire stream into mic analyser for the volume bar animation
      if (!this.micStream) {
        this.micStream = stream;
      }
      // Always (re)init analyser if needed
      await this.initMicrophoneAnalyser();

      this._startMrRecordingCycle(lang);
    } catch (e: any) {
      this._usingMrFallback = false;
      console.warn('[MediaRecorder] Could not access microphone:', e);
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        this.onErrorCallback?.('not-allowed');
      } else {
        this.onErrorCallback?.('audio-capture');
      }
    }
  }

  private _startMrRecordingCycle(lang: LanguageCode) {
    if (!this._usingMrFallback || !this._mrStream) return;

    // Pick best supported MIME
    const preferredMimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'];
    let chosenMime = 'audio/webm';
    for (const m of preferredMimes) {
      if (MediaRecorder.isTypeSupported(m)) { chosenMime = m; break; }
    }

    this._mrChunks = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(this._mrStream, { mimeType: chosenMime });
    } catch (e) {
      recorder = new MediaRecorder(this._mrStream);
    }
    this._mediaRecorder = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this._mrChunks.push(e.data);
    };

    recorder.onstop = async () => {
      if (!this._usingMrFallback || this.isSpeakingQueue) return;
      const blob = new Blob(this._mrChunks, { type: chosenMime });
      this._mrChunks = [];
      await this._sendChunkToGemini(blob, lang, chosenMime);
      // Start next cycle only if still listening and not speaking
      if (this._usingMrFallback && !this.isSpeakingQueue) {
        this._startMrRecordingCycle(lang);
      }
    };

    recorder.start();
    // Stop after 3 seconds to send a chunk
    this._mrPollTimer = setTimeout(() => {
      if (recorder.state === 'recording') {
        try { recorder.stop(); } catch (_) {}
      }
    }, 3000);
  }

  private async _sendChunkToGemini(blob: Blob, lang: LanguageCode, mime: string) {
    try {
      if (!this._usingMrFallback || this.isSpeakingQueue) return;
      const form = new FormData();
      // Strip codec suffix for MIME in filename/type
      const simpleMime = mime.split(';')[0];
      const ext = simpleMime.includes('ogg') ? 'ogg' : 'webm';
      form.append('file', blob, `audio.${ext}`);
      form.append('language', lang);

      const res = await fetch('/api/voice/transcribe', { method: 'POST', body: form });
      if (!res.ok || !this._usingMrFallback || this.isSpeakingQueue) return;
      const data = await res.json();
      const transcript: string = (data.transcript || '').trim();

      if (!transcript || transcript === this._mrLastTranscript) {
        this._mrSilenceCount++;
        return;
      }
      this._mrSilenceCount = 0;
      this._mrLastTranscript = transcript;

      // Show live interim text
      this.onResultCallback?.(transcript, false);

      // Fire final after a brief pause (simulates browser VAD)
      if (this.silenceTimer) clearTimeout(this.silenceTimer);
      this.silenceTimer = setTimeout(() => {
        if (!this._usingMrFallback || this.isSpeakingQueue) return;
        this._mrLastTranscript = '';
        this.onResultCallback?.(transcript, true);
      }, 600);

    } catch (e) {
      console.warn('[MediaRecorder] Transcription request failed:', e);
    }
  }

  private _stopMediaRecorderFallback() {
    this._usingMrFallback = false;
    if (this._mrPollTimer) { clearTimeout(this._mrPollTimer); this._mrPollTimer = null; }
    if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') {
      try { this._mediaRecorder.stop(); } catch (_) {}
    }
    this._mediaRecorder = null;
    this._mrChunks = [];
    if (this._mrStream) {
      this._mrStream.getTracks().forEach(t => t.stop());
      this._mrStream = null;
    }
  }

  public isUsingFallback(): boolean { return this._usingMrFallback; }

  // ── Stop Listening (covers both Web Speech API and MediaRecorder) ─────────
  public stopListening() {
    this.shouldKeepListening = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    // Stop Web Speech API
    if (this.recognition && this.isListening) {
      try { this.recognition.stop(); } catch (e) {}
      this.isListening = false;
    }
    // Stop MediaRecorder fallback
    this._stopMediaRecorderFallback();
    // Release mic stream
    if (this.micStream) {
      this.micStream.getTracks().forEach(t => t.stop());
      this.micStream = null;
    }
  }

  public speak(
    text: string,
    lang: LanguageCode,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: (err: string) => void
  ) {
    if (!this.isSpeechSynthesisSupported()) {
      onError?.("Speech synthesis not supported.");
      return;
    }

    // Stop microphone capture while AI is speaking to prevent feedback loops
    this.stopListening();

    // Instant cancellation of previous speech
    window.speechSynthesis.cancel();
    this.sentenceQueue = [];
    this.isSpeakingQueue = false;

    // Clean text of markdown and expand medical abbreviations for natural TTS pronunciation
    const cleanText = text
      .replace(/[\*\_~`#>]/g, '')
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
      .replace(/🚨|⚠️|🔴|🟡|🟢|🟠|💊|🩺|📄|💬|🎙|👨|👩|📍|★/g, '')
      .replace(/\b(\d+(?:\.\d+)?)\s*mg\b/gi, '$1 milligrams')
      .replace(/\b(\d+(?:\.\d+)?)\s*mcg\b/gi, '$1 micrograms')
      .replace(/\b(\d+(?:\.\d+)?)\s*bpm\b/gi, '$1 beats per minute')
      .replace(/\bmmHg\b/gi, 'millimeters of mercury')
      .replace(/\bSpO2\b/gi, 'oxygen saturation')
      .replace(/\bHbA1c\b/gi, 'H B A 1 C')
      .replace(/\n+/g, '. ')
      .trim();

    if (!cleanText) {
      onEnd?.();
      return;
    }

    // Split into sentences for low-latency streaming utterance queue
    const sentences = cleanText
      .split(/(?<=[.?!])\s+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);

    if (sentences.length === 0) {
      onEnd?.();
      return;
    }

    this.sentenceQueue = sentences;
    this.playNextSentence(lang, onStart, onEnd, onError);
  }

  private async waitForVoices(): Promise<SpeechSynthesisVoice[]> {
    if (!this.isSpeechSynthesisSupported()) return [];

    const synthesis = window.speechSynthesis;
    let voices = synthesis.getVoices();
    if (voices.length > 0) return voices;

    // Mobile browsers (especially Safari and Android WebView) may populate
    // their voice list asynchronously after the first getVoices() call.
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        try {
          (synthesis as any).removeEventListener?.('voiceschanged', onVoicesChanged);
        } catch (_) {}
        resolve();
      };
      const onVoicesChanged = () => {
        if (synthesis.getVoices().length > 0) finish();
      };
      const timeout = setTimeout(finish, 1400);

      try {
        (synthesis as any).addEventListener?.('voiceschanged', onVoicesChanged);
        synthesis.getVoices();
      } catch (_) {
        finish();
      }
    });

    voices = synthesis.getVoices();
    return voices;
  }

  private isLikelyMaleVoice(voice: SpeechSynthesisVoice): boolean {
    const identity = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
    // Voice names/URIs are the only gender hint exposed by the browser API.
    // Include common Apple, Google/Android and Microsoft voice names.
    return /(^|[^a-z])(male|david|daniel|alex|fred|ralph|tom|oliver|arthur|guy|mark|george|james|richard|michael|thomas|aaron|lee|jorge|stefan|ravi|andrew|brian|chris)(?=$|[^a-z])/.test(identity)
      && !/(^|[^a-z])(female|zira|susan|samantha|victoria|karen|hazel|catherine|heera|priya|swara|geeta|meera|veena|kalpana)(?=$|[^a-z])/.test(identity);
  }

  private playNextSentence(
    lang: LanguageCode,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: (err: string) => void
  ) {
    void (async () => {
      if (this.sentenceQueue.length === 0) {
        this.isSpeakingQueue = false;
        onEnd?.();
        return;
      }

      this.isSpeakingQueue = true;
      const voices = await this.waitForVoices();
      if (this.sentenceQueue.length === 0) {
        this.isSpeakingQueue = false;
        onEnd?.();
        return;
      }

      const sentence = this.sentenceQueue.shift()!;
      const utterance = new SpeechSynthesisUtterance(sentence);
      const langObj = LANGUAGES.find(l => l.code === lang);
      utterance.lang = langObj?.speechCode || 'en-US';
      utterance.volume = 1;

      const targetLang = (langObj?.speechCode || 'en-US').toLowerCase();
      const langPrefix = targetLang.slice(0, 2);
      const normalizedVoiceLang = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace(/_/g, '-');
      const languageVoices = voices.filter(voice => {
        const voiceLang = normalizedVoiceLang(voice);
        return voiceLang === targetLang || voiceLang.startsWith(`${langPrefix}-`);
      });

      let chosenVoice: SpeechSynthesisVoice | undefined;
      let confirmedMaleVoice = false;

      if (this.voiceGender === 'male') {
        // Prefer a male voice for the selected language. Never silently choose
        // a known female voice just because it is first in the browser list.
        chosenVoice = languageVoices.find(voice => this.isLikelyMaleVoice(voice));
        confirmedMaleVoice = !!chosenVoice;

        // English male system voices are a useful fallback for English locales.
        if (!chosenVoice && langPrefix === 'en') {
          chosenVoice = voices.find(voice => this.isLikelyMaleVoice(voice));
          confirmedMaleVoice = !!chosenVoice;
        }

        // If the OS does not expose gender metadata or a male voice for this
        // language, keep the requested language and lower pitch distinctly.
        if (!chosenVoice) {
          chosenVoice = languageVoices[0] || voices.find(voice => normalizedVoiceLang(voice) === targetLang) || voices[0];
        }
      } else {
        const femaleKeywords = ['female', 'zira', 'susan', 'samantha', 'victoria', 'karen', 'hazel', 'catherine', 'heera', 'priya', 'swara', 'geeta', 'meera', 'veena', 'kalpana'];
        chosenVoice = languageVoices.find(voice => {
          const identity = `${voice.name || ''} ${voice.voiceURI || ''}`.toLowerCase();
          return femaleKeywords.some(keyword => identity.includes(keyword));
        }) || languageVoices[0] || voices.find(voice => normalizedVoiceLang(voice) === targetLang) || voices[0];
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }

      // Browser speech APIs do not expose a standardized voice-gender field.
      // When no male voice can be identified, use a lower-pitch fallback rather
      // than the previous default (often female) voice at near-normal pitch.
      if (this.voiceGender === 'male') {
        utterance.pitch = confirmedMaleVoice ? 0.92 : 0.62;
        utterance.rate = 0.98;
      } else {
        utterance.pitch = 1.12;
        utterance.rate = 1.03;
      }

      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      let isFinished = false;
      const finishUtterance = () => {
        if (isFinished) return;
        isFinished = true;
        if (watchdog) clearTimeout(watchdog);
        this.playNextSentence(lang, undefined, onEnd, onError);
      };

      // Keep the existing queue watchdog and turn-by-turn speech flow.
      const watchdog = setTimeout(() => {
        finishUtterance();
      }, 8000);

      utterance.onstart = () => {
        onStart?.();
      };

      utterance.onend = () => {
        finishUtterance();
      };

      utterance.onerror = (event) => {
        if (event.error !== 'interrupted' && event.error !== 'canceled') {
          onError?.(event.error);
        }
        finishUtterance();
      };

      this.currentUtterance = utterance;
      try {
        window.speechSynthesis.speak(utterance);
      } catch (_) {
        finishUtterance();
      }
    })().catch((error) => {
      console.warn('[SpeechEngine] Could not start speech:', error);
      this.isSpeakingQueue = false;
      onError?.('speech-start-failed');
      onEnd?.();
    });
  }

  public stopSpeaking() {
    this.sentenceQueue = [];
    this.isSpeakingQueue = false;
    if (this.isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
      this.currentUtterance = null;
    }
  }

  private async initMicrophoneAnalyser() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      // Use existing stream if available (from MediaRecorder or previous call)
      if (!this.micStream) {
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        if (!this.audioContext) {
          this.audioContext = new AudioCtx();
        }
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }
        if (!this.analyser && this.micStream) {
          const source = this.audioContext.createMediaStreamSource(this.micStream);
          this.analyser = this.audioContext.createAnalyser();
          this.analyser.fftSize = 64;
          this.analyser.smoothingTimeConstant = 0.8;
          source.connect(this.analyser);
        }
      }
    } catch (e: any) {
      console.warn("Could not initialize microphone audio analyser:", e);
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
        this.onErrorCallback?.('not-allowed');
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        this.onErrorCallback?.('audio-capture');
      }
    }
  }

  public getAudioFrequencyData(): Uint8Array | null {
    if (this.analyser) {
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(data);
      return data;
    }
    return null;
  }

  public getMicVolumeRMS(): number {
    const data = this.getAudioFrequencyData();
    if (!data || data.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i];
    }
    return Math.round(sum / data.length);
  }
}

export const speechEngine = new SpeechEngine();
