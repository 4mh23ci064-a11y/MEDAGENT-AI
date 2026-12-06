import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Mic,
  Trash2,
  Download,
  ClipboardList,
  Sparkles,
  Bot,
  User,
  Radio,
  CornerDownLeft
} from 'lucide-react';
import { ChatMessage } from './ChatMessage';
import { DoctorHandoffModal } from './DoctorHandoffModal';
import { useChat } from '../../hooks/useChat';
import { useLanguage } from '../../hooks/useLanguage';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

interface ChatInterfaceProps {
  onOpenVoice: () => void;
  patientContext?: any;
  initialPrompt?: string;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ onOpenVoice, patientContext, initialPrompt }) => {
  const { t } = useLanguage();
  const {
    messages,
    isLoading,
    currentlySpeakingId,
    sendMessage,
    clearChat,
    speakMessage,
    exportChat
  } = useChat(patientContext);

  const [input, setInput] = useState('');
  const [handoffOpen, setHandoffOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  useEffect(() => {
    if (initialPrompt) {
      sendMessage(initialPrompt);
    }
  }, [initialPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    sendMessage(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] max-w-5xl mx-auto w-full p-2 sm:p-4">
      
      {/* Top Chat Toolbar */}
      <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-md mb-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>Cheeku AI — Clinical Chat</span>
              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
            </div>
            <div className="text-[10px] text-slate-400">Evidence-grounded & safety-triage enabled</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Doctor Handoff */}
          <button
            onClick={() => setHandoffOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
            title="Prepare consultation summary for doctor"
          >
            <ClipboardList className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">{t('doctorSummary')}</span>
          </button>

          {/* Export */}
          <button
            onClick={exportChat}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={t('exportChat')}
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Clear */}
          <button
            onClick={clearChat}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors"
            title={t('clearChat')}
          >
            <Trash2 className="w-4 h-4" />
          </button>

          {/* Switch to Voice */}
          <button
            onClick={onOpenVoice}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all hover:scale-105"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-200 animate-pulse" />
            <span className="hidden sm:inline">Voice Agent</span>
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto px-2 sm:px-4 py-2 space-y-2">
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            message={msg}
            isSpeaking={currentlySpeakingId === msg.id}
            onSpeak={() => speakMessage(msg.id, msg.content)}
            onSelectFollowUp={(q) => sendMessage(q)}
            onOpenDoctorSummary={() => setHandoffOpen(true)}
          />
        ))}

        {isLoading && (
          <div className="flex items-start gap-3 my-4">
            <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
              <Bot className="w-4 h-4" />
            </div>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-300 flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-spin" />
              <span>Retrieving clinical references and verifying safety triage...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Medical Disclaimer Banner */}
      <div className="my-2">
        <MedicalDisclaimer compact />
      </div>

      {/* Chat Input Bar */}
      <form onSubmit={handleSubmit} className="mt-1 relative">
        <div className="relative flex items-center rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/20 transition-all">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('typeMessagePlaceholder')}
            rows={2}
            className="w-full bg-transparent px-4 py-3 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none resize-none leading-relaxed"
          />

          <div className="flex items-center gap-1.5 pr-3">
            {/* Quick Voice Mode Button */}
            <button
              type="button"
              onClick={onOpenVoice}
              className="p-2 rounded-xl text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-colors"
              title="Switch to Real-Time Voice"
            >
              <Mic className="w-4 h-4" />
            </button>

            {/* Send Button */}
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-md transition-all hover:scale-105 active:scale-95"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>

      {/* Doctor Handoff Summary Modal */}
      <DoctorHandoffModal
        isOpen={handoffOpen}
        onClose={() => setHandoffOpen(false)}
        messages={messages}
        patientContext={patientContext}
      />
    </div>
  );
};
