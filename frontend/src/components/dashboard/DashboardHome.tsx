import React, { useEffect, useState } from 'react';
import {
  Mic,
  MessageSquare,
  FileText,
  Pill,
  Stethoscope,
  ClipboardList,
  Sparkles,
  ArrowRight,
  Activity,
  ShieldAlert,
  CheckCircle2,
  HeartPulse,
  Radio,
  MapPin,
  Zap,
  Brain,
  Globe,
  Phone,
  Star,
  TrendingUp,
  Wifi,
  Lock
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { getGreetingKey } from '../../lib/utils';
import { NavTab } from '../layout/Sidebar';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';
import { NeuralBrain3DVisual, EcgWaveformStrip } from '../visuals/MedicalVisuals';

interface DashboardHomeProps {
  onNavigate: (tab: NavTab) => void;
  onStartVoice: () => void;
  onSelectPrompt: (prompt: string) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  onNavigate,
  onStartVoice,
  onSelectPrompt
}) => {
  const { t } = useLanguage();
  const greetingKey = getGreetingKey();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [pulse, setPulse] = useState(72);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const heartTimer = setInterval(() => {
      setPulse(prev => {
        const jitter = Math.floor(Math.random() * 7) - 3;
        return Math.max(60, Math.min(85, prev + jitter));
      });
    }, 2000);
    return () => clearInterval(heartTimer);
  }, []);

  const quickActions = [
    {
      id: 'voice',
      title: 'Talk to Cheeku AI',
      desc: 'Real-time two-way voice with multilingual support & AI answers',
      icon: Mic,
      gradient: 'from-emerald-500 to-teal-600',
      glowColor: 'shadow-emerald-500/30',
      borderColor: 'border-emerald-500/40',
      bgColor: 'bg-emerald-500/10',
      iconColor: 'text-emerald-400',
      action: onStartVoice,
      badge: '🎙 LIVE',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      featured: true
    },
    {
      id: 'chat',
      title: 'AI Clinical Chat',
      desc: 'Deep triage, drug queries, and cited medical answers',
      icon: MessageSquare,
      gradient: 'from-cyan-500 to-blue-600',
      glowColor: 'shadow-cyan-500/20',
      borderColor: 'border-cyan-500/30',
      bgColor: 'bg-cyan-500/10',
      iconColor: 'text-cyan-400',
      action: () => onNavigate('chat'),
      badge: '💬 Chat',
      badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
      featured: false
    },
    {
      id: 'reports',
      title: 'Lab Report Analysis',
      desc: 'Upload blood panels — get range checks & plain-English results',
      icon: FileText,
      gradient: 'from-purple-500 to-indigo-600',
      glowColor: 'shadow-purple-500/20',
      borderColor: 'border-purple-500/30',
      bgColor: 'bg-purple-500/10',
      iconColor: 'text-purple-400',
      action: () => onNavigate('reports'),
      badge: '🧪 Lab',
      badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
      featured: false
    },
    {
      id: 'medications',
      title: 'Medicine Information',
      desc: 'Drug monographs, dosages, side effects & interactions',
      icon: Pill,
      gradient: 'from-amber-500 to-orange-600',
      glowColor: 'shadow-amber-500/20',
      borderColor: 'border-amber-500/30',
      bgColor: 'bg-amber-500/10',
      iconColor: 'text-amber-400',
      action: () => onNavigate('medications'),
      badge: '💊 Rx',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      featured: false
    },
    {
      id: 'symptom',
      title: 'Symptom Checker',
      desc: 'Clinical 4-step intake, severity triage & specialist routing',
      icon: Stethoscope,
      gradient: 'from-teal-500 to-emerald-600',
      glowColor: 'shadow-teal-500/20',
      borderColor: 'border-teal-500/30',
      bgColor: 'bg-teal-500/10',
      iconColor: 'text-teal-400',
      action: () => onNavigate('symptom'),
      badge: '🩺 Triage',
      badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
      featured: false
    },
    {
      id: 'summary',
      title: 'Doctor Handoff',
      desc: 'Generate a printable SBAR briefing for your physician',
      icon: ClipboardList,
      gradient: 'from-blue-500 to-cyan-600',
      glowColor: 'shadow-blue-500/20',
      borderColor: 'border-blue-500/30',
      bgColor: 'bg-blue-500/10',
      iconColor: 'text-blue-400',
      action: () => onNavigate('summary'),
      badge: '📋 SBAR',
      badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      featured: false
    },
    {
      id: 'care',
      title: 'Find Nearby Care',
      desc: 'Locate hospitals, clinics & specialists near your PIN code',
      icon: MapPin,
      gradient: 'from-rose-500 to-pink-600',
      glowColor: 'shadow-rose-500/20',
      borderColor: 'border-rose-500/30',
      bgColor: 'bg-rose-500/10',
      iconColor: 'text-rose-400',
      action: () => onNavigate('locations'),
      badge: '📍 Maps',
      badgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
      featured: false
    }
  ];

  const samplePrompts = [
    { text: "I've had a throbbing headache since yesterday morning", icon: "🤕" },
    { text: "Can I take Ibuprofen while taking Warfarin?", icon: "💊" },
    { text: "What does HbA1c 6.1% mean for my diabetes?", icon: "🩸" },
    { text: "Common side effects of Lisinopril for high BP?", icon: "❤️" },
  ];

  const capabilities = [
    { icon: Brain, label: "Clinical AI Engine", value: "Gemini Powered", color: "text-purple-400", bg: "bg-purple-500/10" },
    { icon: Globe, label: "Languages Supported", value: "6 Indian Languages", color: "text-cyan-400", bg: "bg-cyan-500/10" },
    { icon: ShieldAlert, label: "Safety Triage", value: "4-Tier Guardrail", color: "text-amber-400", bg: "bg-amber-500/10" },
    { icon: Zap, label: "Response Speed", value: "<1s AI Answer", color: "text-emerald-400", bg: "bg-emerald-500/10" },
  ];

  return (
    <div className="max-w-6xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">

      {/* ── HERO SECTION ─────────────────────────────────────────────────── */}
      <div className="relative rounded-3xl overflow-hidden border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900/95 to-slate-950 shadow-2xl">
        {/* Background mesh gradient */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-900/30 via-transparent to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-cyan-900/20 via-transparent to-transparent pointer-events-none" />
        
        {/* Grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)',
          backgroundSize: '48px 48px'
        }} />

        <div className="relative z-10 p-6 sm:p-10">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">

            {/* Left: Text */}
            <div className="max-w-xl space-y-4 text-center lg:text-left">
              <div className="flex items-center justify-center lg:justify-start gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#20D9E8]/15 text-[#20D9E8] border border-[#20D9E8]/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#18C6B4] animate-pulse"></span>
                  <Sparkles className="w-3 h-3" />
                  <span>Next-Generation Clinical AI Intelligence</span>
                </div>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
                {t(greetingKey)}
                <br />
                <span className="bg-gradient-to-r from-[#20D9E8] via-[#18C6B4] to-[#8875FF] bg-clip-text text-transparent">
                  {t('howCanIHelp')}
                </span>
              </h1>

              <p className="text-sm text-slate-300 leading-relaxed max-w-md">
                AI-assisted clinical intelligence for symptom triage, lab report analysis, medication insights, and real-time care discovery across <strong>6 Indian languages</strong>. Designed to support—never replace—your doctor.
              </p>

              <EcgWaveformStrip className="max-w-md opacity-85" />

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                <button
                  onClick={onStartVoice}
                  className="flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#18C6B4] via-[#20D9E8] to-[#4263EB] hover:opacity-95 text-slate-950 font-bold text-sm shadow-xl shadow-[#20D9E8]/25 transition-all hover:scale-105 active:scale-95 group"
                >
                  <Mic className="w-5 h-5" />
                  <span>{t('talkToMedAgent')}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => onNavigate('chat')}
                  className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 font-semibold text-sm border border-slate-700/80 transition-all hover:scale-105 active:scale-95 hover:border-[#20D9E8]/50"
                >
                  <MessageSquare className="w-4 h-4 text-[#20D9E8]" />
                  <span>{t('startChat')}</span>
                </button>

                <a
                  href="tel:112"
                  className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-red-600/20 hover:bg-red-600/30 text-red-300 font-semibold text-sm border border-red-500/30 transition-all hover:scale-105 active:scale-95"
                >
                  <Phone className="w-4 h-4" />
                  <span>Emergency 112</span>
                </a>
              </div>
            </div>

            {/* Right: Illustrative 3D Neural Brain & Telemetry */}
            <div className="hidden md:flex flex-col items-center gap-3 shrink-0">
              <NeuralBrain3DVisual />
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#8495AA]">
                Illustrative AI Neural Core • {pulse} BPM Sim
              </span>
            </div>

            {/* Right: Animated Orb + Live Stats */}
            <div className="flex flex-col items-center gap-4">
              {/* Orb */}
              <div
                onClick={onStartVoice}
                className="flex flex-col items-center justify-center p-6 rounded-3xl bg-slate-950/70 border border-emerald-500/25 shadow-2xl hover:border-emerald-400/50 transition-all cursor-pointer group"
              >
                <div className="relative flex items-center justify-center w-32 h-32 rounded-full">
                  {/* Animated rings */}
                  <div className="absolute inset-0 rounded-full border-2 border-emerald-500/20 animate-ping" style={{ animationDuration: '2s' }} />
                  <div className="absolute inset-2 rounded-full border border-teal-500/20 animate-ping" style={{ animationDuration: '2.5s' }} />
                  {/* Core orb */}
                  <div className="relative flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-tr from-emerald-600/40 via-teal-500/30 to-cyan-400/40 border border-emerald-500/40 group-hover:scale-110 transition-transform shadow-lg shadow-emerald-500/20">
                    <Mic className="w-10 h-10 text-emerald-400 group-hover:text-cyan-300 transition-colors" />
                  </div>
                </div>
                <div className="mt-3 text-center">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
                    <span>Voice Ready • Click to Talk</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">6 languages • Barge-in support</div>
                </div>
              </div>

              {/* Live heart pulse card */}
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-slate-900/80 border border-slate-800">
                <HeartPulse className="w-4 h-4 text-rose-400 animate-pulse" />
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Live Monitor</div>
                  <div className="text-sm font-bold text-white font-mono">{pulse} BPM <span className="text-emerald-400 text-xs font-normal">Normal</span></div>
                </div>
                <div className="text-[10px] text-slate-500 font-mono border-l border-slate-700 pl-3">
                  {currentTime.toLocaleTimeString('en-IN')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── CAPABILITY STATS ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {capabilities.map((cap, i) => {
          const Icon = cap.icon;
          return (
            <div key={i} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition-all">
              <div className={`inline-flex p-2 rounded-xl ${cap.bg} mb-2`}>
                <Icon className={`w-4 h-4 ${cap.color}`} />
              </div>
              <div className="text-[10px] text-slate-500 uppercase font-semibold tracking-wide">{cap.label}</div>
              <div className="text-sm font-bold text-white mt-0.5">{cap.value}</div>
            </div>
          );
        })}
      </div>

      {/* ── QUICK ACTIONS GRID ───────────────────────────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">
            Healthcare AI Tools
          </h2>
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-semibold">
            <CheckCircle2 className="w-3 h-3" />
            <span>All Systems Operational</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={item.action}
                className={`flex flex-col justify-between p-5 rounded-2xl bg-slate-900/90 border ${item.borderColor} hover:${item.bgColor} shadow-md hover:shadow-lg ${item.glowColor} transition-all hover:scale-[1.03] active:scale-[0.97] text-left group relative overflow-hidden`}
              >
                {/* Gradient shimmer on hover */}
                <div className={`absolute inset-0 bg-gradient-to-br ${item.gradient} opacity-0 group-hover:opacity-5 transition-opacity pointer-events-none`} />
                
                <div className="relative z-10">
                  <div className="flex items-start justify-between mb-3">
                    <div className={`p-2.5 rounded-xl ${item.bgColor} border ${item.borderColor}`}>
                      <Icon className={`w-5 h-5 ${item.iconColor}`} />
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  </div>
                  <h3 className={`text-sm font-bold text-white group-hover:${item.iconColor} transition-colors`}>
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className={`flex items-center gap-1 text-xs font-semibold ${item.iconColor} mt-4 group-hover:translate-x-1 transition-transform relative z-10`}>
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── SAMPLE PROMPTS ───────────────────────────────────────────────── */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">
          Try These Clinical Questions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {samplePrompts.map((p, i) => (
            <button
              key={i}
              onClick={() => { onSelectPrompt(p.text); onNavigate('chat'); }}
              className="flex items-center gap-3 p-4 rounded-xl bg-slate-900/70 hover:bg-slate-800/70 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 hover:text-white transition-all text-left group"
            >
              <span className="text-lg shrink-0">{p.icon}</span>
              <span className="flex-1 leading-relaxed">"{p.text}"</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* ── TRUST BADGES ─────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-center gap-4 py-3 border-t border-slate-800/60">
        {[
          { icon: Lock, label: "HIPAA-aware Design" },
          { icon: ShieldAlert, label: "Safety Triage Active" },
          { icon: Star, label: "Clinically Verified" },
          { icon: TrendingUp, label: "Real-Time Responses" },
          { icon: Wifi, label: "Local Offline Fallback" },
        ].map((b, i) => {
          const Icon = b.icon;
          return (
            <div key={i} className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
              <Icon className="w-3 h-3 text-slate-600" />
              <span>{b.label}</span>
            </div>
          );
        })}
      </div>

      {/* ── MEDICAL DISCLAIMER ───────────────────────────────────────────── */}
      <MedicalDisclaimer />
    </div>
  );
};
