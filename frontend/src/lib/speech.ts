import { LanguageCode, LANGUAGES } from './translations';
import { api } from './api';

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
  private _mrChunkSequence: number = 0;
  private _mrNextTranscriptSequence: number = 0;
  private _mrTranscriptResults: Map<number, string> = new Map();
  private _mrTranscriptAccumulator: string = '';
  private _mrGeneration: number = 0;
  private mobileAudio: HTMLAudioElement | null = null;
  private mobileAudioUrl: string | null = null;
  private mobileAudioSource: AudioBufferSourceNode | null = null;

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

  public isMobileDevice(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIPadDesktopMode = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || isIPadDesktopMode;
  }

  private getMobileAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || !('Audio' in window)) return null;
    if (!this.mobileAudio) {
      this.mobileAudio = new Audio();
      this.mobileAudio.preload = 'auto';
      this.mobileAudio.setAttribute('playsinline', '');
      this.mobileAudio.setAttribute('webkit-playsinline', '');
    }
    return this.mobileAudio;
  }

  /** Unlock phone audio playback from a real tap/click. */
  public unlockMobileAudio() {
    if (!this.isMobileDevice()) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      try {
        if (!this.audioContext) this.audioContext = new AudioCtx();
        if (this.audioContext.state === 'suspended') {
          void this.audioContext.resume().catch((error) => {
            console.warn('[Mobile TTS] Could not unlock Web Audio:', error);
          });
        }
      } catch (error) {
        console.warn('[Mobile TTS] Web Audio unlock failed; using HTML audio fallback:', error);
      }
    }

    const audio = this.getMobileAudioElement();
    if (!audio || AudioCtx) return;

    const sampleRate = 8000;
    const sampleCount = 800;
    const pcmBytes = sampleCount * 2;
    const wav = new ArrayBuffer(44 + pcmBytes);
    const view = new DataView(wav);
    const writeText = (offset: number, value: string) => {
      for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
    };
    writeText(0, 'RIFF');
    view.setUint32(4, 36 + pcmBytes, true);
    writeText(8, 'WAVE');
    writeText(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeText(36, 'data');
    view.setUint32(40, pcmBytes, true);

    const silentUrl = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
    audio.volume = 0;
    audio.src = silentUrl;
    audio.load();
    const unlockPromise = audio.play();
    if (unlockPromise && typeof unlockPromise.then === 'function') {
      unlockPromise.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.volume = 1;
        audio.removeAttribute('src');
        audio.load();
        URL.revokeObjectURL(silentUrl);
      }).catch(() => {
        audio.volume = 1;
        URL.revokeObjectURL(silentUrl);
      });
    } else {
      audio.volume = 1;
      URL.revokeObjectURL(silentUrl);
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
    const resumeMobileMic = () => {
      if (this.isMobileDevice() && this.onResultCallback && this.onErrorCallback) {
        void this.startListening(lang, this.onResultCallback, this.onErrorCallback);
      }
    };
    this.speak(
      msg,
      lang,
      undefined,
      resumeMobileMic,
      (error) => {
        this.onErrorCallback?.(error);
        resumeMobileMic();
      }
    );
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

    // Phones use the app's Gemini transcription path instead of fragile
    // continuous Web Speech implementations. Desktop behavior is unchanged.
    if (this.isMobileDevice()) {
      this.shouldKeepListening = false;
      if (this.recognition && this.isListening) {
        try { this.recognition.abort(); } catch (_) {}
      }
      this.isListening = false;
      await this._startMediaRecorderFallback(lang);
      return;
    }

    if (!this.recognition) {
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
        console.warn('[SpeechEngine] Could not start Web Speech recognition:', e);
        this.onErrorCallback?.('speech-recognition-start-failed');
      }
    }

    await this.initMicrophoneAnalyser();
  }

  // ── Gemini MediaRecorder Fallback ────────────────────────────────────────
  // Used automatically when Web Speech API fails with "network" error (IDE browser).
  // Records audio in 3-second chunks, sends each to /api/voice/transcribe (Gemini).

  private async _startMediaRecorderFallback(lang: LanguageCode) {
    if (this._usingMrFallback) return;
    this._mrSilenceCount = 0;
    this._mrLastTranscript = '';
    this._mrGeneration++;
    this._mrChunkSequence = 0;
    this._mrNextTranscriptSequence = 0;
    this._mrTranscriptResults.clear();
    this._mrTranscriptAccumulator = '';

    if (typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined') {
      this._usingMrFallback = false;
      this.onErrorCallback?.('media-recorder-unsupported');
      return;
    }

    this._usingMrFallback = true;
    console.info('[MediaRecorder] Starting Gemini audio transcription fallback');

    try {
      const stream = this.micStream || await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
      this._mrStream = stream;
      if (!this.micStream) this.micStream = stream;
      await this.initMicrophoneAnalyser();
      this._startMrRecordingCycle(lang, this._mrGeneration);
    } catch (e: any) {
      this._usingMrFallback = false;
      console.warn('[MediaRecorder] Could not access microphone:', e);
      if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError' || e.name === 'SecurityError') {
        this.onErrorCallback?.('not-allowed');
      } else if (e.name === 'NotFoundError' || e.name === 'DevicesNotFoundError') {
        this.onErrorCallback?.('audio-capture');
      } else {
        this.onErrorCallback?.('mobile-microphone-start-failed');
      }
    }
  }

  private _startMrRecordingCycle(lang: LanguageCode, generation: number) {
    if (!this._usingMrFallback || generation !== this._mrGeneration || !this._mrStream) return;
    if (typeof MediaRecorder === 'undefined') {
      this._usingMrFallback = false;
      this.onErrorCallback?.('media-recorder-unsupported');
      return;
    }

    // iOS Safari commonly records MP4; Android Chrome commonly records WebM.
    const preferredMimes = [
      'audio/mp4',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/ogg',
      'audio/aac'
    ];
    let chosenMime = '';
    try {
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        chosenMime = preferredMimes.find(mime => MediaRecorder.isTypeSupported(mime)) || '';
      }
    } catch (_) {}

    this._mrChunks = [];
    let recorder: MediaRecorder;
    try {
      recorder = chosenMime
        ? new MediaRecorder(this._mrStream, { mimeType: chosenMime })
        : new MediaRecorder(this._mrStream);
    } catch (error) {
      console.warn('[MediaRecorder] Preferred MIME unavailable; using browser default:', error);
      try {
        recorder = new MediaRecorder(this._mrStream);
      } catch (_) {
        this._usingMrFallback = false;
        this.onErrorCallback?.('media-recorder-unsupported');
        return;
      }
    }

    this._mediaRecorder = recorder;
    const actualMime = recorder.mimeType || chosenMime || 'audio/webm';

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) this._mrChunks.push(event.data);
    };
    recorder.onerror = (event: any) => {
      console.warn('[MediaRecorder] Recording error:', event?.error || event);
      this._stopMediaRecorderFallback();
      this.onErrorCallback?.('mobile-recording-failed');
    };
    recorder.onstop = () => {
      if (!this._usingMrFallback || generation !== this._mrGeneration || this.isSpeakingQueue) return;
      const blob = new Blob(this._mrChunks, { type: actualMime });
      this._mrChunks = [];
      const sequence = this._mrChunkSequence++;

      // Start the next recording immediately. Do not leave a 1–3 second
      // microphone gap while Gemini transcribes the previous audio chunk.
      if (this._usingMrFallback && !this.isSpeakingQueue) {
        this._startMrRecordingCycle(lang, generation);
      }
      void this._sendChunkToGemini(blob, lang, actualMime, sequence, generation);
    };

    try {
      recorder.start();
      this._mrPollTimer = setTimeout(() => {
        if (recorder.state === 'recording') {
          try { recorder.stop(); } catch (_) {}
        }
      }, 3000);
    } catch (error) {
      console.warn('[MediaRecorder] Could not start recording:', error);
      this._stopMediaRecorderFallback();
      this.onErrorCallback?.('mobile-recording-failed');
    }
  }

  private mergeMobileTranscript(existing: string, incoming: string): string {
    const current = existing.trim();
    const next = incoming.trim();
    if (!current) return next;
    if (!next) return current;

    const currentNorm = current.toLowerCase();
    const nextNorm = next.toLowerCase();
    if (currentNorm === nextNorm || currentNorm.includes(nextNorm)) return current;
    if (nextNorm.includes(currentNorm)) return next;

    const currentWords = current.split(/\s+/);
    const nextWords = next.split(/\s+/);
    const maxOverlap = Math.min(currentWords.length, nextWords.length, 12);
    let overlap = 0;
    for (let count = maxOverlap; count > 0; count--) {
      const tail = currentWords.slice(-count).join(' ').toLowerCase();
      const head = nextWords.slice(0, count).join(' ').toLowerCase();
      if (tail === head) {
        overlap = count;
        break;
      }
    }
    return [...currentWords, ...nextWords.slice(overlap)].join(' ').trim();
  }

  private queueMobileTranscriptResult(sequence: number, transcript: string, generation: number) {
    if (!this._usingMrFallback || generation !== this._mrGeneration) return;
    this._mrTranscriptResults.set(sequence, transcript);

    // API requests can finish out of order; process chunk transcripts in the
    // same chronological order in which the recorder captured them.
    while (this._mrTranscriptResults.has(this._mrNextTranscriptSequence)) {
      const chunkText = (this._mrTranscriptResults.get(this._mrNextTranscriptSequence) || '').trim();
      this._mrTranscriptResults.delete(this._mrNextTranscriptSequence);
      this._mrNextTranscriptSequence++;

      if (!chunkText || chunkText.toUpperCase() === 'SILENCE') {
        this._mrSilenceCount++;
        if (this._mrTranscriptAccumulator && this._mrSilenceCount >= 1) {
          if (this.silenceTimer) clearTimeout(this.silenceTimer);
          this.silenceTimer = setTimeout(() => {
            if (!this._usingMrFallback || this.isSpeakingQueue) return;
            const finalText = this._mrTranscriptAccumulator.trim();
            this._mrTranscriptAccumulator = '';
            this._mrLastTranscript = '';
            if (finalText.length > 1) this.onResultCallback?.(finalText, true);
          }, 900);
        }
        continue;
      }

      this._mrSilenceCount = 0;
      const merged = this.mergeMobileTranscript(this._mrTranscriptAccumulator, chunkText);
      if (!merged || merged === this._mrTranscriptAccumulator) continue;

      this._mrTranscriptAccumulator = merged;
      this._mrLastTranscript = chunkText;
      this.onResultCallback?.(merged, false);

      if (this.silenceTimer) clearTimeout(this.silenceTimer);
      // A chunk is three seconds long. Keep listening through the next chunk
      // instead of treating the recorder's stop event as the user's pause.
      this.silenceTimer = setTimeout(() => {
        if (!this._usingMrFallback || this.isSpeakingQueue) return;
        const finalText = this._mrTranscriptAccumulator.trim();
        this._mrTranscriptAccumulator = '';
        this._mrLastTranscript = '';
        if (finalText.length > 1) this.onResultCallback?.(finalText, true);
      }, 6500);
    }
  }

  private async _sendChunkToGemini(blob: Blob, lang: LanguageCode, mime: string, sequence: number, generation: number) {
    try {
      if (!this._usingMrFallback || generation !== this._mrGeneration || this.isSpeakingQueue) return;
      if (!blob.size || blob.size < 500) {
        this.queueMobileTranscriptResult(sequence, '', generation);
        return;
      }

      const data = await api.transcribeVoice(blob, lang, mime);
      if (generation !== this._mrGeneration) return;
      if (data.error) {
        console.warn('[MediaRecorder] Transcription service error:', data.error);
        this._stopMediaRecorderFallback();
        this.onErrorCallback?.('transcription-failed');
        return;
      }

      const transcript: string = (data.transcript || '').trim();
      this.queueMobileTranscriptResult(sequence, transcript, generation);
    } catch (error) {
      if (generation !== this._mrGeneration) return;
      console.warn('[MediaRecorder] Transcription request failed:', error);
      this._stopMediaRecorderFallback();
      this.onErrorCallback?.('transcription-failed');
    }
  }

  private _stopMediaRecorderFallback() {
    this._mrGeneration++;
    this._usingMrFallback = false;
    if (this._mrPollTimer) { clearTimeout(this._mrPollTimer); this._mrPollTimer = null; }
    if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') {
      try { this._mediaRecorder.stop(); } catch (_) {}
    }
    this._mediaRecorder = null;
    this._mrChunks = [];
    this._mrTranscriptResults.clear();
    this._mrTranscriptAccumulator = '';
    this._mrLastTranscript = '';
    this._mrChunkSequence = 0;
    this._mrNextTranscriptSequence = 0;
    if (this._mrStream) {
      this._mrStream.getTracks().forEach(t => t.stop());
      if (this.micStream === this._mrStream) this.micStream = null;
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
    // Mobile uses server-generated audio and does not depend on browser TTS support.
    if (!this.isMobileDevice() && !this.isSpeechSynthesisSupported()) {
      onError?.("Speech synthesis not supported.");
      return;
    }

    // Stop microphone capture while AI is speaking to prevent feedback loops
    this.stopListening();

    // Cancel only the desktop browser speech queue; mobile uses HTMLAudioElement.
    if (this.isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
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

  private playNextMobileSentence(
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
      const sentence = this.sentenceQueue.shift()!;
      let blobUrl: string | null = null;
      let finished = false;
      let watchdog: ReturnType<typeof setTimeout> | null = null;

      const finish = (continueQueue: boolean) => {
        if (finished) return;
        finished = true;
        if (watchdog) clearTimeout(watchdog);

        if (this.mobileAudioSource) {
          this.mobileAudioSource.onended = null;
          try { this.mobileAudioSource.stop(); } catch (_) {}
          this.mobileAudioSource = null;
        }
        if (this.mobileAudio) {
          this.mobileAudio.onended = null;
          this.mobileAudio.onerror = null;
        }
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        this.mobileAudioUrl = null;

        if (continueQueue) {
          this.playNextMobileSentence(lang, undefined, onEnd, onError);
        } else {
          this.sentenceQueue = [];
          this.isSpeakingQueue = false;
          onEnd?.();
        }
      };

      try {
        const audioBlob = await api.synthesizeVoice(sentence, lang, this.voiceGender);

        // Prefer a user-unlocked Web Audio context on phones. It avoids the
        // delayed HTMLMediaElement autoplay restriction after the TTS request.
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          try {
            if (!this.audioContext) this.audioContext = new AudioCtx();
            if (this.audioContext.state === 'suspended') {
              await this.audioContext.resume();
            }
            const audioBuffer = await this.audioContext.decodeAudioData(
              await audioBlob.arrayBuffer()
            );
            const source = this.audioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(this.audioContext.destination);
            this.mobileAudioSource = source;
            source.onended = () => {
              if (this.mobileAudioSource === source) this.mobileAudioSource = null;
              finish(true);
            };
            watchdog = setTimeout(() => {
              onError?.('mobile-audio-playback-timeout');
              finish(false);
            }, Math.max(45000, audioBuffer.duration * 1000 + 5000));
            source.start(0);
            onStart?.();
            return;
          } catch (webAudioError) {
            console.warn('[Mobile TTS] Web Audio playback unavailable; trying HTML audio:', webAudioError);
          }
        }

        // Compatibility fallback for browsers without working Web Audio.
        const audio = this.getMobileAudioElement();
        if (!audio) throw new Error('Mobile audio playback is unavailable.');

        blobUrl = URL.createObjectURL(audioBlob);
        this.mobileAudioUrl = blobUrl;
        audio.pause();
        audio.src = blobUrl;
        audio.volume = 1;
        audio.setAttribute('playsinline', '');
        audio.setAttribute('webkit-playsinline', '');
        audio.load();

        audio.onended = () => finish(true);
        audio.onerror = () => {
          onError?.('mobile-audio-playback-failed');
          finish(false);
        };
        watchdog = setTimeout(() => {
          onError?.('mobile-audio-playback-timeout');
          finish(false);
        }, 45000);

        try {
          await audio.play();
          onStart?.();
        } catch (playError: any) {
          console.warn('[Mobile TTS] Playback was blocked:', playError);
          onError?.(playError?.name === 'NotAllowedError' ? 'tap-to-enable-audio' : 'mobile-audio-playback-failed');
          finish(false);
        }
      } catch (error) {
        console.warn('[Mobile TTS] Voice synthesis failed:', error);
        onError?.('mobile-tts-failed');
        finish(false);
      }
    })();
  }

  private playNextSentence(
    lang: LanguageCode,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: (err: string) => void
  ) {
    void (async () => {
      if (this.isMobileDevice()) {
      this.playNextMobileSentence(lang, onStart, onEnd, onError);
      return;
    }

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
    if (this.mobileAudioSource) {
      this.mobileAudioSource.onended = null;
      try { this.mobileAudioSource.stop(); } catch (_) {}
      this.mobileAudioSource = null;
    }
    if (this.mobileAudio) {
      this.mobileAudio.pause();
      this.mobileAudio.onended = null;
      this.mobileAudio.onerror = null;
      this.mobileAudio.removeAttribute('src');
      this.mobileAudio.load();
    }
    if (this.mobileAudioUrl) {
      URL.revokeObjectURL(this.mobileAudioUrl);
      this.mobileAudioUrl = null;
    }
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
