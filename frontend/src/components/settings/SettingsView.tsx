import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  Globe,
  Volume2,
  Sliders,
  Eye,
  Bell,
  Lock,
  CheckCircle,
  Save
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { LANGUAGES, LanguageCode } from '../../lib/translations';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

export const SettingsView: React.FC = () => {
  const { language, setLanguage, t } = useLanguage();
  const [responseStyle, setResponseStyle] = useState<'detailed' | 'concise'>('detailed');
  const [voiceRate, setVoiceRate] = useState<number>(1.0);
  const [voicePitch, setVoicePitch] = useState<number>(1.0);
  const [highContrast, setHighContrast] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-slate-800 text-slate-200">
            <SettingsIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{t('settings')}</h1>
            <p className="text-xs text-slate-400">Configure AI interaction parameters, language preferences, and accessibility</p>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-colors"
        >
          {savedSuccess ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{savedSuccess ? 'Saved!' : 'Save Preferences'}</span>
        </button>
      </div>

      {/* Language Preferences */}
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Globe className="w-4 h-4 text-cyan-400" />
          <span>Multilingual Interaction Language</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              onClick={() => setLanguage(l.code as LanguageCode)}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                language === l.code
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 font-bold shadow-md'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <div className="text-xs text-white">{l.nativeName}</div>
              <div className="text-[10px] text-slate-400">{l.name}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Voice & Speech Synthesis */}
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Volume2 className="w-4 h-4 text-emerald-400" />
          <span>Voice Synthesis & Speed Control</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Speech Rate (Speed):</span>
              <span className="font-mono font-bold text-emerald-400">{voiceRate}x</span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.5"
              step="0.05"
              value={voiceRate}
              onChange={(e) => setVoiceRate(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-950 rounded-lg appearance-none accent-emerald-500 cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Speech Pitch:</span>
              <span className="font-mono font-bold text-cyan-400">{voicePitch}x</span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.3"
              step="0.05"
              value={voicePitch}
              onChange={(e) => setVoicePitch(parseFloat(e.target.value))}
              className="w-full h-2 bg-slate-950 rounded-lg appearance-none accent-cyan-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Response Style */}
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Sliders className="w-4 h-4 text-purple-400" />
          <span>Clinical Response Style</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => setResponseStyle('detailed')}
            className={`p-4 rounded-2xl border text-left transition-all ${
              responseStyle === 'detailed'
                ? 'bg-purple-500/15 text-purple-200 border-purple-500/40 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}
          >
            <div className="text-xs text-white">Comprehensive Clinical Guidance (Default)</div>
            <div className="text-[11px] text-slate-400 mt-1">Detailed physiological explanations, self-care points, and citations.</div>
          </button>

          <button
            onClick={() => setResponseStyle('concise')}
            className={`p-4 rounded-2xl border text-left transition-all ${
              responseStyle === 'concise'
                ? 'bg-purple-500/15 text-purple-200 border-purple-500/40 font-bold'
                : 'bg-slate-950 text-slate-400 border-slate-800'
            }`}
          >
            <div className="text-xs text-white">Concise & Direct Action Items</div>
            <div className="text-[11px] text-slate-400 mt-1">Short summaries focusing strictly on immediate red flags and next steps.</div>
          </button>
        </div>
      </div>

      {/* Accessibility */}
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
          <Eye className="w-4 h-4 text-amber-400" />
          <span>Accessibility Features</span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <div>
              <div className="text-xs font-semibold text-white">High Contrast UI Elements</div>
              <div className="text-[11px] text-slate-400">Increases border and text sharpness for high readability</div>
            </div>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <div>
              <div className="text-xs font-semibold text-white">Reduced Animation Mode</div>
              <div className="text-[11px] text-slate-400">Minimizes pulsing rings and decorative motion for vestibular comfort</div>
            </div>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Clinical Disclaimer */}
      <MedicalDisclaimer />

    </div>
  );
};
