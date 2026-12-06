import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ExternalLink,
  ShieldAlert,
  Bot,
  User,
  MapPin
} from 'lucide-react';
import { ChatMessage as ChatMessageType, api } from '../../lib/api';
import { useLanguage } from '../../hooks/useLanguage';
import { HealthcarePlaceCard } from './HealthcarePlaceCard';

interface ChatMessageProps {
  message: ChatMessageType;
  isSpeaking: boolean;
  onSpeak: () => void;
  onSelectFollowUp?: (text: string) => void;
  onOpenDoctorSummary?: () => void;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  isSpeaking,
  onSpeak,
  onSelectFollowUp,
  onOpenDoctorSummary
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [explainOpen, setExplainOpen] = useState(false);

  const isAI = message.role === 'assistant';

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFeedback = (helpful: boolean) => {
    setFeedback(helpful ? 'up' : 'down');
    api.submitFeedback(message.id, helpful);
  };

  // Render markdown bold and lists nicely
  const formatContent = (content: string) => {
    return content.split('\n').map((line, idx) => {
      // Header 3
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="text-xs font-bold text-slate-100 uppercase tracking-wider mt-2.5 mb-1">{line.replace('### ', '')}</h4>;
      }
      // Header 2
      if (line.startsWith('## ')) {
        return <h3 key={idx} className="text-sm font-bold text-slate-100 mt-3 mb-1.5">{line.replace('## ', '')}</h3>;
      }
      // Bullet list
      if (line.startsWith('* ') || line.startsWith('- ')) {
        return (
          <div key={idx} className="flex items-start gap-2 ml-2 my-0.5 text-xs text-slate-300">
            <span className="text-emerald-400 mt-1">•</span>
            <span>{renderFormattedText(line.substring(2))}</span>
          </div>
        );
      }
      // Numbered list
      if (/^\d+\.\s/.test(line)) {
        const num = line.match(/^(\d+)\.\s/)?.[1];
        return (
          <div key={idx} className="flex items-start gap-2 ml-2 my-0.5 text-xs text-slate-300">
            <span className="text-cyan-400 font-mono text-[11px] font-semibold">{num}.</span>
            <span>{renderFormattedText(line.replace(/^\d+\.\s/, ''))}</span>
          </div>
        );
      }
      if (!line.trim()) {
        return <div key={idx} className="h-1.5" />;
      }
      return <p key={idx} className="text-xs text-slate-200 leading-relaxed my-0.5">{renderFormattedText(line)}</p>;
    });
  };

  const renderFormattedText = (text: string) => {
    // Bold parser
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  const getUrgencyBadgeClasses = (level?: string) => {
    switch (level) {
      case 'POTENTIAL_EMERGENCY':
        return 'bg-red-500/20 text-red-300 border-red-500/30';
      case 'PROMPT_EVALUATION':
        return 'bg-orange-500/20 text-orange-300 border-orange-500/30';
      case 'CONTACT_HEALTHCARE':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      default:
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/20';
    }
  };

  return (
    <div className={`flex gap-3 my-4 ${isAI ? 'items-start' : 'items-start flex-row-reverse'}`}>
      
      {/* Avatar Icon */}
      <div className={`flex items-center justify-center w-8 h-8 rounded-xl shrink-0 mt-0.5 ${
        isAI
          ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20'
          : 'bg-slate-800 text-slate-300 border border-slate-700'
      }`}>
        {isAI ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
      </div>

      {/* Message Card */}
      <div className={`max-w-[85%] sm:max-w-2xl rounded-2xl p-4 transition-all shadow-sm ${
        isAI 
          ? 'bg-slate-900/90 border border-slate-800/80 text-slate-200' 
          : 'bg-emerald-600/20 border border-emerald-500/30 text-emerald-50'
      }`}>
        
        {/* AI Top Metadata Bar: Triage badge & Timestamp */}
        {isAI && (
          <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-800/60">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs text-white">Cheeku AI</span>
              {message.badge_text && (
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${getUrgencyBadgeClasses(message.urgency_level)}`}>
                  {message.badge_text}
                </span>
              )}
            </div>
            <span className="text-[10px] text-slate-400 font-mono">{message.timestamp}</span>
          </div>
        )}

        {/* User Top Metadata */}
        {!isAI && (
          <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-emerald-500/20">
            <span className="font-semibold text-xs text-emerald-300">You</span>
            <span className="text-[10px] text-slate-400 font-mono">{message.timestamp}</span>
          </div>
        )}

        {/* Message Content */}
        <div className="space-y-1">
          {formatContent(message.content)}
        </div>

        {/* AI Healthcare Facilities / Doctors Cards */}
        {isAI && message.places && message.places.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-800/60">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400 uppercase tracking-wider mb-2">
              <MapPin className="w-3.5 h-3.5" />
              <span>Recommended Healthcare Facilities & Doctors ({message.places.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {message.places.map((place) => (
                <HealthcarePlaceCard key={place.id} place={place} />
              ))}
            </div>
          </div>
        )}

        {/* AI Action Toolbar (Audio, Copy, Feedback) */}
        {isAI && (
          <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-800/60 text-slate-400">
            
            <div className="flex items-center gap-1.5">
              {/* Voice Playback */}
              <button
                onClick={onSpeak}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors ${
                  isSpeaking
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'hover:bg-slate-800 hover:text-slate-200'
                }`}
                title={isSpeaking ? 'Stop voice playback' : 'Listen to response'}
              >
                {isSpeaking ? <VolumeX className="w-3.5 h-3.5 text-emerald-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isSpeaking ? 'Playing' : 'Listen'}</span>
              </button>

              {/* Copy */}
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] hover:bg-slate-800 hover:text-slate-200 transition-colors"
                title="Copy text"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              {/* Feedback Buttons */}
              <button
                onClick={() => handleFeedback(true)}
                className={`p-1 rounded-md transition-colors ${
                  feedback === 'up' ? 'text-emerald-400 bg-emerald-500/10' : 'hover:bg-slate-800 hover:text-slate-200'
                }`}
                title="Helpful response"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleFeedback(false)}
                className={`p-1 rounded-md transition-colors ${
                  feedback === 'down' ? 'text-red-400 bg-red-500/10' : 'hover:bg-slate-800 hover:text-slate-200'
                }`}
                title="Not helpful"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Expandable Drawers: Sources & Explainability */}
            <div className="flex items-center gap-2">
              {message.explainability && (
                <button
                  onClick={() => setExplainOpen(!explainOpen)}
                  className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 font-medium transition-colors"
                >
                  <HelpCircle className="w-3 h-3" />
                  <span>{t('whyThisInfo')}</span>
                  {explainOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              )}

              {message.sources && message.sources.length > 0 && (
                <button
                  onClick={() => setSourcesOpen(!sourcesOpen)}
                  className="flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Sources ({message.sources.length})</span>
                  {sourcesOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Explainability Collapsible Card */}
        {explainOpen && message.explainability && (
          <div className="mt-2.5 p-3 rounded-xl bg-slate-950/80 border border-cyan-500/20 text-xs space-y-1.5 animate-in fade-in duration-150">
            <div className="font-semibold text-cyan-300 flex items-center gap-1.5 mb-1 text-[11px] uppercase tracking-wider">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>AI Clinical Explainability Factor</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Identified Symptoms: </span>
              <span className="text-slate-200">{message.explainability.symptoms_identified.join(', ')}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Grounded Evidence: </span>
              <span className="text-slate-200">{message.explainability.retrieved_evidence}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Triage Justification: </span>
              <span className="text-slate-200">{message.explainability.triage_justification}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Uncertainty Note: </span>
              <span className="text-slate-200">{message.explainability.uncertainty_level}</span>
            </div>
          </div>
        )}

        {/* Sources Collapsible Card */}
        {sourcesOpen && message.sources && (
          <div className="mt-2.5 p-3 rounded-xl bg-slate-950/80 border border-emerald-500/20 text-xs space-y-2 animate-in fade-in duration-150">
            <div className="font-semibold text-emerald-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Verified Clinical References</span>
            </div>
            {message.sources.map((src, i) => (
              <div key={i} className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[11px]">
                <div className="font-semibold text-slate-100 flex items-center justify-between">
                  <span>{src.title}</span>
                  {src.url && (
                    <a href={src.url} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline flex items-center gap-0.5">
                      <span>View</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{src.organization} {src.year ? `(${src.year})` : ''}</div>
                {src.excerpt && <div className="text-slate-300 mt-1 italic">"{src.excerpt}"</div>}
              </div>
            ))}
          </div>
        )}

        {/* Suggested Follow-up Chips */}
        {isAI && message.follow_ups && message.follow_ups.length > 0 && onSelectFollowUp && (
          <div className="mt-3 pt-2 border-t border-slate-800/40">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('followUpQuestions')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {message.follow_ups.map((q, i) => (
                <button
                  key={i}
                  onClick={() => onSelectFollowUp(q)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-300 hover:border-emerald-500/40 text-slate-300 border border-slate-700/60 text-[11px] transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
