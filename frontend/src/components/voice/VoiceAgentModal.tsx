import React, { useState, useEffect } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  Hand,
  Sparkles,
  ShieldAlert,
  Zap,
  MapPin,
  Globe,
  UserCheck,
  Pill,
  Stethoscope,
  Info,
  Send,
  Copy,
  Check,
  RotateCcw,
  Play
} from 'lucide-react';
import { VoiceOrb } from './VoiceOrb';
import { useVoiceAgent, VoiceState } from '../../hooks/useVoiceAgent';
import { useLanguage } from '../../hooks/useLanguage';
import { LANGUAGES, LanguageCode } from '../../lib/translations';
import { speechEngine, VoiceGender } from '../../lib/speech';
import { HealthcarePlaceCard } from '../chat/HealthcarePlaceCard';

interface VoiceAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientContext?: any;
}

export const VoiceAgentModal: React.FC<VoiceAgentModalProps> = ({
  isOpen,
  onClose,
  patientContext,
}) => {
  const { t } = useLanguage();
  const {
    status,
    selectedLanguage,
    setVoiceLanguage,
    voiceGender,
    setVoiceGender,
    liveUserTranscript,
    liveAiTranscript,
    isMuted,
    errorMessage,
    clearError,
    urgencyInfo,
    places,
    startSession,
    endSession,
    interruptAI,
    toggleMute,
    simulateVoicePrompt,
    resetSession
  } = useVoiceAgent(patientContext);

  const [micLevel, setMicLevel] = useState<number>(0);
  const [typedQuery, setTypedQuery] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [activeCategory, setActiveCategory] = useState<'all' | 'tablet' | 'disease' | 'emergency'>('all');

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (typedQuery.trim()) {
      clearError();
      simulateVoicePrompt(typedQuery.trim());
      setTypedQuery('');
    }
  };

  const handleReplayAiSpeech = () => {
    if (liveAiTranscript.trim()) {
      speechEngine.speak(liveAiTranscript.trim(), selectedLanguage);
    }
  };

  const handleCopyAiTranscript = () => {
    if (liveAiTranscript.trim()) {
      navigator.clipboard.writeText(liveAiTranscript.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Monitor live mic volume for visual audio meter
  useEffect(() => {
    let interval: any = null;
    if (isOpen) {
      interval = setInterval(() => {
        const level = speechEngine.getMicVolumeRMS();
        setMicLevel(level);
      }, 70);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      startSession();
    } else {
      endSession();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Multilingual quick voice prompts for diseases & tablets
  const QUICK_PROMPTS_BY_LANG: Record<LanguageCode, { label: string; prompt: string; type: 'disease' | 'tablet' | 'emergency' }[]> = {
    en: [
      { label: "💊 Paracetamol / Dolo 650", prompt: "What is the correct dosage and precautions for Paracetamol Dolo 650 tablet?", type: 'tablet' },
      { label: "🦟 Dengue Warning Signs", prompt: "What are the warning signs, platelets level and self-care for Dengue fever?", type: 'disease' },
      { label: "💊 Metformin for Diabetes", prompt: "Tell me about Metformin tablet, its purpose, dosage and side effects", type: 'tablet' },
      { label: "💊 Pan 40 for Acidity", prompt: "How should Pantoprazole Pan 40 tablet be taken for acidity and GERD?", type: 'tablet' },
      { label: "💊 Azee 500 Antibiotic", prompt: "What is Azithromycin Azee 500 tablet used for and what is the course?", type: 'tablet' },
      { label: "💊 Amlodipine for High BP", prompt: "Tell me about Amlodipine tablet for controlling High Blood Pressure", type: 'tablet' },
      { label: "🩺 Malaria Symptoms & Care", prompt: "What are the symptoms and blood test needed for Malaria fever?", type: 'disease' },
      { label: "🩺 Typhoid Fever Diet", prompt: "What are the symptoms and home care precautions for Typhoid fever?", type: 'disease' },
      { label: "🩺 Asthma Inhaler Action", prompt: "What should I do during an asthma attack and wheezing episode?", type: 'disease' },
      { label: "💧 ORS for Dehydration", prompt: "How to prepare and take ORS solution for loose motions and diarrhea?", type: 'tablet' },
      { label: "❤️ Severe Chest Pain", prompt: "I feel crushing chest pressure radiating to my left arm and cold sweat", type: 'emergency' }
    ],
    kn: [
      { label: "💊 ಪ್ಯಾರಾಸಿಟಮಾಲ್ / ಡೋಲೋ 650", prompt: "ಜ್ವರ ಮತ್ತು ಮೈಕೈ ನೋವಿಗೆ ಪ್ಯಾರಾಸಿಟಮಾಲ್ ಡೋಲೋ 650 ಮಾತ್ರೆ ಪ್ರಮಾಣ ಮತ್ತು ಮುನ್ನೆಚ್ಚರಿಕೆ ಏನು?", type: 'tablet' },
      { label: "🦟 ಡೆಂಗ್ಯೂ ಜ್ವರ ಲಕ್ಷಣಗಳು", prompt: "ಡೆಂಗ್ಯೂ ಜ್ವರದ ಲಕ್ಷಣಗಳು, ಪ್ಲೇಟ್‌ಲೆಟ್ ಪ್ರಮಾಣ ಮತ್ತು ಎಚ್ಚರಿಕೆಯ ಚಿಹ್ನೆಗಳು ಯಾವುವು?", type: 'disease' },
      { label: "💊 ಮೆಟ್‌ಫಾರ್ಮಿನ್ ಶುಗರ್ ಮಾತ್ರೆ", prompt: "ಶುಗರ್ ಕಾಯಿಲೆಗೆ ಮೆಟ್‌ಫಾರ್ಮಿನ್ ಮಾತ್ರೆ ಹೇಗೆ ಬಳಸಬೇಕು ಮತ್ತು ಅಡ್ಡಪರಿಣಾಮಗಳೇನು?", type: 'tablet' },
      { label: "💊 ಪ್ಯಾನ್ 40 ಅಸಿಡಿಟಿ ಮಾತ್ರೆ", prompt: "ಅಸಿಡಿಟಿ ಮತ್ತು ಎದೆಯುರಿಗೆ ಪ್ಯಾಂಟೊಪ್ರಜೋಲ್ ಪ್ಯಾನ್ 40 ಮಾತ್ರೆ ಹೇಗೆ ಸೇವಿಸಬೇಕು?", type: 'tablet' },
      { label: "💊 ಎಜಿ 500 ಆಂಟಿಬಯೋಟಿಕ್", prompt: "ಗಂಟಲು ಸೋಂಕಿಗೆ ಅಜಿತ್ರೊಮೈಸಿನ್ ಎಜಿ 500 ಮಾತ್ರೆ ಕೋರ್ಸ್ ಎಷ್ಟು ದಿನ?", type: 'tablet' },
      { label: "🩺 ಹೈ ಬಿಪಿ ನಿಯಂತ್ರಣ", prompt: "ರಕ್ತದೊತ್ತಡ (High BP) ನಿಯಂತ್ರಿಸಲು ಆಹಾರ ಪದ್ಧತಿ ಮತ್ತು ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು ಯಾವುವು?", type: 'disease' },
      { label: "🦟 ಮಲೇರಿಯಾ ಚಳಿ ಜ್ವರ", prompt: "ಮಲೇರಿಯಾ ಜ್ವರದ ಲಕ್ಷಣಗಳು ಮತ್ತು ತೆಗೆದುಕೊಳ್ಳಬೇಕಾದ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು ಏನು?", type: 'disease' },
      { label: "🩺 ಟೈಫಾಯಿಡ್ ಜ್ವರ ಆಹಾರ", prompt: "ಟೈಫಾಯಿಡ್ ಜ್ವರ ಬಂದಾಗ ಯಾವ ಆಹಾರ ಸೇವಿಸಬೇಕು ಮತ್ತು ಚಿಕಿತ್ಸೆ ಏನು?", type: 'disease' },
      { label: "💧 ಓಆರ್‌ಎಸ್ ದ್ರಾವಣ ಬಳಕೆ", prompt: "ಭೇದಿ ಮತ್ತು ನಿರ್ಜಲೀಕರಣಕ್ಕೆ ಓಆರ್‌ಎಸ್ ದ್ರಾವಣ ಹೇಗೆ ತಯಾರಿಸಿ ಕುಡಿಯಬೇಕು?", type: 'tablet' },
      { label: "🚨 ಎದೆನೋವು ತುರ್ತು ಸೇವೆ", prompt: "ಎದೆಯಲ್ಲಿ ತೀವ್ರ ಒತ್ತಡ ಮತ್ತು ಉಸಿರಾಟದ ತೊಂದರೆ ಇದೆ, ತಕ್ಷಣ ಏನು ಮಾಡಬೇಕು?", type: 'emergency' }
    ],
    hi: [
      { label: "💊 पैरासिटामोल / डोलो 650", prompt: "बुखार में पैरासिटामोल डोलो 650 की सही खुराक और सावधानियां क्या हैं?", type: 'tablet' },
      { label: "🦟 डेंगू बुखार के लक्षण", prompt: "डेंगू बुखार के लक्षण, प्लेटलेट्स की कमी और खतरे के संकेत क्या हैं?", type: 'disease' },
      { label: "💊 मेटफॉर्मिन शुगर की दवा", prompt: "डायबिटीज में मेटफॉर्मिन टेबलेट का उपयोग, खुराक और सावधानियां बताएं", type: 'tablet' },
      { label: "💊 पैन 40 गैस की गोली", prompt: "एसिडिटी और सीने में जलन के लिए पैंटोप्राजोल पैन 40 कैसे लें?", type: 'tablet' },
      { label: "💊 एजी 500 एंटीबायोटिक", prompt: "गले के इन्फेक्शन में एजिथ्रोमाइसिन एजी 500 का कोर्स कैसे करें?", type: 'tablet' },
      { label: "🩺 हाई बीपी की देखभाल", prompt: "हाई ब्लड प्रेशर को नियंत्रित करने के उपाय और जीवनशैली में बदलाव बताएं", type: 'disease' },
      { label: "🦟 मलेरिया कंपकंपी बुखार", prompt: "मलेरिया के लक्षण और खून की जांच के बारे में बताएं", type: 'disease' },
      { label: "🩺 टाइफाइड बुखार में परहेज", prompt: "टाइफाइड बुखार में क्या खाना चाहिए और क्या सावधानियां बरतें?", type: 'disease' },
      { label: "💧 ओआरएस घोल का सही तरीका", prompt: "दस्त और कमजोरी में ओआरएस घोल बनाने और पीने का सही तरीका क्या है?", type: 'tablet' },
      { label: "🚨 सीने में तेज दर्द आपातकाल", prompt: "सीने में तेज दर्द और सांस फूलने की समस्या में क्या करें?", type: 'emergency' }
    ],
    ta: [
      { label: "💊 பாராசிட்டமால் / டோலோ 650", prompt: "காய்ச்சலுக்கு பாராசிட்டமால் டோலோ 650 மாத்திரை அளவு மற்றும் பக்கவிளைவுகள் என்ன?", type: 'tablet' },
      { label: "🦟 டெங்கு காய்ச்சல் அறிகுறிகள்", prompt: "டெங்கு காய்ச்சலின் முக்கிய அறிகுறிகள் மற்றும் தட்டணுக்கள் குறைவு எச்சரிக்கைகள் என்ன?", type: 'disease' },
      { label: "💊 மெட்ஃபோர்மின் சர்க்கரை மாத்திரை", prompt: "சர்க்கரை நோய்க்கு மெட்ஃபோர்மின் மாத்திரை எப்படி சாப்பிட வேண்டும்?", type: 'tablet' },
      { label: "💊 பான் 40 அசிடிட்டி மாத்திரை", prompt: "நெஞ்செரிச்சல் மற்றும் அசிடிட்டிக்கு பான் 40 மாத்திரை எப்படி உட்கொள்வது?", type: 'tablet' },
      { label: "🩺 உயர் ரத்த அழுத்தம் பராமரிப்பு", prompt: "உயர் ரத்த அழுத்தத்தைக் கட்டுப்படுத்த உணவு முறைகள் மற்றும் முன்னெச்சரிக்கைகள் என்ன?", type: 'disease' },
      { label: "💧 ஓஆர்எஸ் நீரிழப்பு கரைசல்", prompt: "வயிற்றுப்போக்குக்கு ஓஆர்எஸ் கரைசல் தயாரிக்கும் முறை என்ன?", type: 'tablet' },
      { label: "🚨 நெஞ்சு வலி அவசர சிகிச்சை", prompt: "கடுமையான நெஞ்சு வலி ஏற்படும் போது செய்ய வேண்டிய அவசர முதலுதவி என்ன?", type: 'emergency' }
    ],
    te: [
      { label: "💊 పారాసిటమాల్ / డోలో 650", prompt: "జ్వరంలో పారాసిటమాల్ డోలో 650 వాడకం, మోతాదు మరియు జాగ్రత్తలు ఏమిటి?", type: 'tablet' },
      { label: "🦟 డెంగ్యూ వ్యాధి లక్షణాలు", prompt: "డెంగ్యూ జ్వరం హెచ్చరిక సంకేతాలు, ప్లేట్‌లెట్స్ పతనం మరియు జాగ్రత్తలు తెలపండి", type: 'disease' },
      { label: "💊 మెట్‌ఫಾರ್మిన్ షుగర్ మందు", prompt: "షుగర్ వ్యాధికి మెట్‌ఫార్మిన్ టాబ్లెట్ వాడే విధానం మరియు దుష్ప్రభావాలు ఏమిటి?", type: 'tablet' },
      { label: "💊 పాన్ 40 ఎసిడిటీ టాబ్లెట్", prompt: "కడుపులో మంట మరియు ఎసిడిటీకి పాన్ 40 టాబ్లెట్ ఎప్పుడు వేసుకోవాలి?", type: 'tablet' },
      { label: "🩺 అధిక రక్తపోటు సంరక్షణ", prompt: "హై బీపీ నివారణకు ఎలాంటి ఆహార జాగ్రత్తలు మరియు చిట్కాలు పాటించాలి?", type: 'disease' },
      { label: "💧 ఓఆర్ఎస్ ద్రావణం వాడకం", prompt: "విరేచనాలు మరియు డీహైడ్రేషన్ సమయంలో ఓఆర్ఎస్ ఎలా తయారు చేయాలి?", type: 'tablet' },
      { label: "🚨 తీవ్రమైన ఛాతీ నొప్పి", prompt: "ఛాతీలో తీవ్రమైన నొప్పి వచ్చినప్పుడు తీసుకోవాల్సిన తక్షణ చర్యలు ఏమిటి?", type: 'emergency' }
    ],
    ml: [
      { label: "💊 പാരസെറ്റമോൾ / ഡോളോ 650", prompt: "പനിക്ക് പാരസെറ്റമോൾ ഡോളോ 650 ഗുളികയുടെ കൃത്യമായ അളവും മുൻകരുതലുകളും എന്താണ്?", type: 'tablet' },
      { label: "🦟 ഡെങ്കിപ്പനി ലക്ഷണങ്ങൾ", prompt: "ഡെങ്കിപ്പനിയുടെ അപകട ലക്ഷണങ്ങളും പ്ലേറ്റ്‌ലെറ്റ് കുറയുമ്പോൾ ശ്രദ്ധിക്കേണ്ട കാര്യങ്ങളും എന്തൊക്കെയാണ്?", type: 'disease' },
      { label: "💊 മെറ്റ്ഫോർമിൻ പ്രമേഹ ഗുളിക", prompt: "പ്രമേഹത്തിന് മെറ്റ്ഫോർമിൻ ഗുളിക ഉപയോഗിക്കുമ്പോൾ ശ്രദ്ധിക്കേണ്ട പ്രധാന കാര്യങ്ങൾ?", type: 'tablet' },
      { label: "💊 പാൻ 40 അസിഡിറ്റി ഗുളിക", prompt: "നെഞ്ചെരിച്ചിലിനും അസിഡിറ്റിക്കും പാൻ 40 ഗുളിക എങ്ങനെ കഴിക്കണം?", type: 'tablet' },
      { label: "🩺 ഉയർന്ന രക്തസമ്മർദ്ദം നിയന്ത്രണം", prompt: "ഹൈ ബിപി നിയന്ത്രിക്കാനുള്ള ഭക്ഷണരീതികളും മുൻകരുതലുകളും എന്തൊക്കെയാണ്?", type: 'disease' },
      { label: "💧 ഒആർഎസ് ലായനി തയ്യാറാക്കൽ", prompt: "വയറിളക്കത്തിന് ഒആർഎസ് ലായനി എങ്ങനെ ഉണ്ടാക്കി കുടിക്കണം?", type: 'tablet' },
      { label: "🚨 കഠിനമായ നെഞ്ചുവേദന", prompt: "കഠിനമായ നെഞ്ചുവേദന അനുഭവപ്പെടുമ്പോൾ ചെയ്യേണ്ട അടിയന്തിര കാര്യങ്ങൾ എന്തൊക്കെയാണ്?", type: 'emergency' }
    ]
  };

  const rawPrompts = QUICK_PROMPTS_BY_LANG[selectedLanguage] || QUICK_PROMPTS_BY_LANG.en;
  const filteredPrompts = rawPrompts.filter(p => activeCategory === 'all' || p.type === activeCategory);

  const getStatusLabel = (s: VoiceState) => {
    switch (s) {
      case 'connecting': return 'Connecting Clinical Voice Stream...';
      case 'listening': return 'Listening... Speak now';
      case 'thinking': return 'Processing your question...';
      case 'speaking': return 'Cheeku AI is Speaking...';
      case 'waiting': return 'Ready — Click "Speak Next" for your next question';
      case 'error': return 'Reconnecting Voice Engine...';
      default: return 'Voice Assistant Ready';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/95 backdrop-blur-2xl animate-in fade-in duration-200 overflow-y-auto">
      
      {/* Background ambient lighting glows */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[380px] h-[380px] bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-3xl min-w-0 rounded-3xl bg-slate-900/95 border border-slate-800 shadow-2xl p-3 sm:p-6 flex flex-col items-center justify-start sm:justify-between min-h-0 sm:min-h-[680px] max-h-[96dvh] overflow-y-auto overscroll-contain">
        
        {/* Top Header Bar */}
        <div className="w-full flex flex-wrap items-center justify-between border-b border-slate-800/80 pb-3 gap-2">
          
          {/* Logo & Live Status */}
          <div className="flex items-center gap-2.5">
            <span className="flex h-3 w-3 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                status === 'speaking' ? 'bg-emerald-400' : status === 'thinking' ? 'bg-purple-400' : 'bg-cyan-400'
              }`}></span>
              <span className={`relative inline-flex rounded-full h-3 w-3 ${
                status === 'speaking' ? 'bg-emerald-500' : status === 'thinking' ? 'bg-purple-500' : 'bg-cyan-500'
              }`}></span>
            </span>
            <div className="min-w-0 text-xs sm:text-sm font-extrabold text-white flex flex-wrap items-center gap-2">
              <span>Cheeku AI — Real-Time Voice</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-400 font-mono font-bold tracking-wider border border-emerald-500/30">
                LIVE
              </span>
            </div>
          </div>

          {/* Controls: Language Selector + Voice Gender Selector */}
          <div className="w-full sm:w-auto min-w-0 flex flex-wrap items-center gap-2">
            
            {/* Language Dropdown */}
            <div className="relative flex items-center gap-1 bg-slate-800/90 border border-slate-700/80 rounded-xl px-2.5 py-1">
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <select
                value={selectedLanguage}
                onChange={(e) => setVoiceLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-semibold text-slate-200 outline-none cursor-pointer pr-1"
                title="Select Voice Language"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-slate-900 text-white py-1">
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>

            {/* Voice Gender Toggle: Male vs Female */}
            <div className="flex items-center bg-slate-800/90 border border-slate-700/80 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => { speechEngine.unlockMobileAudio(); setVoiceGender('female', true); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  voiceGender === 'female'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-md ring-2 ring-emerald-400/50'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Female Voice (Click to switch & preview)"
              >
                <span>👩</span>
                <span>Female Voice</span>
              </button>
              <button
                type="button"
                onClick={() => { speechEngine.unlockMobileAudio(); setVoiceGender('male', true); }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  voiceGender === 'male'
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 shadow-md ring-2 ring-cyan-400/50'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Male Voice (Click to switch & preview)"
              >
                <span>👨</span>
                <span>Male Voice</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Language Switching Pills */}
        <div className="w-full grid grid-cols-3 min-[420px]:grid-cols-6 items-center justify-items-stretch gap-2 pt-2 pb-1">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setVoiceLanguage(l.code)}
              className={`min-h-9 min-w-0 px-2 py-1.5 rounded-lg text-[11px] leading-tight text-center whitespace-normal break-words font-bold transition-all border ${
                selectedLanguage === l.code
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 shadow-sm'
                  : 'bg-slate-800/60 text-slate-400 border-slate-700/40 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <span>{l.nativeName}</span>
            </button>
          ))}
        </div>

        {/* Emergency Alert Banner */}
        {urgencyInfo?.isEmergency && (
          <div className="w-full my-1.5 p-3 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
              <span><strong>POTENTIAL EMERGENCY</strong>: Seek immediate professional medical help.</span>
            </div>
            <a
              href="tel:108"
              className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs shadow-md shrink-0"
            >
              Call 108 / 112
            </a>
          </div>
        )}

        {/* Central Dynamic Voice Orb & Status */}
        <div className="w-full min-w-0 flex flex-col items-center my-2">
          <div className="w-full max-w-[240px] sm:max-w-none flex justify-center overflow-hidden"><VoiceOrb state={status} onClick={status === 'speaking' ? interruptAI : (speechEngine.isMobileDevice() ? () => { speechEngine.unlockMobileAudio(); resetSession(); } : undefined)} /></div>
          
          <div className="text-center mt-2">
            <div className="text-center text-sm sm:text-base font-bold text-white tracking-wide break-words">
              {getStatusLabel(status)}
            </div>
            <div className="max-w-full text-center text-xs text-slate-400 mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-2">
              <span>{status === 'speaking' ? '🗣 Speak anytime to interrupt' : 'Ask about diseases, tablets, dosages, precautions or emergency'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-600"></span>
              <span className="text-cyan-400 font-medium">Voice: {voiceGender === 'female' ? '👩 Female' : '👨 Male'}</span>
            </div>
          </div>

          {/* Live Mic Activity Bar */}
          <div className="flex items-center gap-2 mt-2">
            <div className="w-32 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-75"
                style={{ width: `${Math.min(100, micLevel * 2.5)}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              {micLevel > 15 ? '🎙 Active Audio Stream' : 'Microphone Ready'}
            </span>
          </div>
        </div>

        {/* Live Speech Subtitles Stream */}
        <div className="w-full min-h-[100px] max-h-44 overflow-y-auto px-4 py-3 rounded-2xl bg-slate-950/95 border border-slate-800 text-xs space-y-2.5 shadow-inner">
          {liveUserTranscript && (
            <div className="text-slate-100 flex items-start justify-between gap-2 animate-in fade-in">
              <div className="flex items-start gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold font-mono text-[10px] uppercase shrink-0">
                  You
                </span>
                <span className="leading-relaxed font-medium">{liveUserTranscript}</span>
              </div>
              <button
                type="button"
                onClick={() => setTypedQuery(liveUserTranscript)}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold shrink-0"
                title="Copy transcript to input box to edit before re-sending"
              >
                Edit
              </button>
            </div>
          )}
          {liveAiTranscript && (
            <div className="text-slate-100 flex flex-col gap-1.5 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold font-mono text-[10px] uppercase shrink-0">
                    Cheeku AI ({voiceGender === 'female' ? '👩 Female' : '👨 Male'})
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {LANGUAGES.find(l => l.code === selectedLanguage)?.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleReplayAiSpeech}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-medium border border-slate-700 transition-all"
                    title="Listen again with currently selected voice"
                  >
                    <Volume2 className="w-3 h-3 text-cyan-400" />
                    <span>Listen Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyAiTranscript}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-medium border border-slate-700 transition-all"
                    title="Copy AI response"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-400" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
              <div className="leading-relaxed whitespace-pre-line text-slate-200 pl-1 border-l-2 border-cyan-500/40">
                {liveAiTranscript}
              </div>
            </div>
          )}
          {!liveUserTranscript && !liveAiTranscript && (
            <div className="text-slate-400 italic text-center py-3 flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5 text-slate-300">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Speak naturally in {LANGUAGES.find(l => l.code === selectedLanguage)?.nativeName} or click any disease/tablet topic below</span>
              </div>
              <span className="text-[11px] text-slate-500">
                Clinically trained in English, Kannada, Hindi, Tamil, Telugu, and Malayalam.
              </span>
            </div>
          )}
        </div>

        {/* Microphone Permission / Error Guidance Banner */}
        {errorMessage && (
          <div className="w-full my-1.5 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex flex-col sm:flex-row items-center justify-between gap-2.5 animate-in fade-in">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="leading-snug">{errorMessage}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => { speechEngine.unlockMobileAudio(); resetSession(); }}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm"
              >
                Retry Mic
              </button>
              <button
                type="button"
                onClick={clearError}
                className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold text-xs rounded-xl transition-all"
                title="Dismiss message"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Text Input Fallback: Type question & hear voice agent answer */}
        <form onSubmit={handleTypedSubmit} className="w-full flex items-center gap-2 my-2">
          <input
            type="text"
            value={typedQuery}
            onChange={(e) => setTypedQuery(e.target.value)}
            placeholder={
              selectedLanguage === 'kn' ? 'ಧ್ವನಿ ಇಲ್ಲವೇ ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ (ಉದಾ: ಜ್ವರಕ್ಕೆ ಪ್ಯಾರಾಸಿಟಮಾಲ್, ಡೆಂಗ್ಯೂ ಲಕ್ಷಣಗಳು, ಹೈ ಬಿಪಿ)...' :
              selectedLanguage === 'hi' ? 'बोलें या यहाँ टाइप करें (उदा: बुखार में पैरासिटामोल, डेंगू के लक्षण, हाई बीपी)...' :
              selectedLanguage === 'ta' ? 'பேசவும் அல்லது தட்டச்சு செய்யவும் (எ.கா: பாராசிட்டமால், டெங்கு, ரத்த அழுத்தம்)...' :
              selectedLanguage === 'te' ? 'మాట్లాడండి లేదా ఇక్కడ టైప్ చేయండి (ఉదా: పారాసిటమాల్, డెంగ్యూ, బీపీ)...' :
              selectedLanguage === 'ml' ? 'സംസാരിക്കുക അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യുക (ഉദാ: പാരസെറ്റമോൾ, ഡെങ്കി, രക്തസമ്മർദ്ദം)...' :
              'Speak to mic or type here (e.g. Paracetamol dosage, Dengue warning signs, Metformin)...'
            }
            className="flex-1 bg-slate-950/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all"
          />
          <button
            type="submit"
            disabled={!typedQuery.trim()}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-2xl shadow-md transition-all flex items-center gap-1.5 shrink-0"
            title="Ask Voice Agent"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask & Listen</span>
          </button>
        </form>

        {/* Recommended Healthcare Facilities from Voice Interaction */}
        {places && places.length > 0 && (
          <div className="w-full my-1.5 p-3 rounded-2xl bg-slate-950/90 border border-emerald-500/30 animate-in fade-in">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400 uppercase tracking-wider mb-2">
              <MapPin className="w-3.5 h-3.5" />
              <span>Recommended Facilities & Doctors ({places.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
              {places.map((place) => (
                <HealthcarePlaceCard key={place.id} place={place} />
              ))}
            </div>
          </div>
        )}

        {/* Quick Prompts Category Selector & Chips */}
        <div className="w-full space-y-1.5 my-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <div className="flex items-center gap-1.5">
              <Stethoscope className="w-3 h-3 text-emerald-400" />
              <span>Explore Clinical Topics:</span>
            </div>
            {/* Category Filter Pills */}
            <div className="flex items-center gap-1 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                  activeCategory === 'all' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('tablet')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 ${
                  activeCategory === 'tablet' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-cyan-300'
                }`}
              >
                <span>💊 Tablets</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('disease')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 ${
                  activeCategory === 'disease' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'text-slate-400 hover:text-emerald-300'
                }`}
              >
                <span>🩺 Diseases</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveCategory('emergency')}
                className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all flex items-center gap-1 ${
                  activeCategory === 'emergency' ? 'bg-red-500/20 text-red-300 border border-red-500/40' : 'text-slate-400 hover:text-red-300'
                }`}
              >
                <span>🚨 Emergency</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
            {filteredPrompts.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => simulateVoicePrompt(p.prompt)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium border transition-all text-left flex items-center gap-1.5 ${
                  p.type === 'emergency'
                    ? 'bg-red-500/10 text-red-300 border-red-500/30 hover:bg-red-500/20 shadow-sm'
                    : p.type === 'tablet'
                    ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20 shadow-sm'
                    : 'bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-300 hover:border-emerald-500/30 text-slate-300 border-slate-700/60 shadow-sm'
                }`}
              >
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Voice Controls */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-800/80">
          
          <div className="flex items-center gap-2">
            {/* Mute Button */}
            <button
              type="button"
              onClick={toggleMute}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                isMuted
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              {isMuted ? <MicOff className="w-4 h-4 text-amber-400" /> : <Mic className="w-4 h-4 text-emerald-400" />}
              <span>{isMuted ? t('unmuteMic') : t('muteMic')}</span>
            </button>

            {/* Listen Now / Reset Button */}
            <button
              type="button"
              onClick={resetSession}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 hover:border-cyan-500/50 transition-all"
              title="Click to immediately start microphone"
            >
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>{status === 'waiting' ? 'Speak Next' : 'Listen Now'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Barge-In / Interrupt Button */}
            {status === 'speaking' && (
              <button
                type="button"
                onClick={interruptAI}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-lg shadow-cyan-600/30 transition-all animate-bounce"
              >
                <Hand className="w-4 h-4" />
                <span>Stop Speaking</span>
              </button>
            )}

            {/* End Call Button */}
            <button
              type="button"
              onClick={() => {
                endSession();
                onClose();
              }}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-600/20 transition-all hover:scale-105 active:scale-95"
            >
              <PhoneOff className="w-4 h-4" />
              <span>{t('endCall')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
