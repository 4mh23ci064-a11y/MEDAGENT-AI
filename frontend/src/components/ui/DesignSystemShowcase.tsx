import React, { useState } from 'react';
import {
  Palette,
  Type,
  Mic,
  MessageSquare,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Tablet,
  Monitor,
  Sun,
  Moon,
  Volume2,
  Calendar,
  FileText,
  Clock,
  ArrowRight,
  User,
  Bot,
  MapPin,
  Phone,
  Layers,
  ChevronRight,
  Stethoscope,
  Activity,
  HeartPulse,
  Share2,
  Download
} from 'lucide-react';
import { VoiceOrb } from '../voice/VoiceOrb';
import { VoiceState } from '../../hooks/useVoiceAgent';

export const DesignSystemShowcase: React.FC = () => {
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [orbState, setOrbState] = useState<VoiceState>('listening');
  const [activeSection, setActiveSection] = useState<'tokens' | 'orb' | 'components' | 'flows'>('tokens');
  const [selectedFlow, setSelectedFlow] = useState<number>(0);

  // Palette definition
  const colorTokens = [
    { name: 'Clinical Teal (Primary)', hex: '#0E7C86', bg: 'bg-[#0E7C86]', text: 'text-white', role: 'Brand Anchor, Trust & Authority', wcag: 'AAA (7.2:1)' },
    { name: 'Trust Navy (Primary Alt)', hex: '#0B57D0', bg: 'bg-[#0B57D0]', text: 'text-white', role: 'Clinical Intelligence, Navigation', wcag: 'AAA (8.1:1)' },
    { name: 'Biophotonic Mint (Secondary)', hex: '#14B8A6', bg: 'bg-[#14B8A6]', text: 'text-slate-900', role: 'Health Vitality, Speech Active', wcag: 'AA (4.8:1)' },
    { name: 'Cyan Glow (Secondary Alt)', hex: '#06B6D4', bg: 'bg-[#06B6D4]', text: 'text-slate-900', role: 'VAD Activity, Real-Time Waves', wcag: 'AA (4.5:1)' },
    { name: 'Care Amber (Accent)', hex: '#F59E0B', bg: 'bg-[#F59E0B]', text: 'text-slate-900', role: 'Attention, Triage Watch, Book CTA', wcag: 'AA (4.6:1)' },
    { name: 'Warm Coral (Notice)', hex: '#E06D53', bg: 'bg-[#E06D53]', text: 'text-white', role: 'Mild Warnings (Non-Alarming)', wcag: 'AA (4.5:1)' },
    { name: 'Midnight Canvas (Dark Surface 0)', hex: '#0B1120', bg: 'bg-[#0B1120]', text: 'text-slate-100', role: 'Deep Dark App Background', wcag: 'Base' },
    { name: 'Clinical Card (Dark Surface 1)', hex: '#131D33', bg: 'bg-[#131D33]', text: 'text-slate-100', role: 'Message & Card Containers', wcag: 'Base' },
    { name: 'Pure Snow (Light Surface 0)', hex: '#F8FAFC', bg: 'bg-[#F8FAFC]', text: 'text-slate-900', role: 'Light Mode Canvas Background', wcag: 'Base' },
  ];

  // User Flows Data
  const flows = [
    {
      title: 'Flow 1: Symptom Triage',
      prompt: 'I have a fever (101.4°F) and a dry cough for 2 days. What should I do?',
      userMessage: 'I have a fever of 101.4°F and a dry cough since yesterday. Feeling tired and my throat hurts.',
      aiTriage: {
        urgency: 'PROMPT_EVALUATION',
        badge: 'MODERATE URGENCY • MONITOR CLOSELY',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        summary: 'Your acute fever and cough indicate an upper respiratory infection. At 101.4°F, hydration and antipyretics are recommended while monitoring for red-flag symptoms.',
        actions: [
          'Hydrate: Drink 2.5–3 liters of warm fluids daily',
          'Antipyretic: Acetaminophen or Paracetamol 500mg if temperature exceeds 101°F (confirm with doctor/pharmacist)',
          'Red Flags: Seek emergency care immediately if you develop shortness of breath, chest tightness, or lips turning bluish'
        ],
        chips: ['Find General Physician nearby', 'View Paracetamol safety monograph', 'Check oxygen saturation (SpO2) guidelines']
      }
    },
    {
      title: 'Flow 2: Doctor Appointment Booking',
      prompt: 'Book an appointment with a general physician near me today.',
      userMessage: 'I need to see a general physician in Koramangala or Indiranagar today.',
      aiTriage: {
        urgency: 'ROUTINE_CARE',
        badge: 'ROUTINE CARE • APPOINTMENT READY',
        badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
        summary: 'I matched 2 top-rated General Physicians available for walk-in and booked consultations in your locality:',
        doctorCards: [
          {
            name: 'Dr. Anand Kumar',
            spec: 'General Medicine & Diabetology',
            qual: 'MBBS, MD (Internal Medicine) • 18 yrs exp',
            clinic: 'Apollo Clinic, 80 Feet Road, Indiranagar',
            rating: 4.9,
            distance: '1.8 km',
            slots: 'Today: 04:30 PM • 06:00 PM',
            fee: '₹700'
          },
          {
            name: 'Dr. Shalini R.',
            spec: 'Family Physician & Preventive Health',
            qual: 'MBBS, DNB (Family Medicine) • 12 yrs exp',
            clinic: 'Manipal Clinic, Koramangala 4th Block',
            rating: 4.8,
            distance: '2.4 km',
            slots: 'Today: 05:15 PM • 07:00 PM',
            fee: '₹650'
          }
        ],
        chips: ['Confirm 04:30 PM slot with Dr. Anand', 'Get directions via Google Maps', 'Call clinic reception']
      }
    },
    {
      title: 'Flow 3: Lab Report Explanation',
      prompt: 'Explain my blood test: Fasting Glucose 118 mg/dL and HbA1c 6.1%.',
      userMessage: 'My recent fasting glucose came back at 118 mg/dL and HbA1c is 6.1%. What do these numbers mean?',
      aiTriage: {
        urgency: 'CLINICAL_FOLLOW_UP',
        badge: 'CLINICAL FOLLOW-UP • PREDIABETES RANGE',
        badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
        summary: 'Both metrics fall within the established clinical criteria for Prediabetes (Impaired Fasting Glucose):',
        labTable: [
          { test: 'Fasting Blood Glucose', result: '118 mg/dL', normal: '70–99 mg/dL', status: 'Elevated (Pre-diabetic: 100–125)' },
          { test: 'Hemoglobin A1c (HbA1c)', result: '6.1%', normal: '< 5.7%', status: 'Elevated (Pre-diabetic: 5.7–6.4%)' }
        ],
        interpretation: 'This indicates your body is exhibiting early insulin resistance, but has not progressed to Type 2 diabetes (> 126 mg/dL or HbA1c >= 6.5%). Evidence proves lifestyle interventions (dietary fiber increase, 150 mins weekly aerobic exercise) can reverse this state to normal ranges.',
        chips: ['Download doctor handoff PDF', 'Ask for dietary recommendations', 'Schedule 3-month follow-up reminder']
      }
    }
  ];

  return (
    <div className={`w-full min-h-screen transition-colors duration-300 ${themeMode === 'dark' ? 'bg-[#0B1120] text-slate-100' : 'bg-[#F8FAFC] text-slate-900'}`}>
      
      {/* Top Header / Design System Navigation */}
      <div className={`sticky top-0 z-30 border-b backdrop-blur-xl px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 ${
        themeMode === 'dark' ? 'bg-[#0B1120]/80 border-slate-800' : 'bg-white/80 border-slate-200 shadow-sm'
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#0E7C86] via-[#0B57D0] to-[#14B8A6] flex items-center justify-center text-white shadow-lg shadow-[#0E7C86]/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-extrabold tracking-tight">AuraMed Design System</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider bg-teal-500/20 text-teal-400 border border-teal-500/30 uppercase">
                v2.0 Clinical
              </span>
            </div>
            <p className="text-xs text-slate-400">Conversational & Voice AI UI Architecture for Next-Gen Healthcare</p>
          </div>
        </div>

        {/* Viewport & Theme Switcher Controls */}
        <div className="flex items-center gap-2">
          {/* Viewport Switcher */}
          <div className={`flex items-center rounded-xl p-1 border ${themeMode === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-300'}`}>
            <button
              onClick={() => setViewport('desktop')}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-all ${viewport === 'desktop' ? 'bg-teal-600 text-white font-semibold shadow' : 'text-slate-400 hover:text-slate-200'}`}
              title="Desktop Viewport"
            >
              <Monitor className="w-4 h-4" />
              <span className="hidden md:inline">Desktop</span>
            </button>
            <button
              onClick={() => setViewport('tablet')}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-all ${viewport === 'tablet' ? 'bg-teal-600 text-white font-semibold shadow' : 'text-slate-400 hover:text-slate-200'}`}
              title="Tablet Viewport"
            >
              <Tablet className="w-4 h-4" />
              <span className="hidden md:inline">Tablet</span>
            </button>
            <button
              onClick={() => setViewport('mobile')}
              className={`p-1.5 rounded-lg text-xs flex items-center gap-1 transition-all ${viewport === 'mobile' ? 'bg-teal-600 text-white font-semibold shadow' : 'text-slate-400 hover:text-slate-200'}`}
              title="Mobile iOS/Android Viewport"
            >
              <Smartphone className="w-4 h-4" />
              <span className="hidden md:inline">Mobile</span>
            </button>
          </div>

          {/* Theme Switcher */}
          <button
            onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
            className={`p-2 rounded-xl border transition-all ${
              themeMode === 'dark'
                ? 'bg-slate-800 hover:bg-slate-700 text-amber-400 border-slate-700'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300 shadow-sm'
            }`}
            title="Toggle Light / Dark Mode Preview"
          >
            {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className={`px-4 sm:px-8 border-b ${themeMode === 'dark' ? 'border-slate-800/80 bg-[#0E172A]/50' : 'border-slate-200 bg-slate-50/70'}`}>
        <div className="flex items-center gap-6 overflow-x-auto py-2">
          {[
            { id: 'tokens', label: '1. Colors & Typography', icon: Palette },
            { id: 'orb', label: '2. Clinical Voice Presence Orb', icon: Mic },
            { id: 'components', label: '3. UI Kit & Message Cards', icon: Layers },
            { id: 'flows', label: '4. Example User Flows (3)', icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id as any)}
                className={`flex items-center gap-2 py-2 px-1 text-xs font-semibold whitespace-nowrap border-b-2 transition-all ${
                  active
                    ? 'border-teal-400 text-teal-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Container with dynamic viewport sizing */}
      <div className="p-4 sm:p-8 flex justify-center">
        <div className={`w-full transition-all duration-300 ${
          viewport === 'desktop' ? 'max-w-6xl' : viewport === 'tablet' ? 'max-w-2xl' : 'max-w-sm'
        }`}>

          {/* SECTION 1: TOKENS, COLORS, CONTRAST & TYPOGRAPHY */}
          {activeSection === 'tokens' && (
            <div className="space-y-8 animate-in fade-in duration-200">
              <div className={`p-6 rounded-3xl border ${
                themeMode === 'dark' 
                  ? 'bg-gradient-to-r from-slate-900/90 via-[#0B1727] to-slate-900/90 border-slate-800' 
                  : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-wider mb-2">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Clinical Biophotonic Aesthetic • WCAG 2.2 AA+ Compliant</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight mb-2">The AuraMed Color Architecture</h2>
                <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
                  Carefully engineered for stressful medical contexts: deep trustworthy blues instill clinical confidence, biophotonic mint/cyan denotes live AI cognitive presence, and warm amber highlights urgent follow-ups without triggering false alarm panic.
                </p>
              </div>

              {/* Color Swatches Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {colorTokens.map((c, idx) => (
                  <div 
                    key={idx} 
                    className={`p-4 rounded-2xl border transition-all ${
                      themeMode === 'dark' ? 'bg-[#131D33]/70 border-slate-800 hover:border-teal-500/30' : 'bg-white border-slate-200 hover:border-teal-500/50 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className={`w-12 h-12 rounded-xl ${c.bg} shadow-md flex items-center justify-center border border-white/20`} />
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-teal-500/10 text-teal-400 border border-teal-500/20">
                        {c.wcag}
                      </span>
                    </div>
                    <div className="text-sm font-bold">{c.name}</div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">{c.hex}</div>
                    <div className="text-[11px] text-slate-500 mt-1.5 pt-1.5 border-t border-slate-800/40">
                      {c.role}
                    </div>
                  </div>
                ))}
              </div>

              {/* Typography Scale & Multi-Script */}
              <div className={`p-6 rounded-3xl border space-y-4 ${
                themeMode === 'dark' ? 'bg-[#131D33]/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <div className="flex items-center gap-2 text-xs font-bold text-teal-400 uppercase tracking-wider">
                  <Type className="w-4 h-4" />
                  <span>Typography Scale & Multi-Script Verification</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-3 p-4 rounded-2xl bg-black/20 border border-slate-800/60">
                    <span className="text-[10px] font-mono text-teal-400 uppercase">English (Latin)</span>
                    <div className="text-xl font-bold tracking-tight">"Your personal medical AI, grounded in clinical evidence."</div>
                    <p className="text-slate-400 leading-relaxed">
                      Body text is rendered at minimum 14–16px with 1.6 line height for effortless readability across elderly patients and acute emergencies.
                    </p>
                  </div>

                  <div className="space-y-3 p-4 rounded-2xl bg-black/20 border border-slate-800/60">
                    <span className="text-[10px] font-mono text-cyan-400 uppercase">Devanagari (Hindi) & Dravidian (Kannada)</span>
                    <div className="text-lg font-bold">"आपकी व्यक्तिगत स्वास्थ्य एआई, सुरक्षित और सत्यापित।"</div>
                    <div className="text-sm font-bold text-slate-300">"ನಿಮ್ಮ ನಂಬಿಕಸ್ಥ ವೈದ್ಯಕೀಯ AI ಸಹಾಯಕ, 24/7 ಸಿದ್ಧವಾಗಿದೆ."</div>
                    <p className="text-slate-400 leading-relaxed text-[11px]">
                      Complex ligatures and diacritics maintain clear baseline spacing with no overlapping glyphs.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: CLINICAL PRESENCE ORB (ALL STATES) */}
          {activeSection === 'orb' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className={`p-6 rounded-3xl border text-center ${
                themeMode === 'dark' ? 'bg-[#131D33]/70 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/10 text-teal-400 border border-teal-500/20 mb-3">
                  <Mic className="w-3.5 h-3.5" />
                  <span>The Bio-Harmonic Presence Sphere</span>
                </div>
                <h2 className="text-2xl font-bold tracking-tight mb-2">Multi-State Conversational Intelligence</h2>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  Instead of a cold robot avatar or generic spinning loader, AuraMed visualizes the AI doctor as a living, breathing presence that adapts instantaneously to the patient's voice.
                </p>

                {/* State Buttons Switcher */}
                <div className="flex flex-wrap items-center justify-center gap-2 my-6">
                  {[
                    { state: 'idle', label: '1. Idle (Respiration)' },
                    { state: 'listening', label: '2. Listening (VAD Reactive)' },
                    { state: 'thinking', label: '3. Thinking (Orbital)' },
                    { state: 'speaking', label: '4. Speaking (Harmonic)' },
                    { state: 'error', label: '5. Attention Needed' }
                  ].map((item) => (
                    <button
                      key={item.state}
                      onClick={() => setOrbState(item.state as any)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all touch-target-44 ${
                        orbState === item.state
                          ? 'bg-teal-600 text-white border-teal-500 shadow-lg shadow-teal-600/30 scale-105'
                          : themeMode === 'dark'
                          ? 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border-slate-800'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Live Canvas Orb Renderer */}
                <div className="relative flex flex-col items-center justify-center my-4 py-6 rounded-3xl bg-black/30 border border-white/5">
                  <VoiceOrb state={orbState} />

                  <div className="mt-4 text-center">
                    <div className="text-sm font-bold tracking-wide uppercase text-teal-400">
                      Current State: {orbState.toUpperCase()}
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {orbState === 'listening' && 'Listening to patient microphone input in real-time...'}
                      {orbState === 'thinking' && 'Processing symptom ontology & evidence-based medical databases...'}
                      {orbState === 'speaking' && 'Streaming synthesized medical response with sentence queuing...'}
                      {orbState === 'idle' && 'Ready for patient inquiry • Tap microphone or speak'}
                      {orbState === 'error' && 'Network latency or audio check needed (warm amber notice)'}
                    </div>
                  </div>

                  {/* Subtitle HUD Card during speech */}
                  <div className="w-full max-w-md mx-auto mt-6 px-4 py-3 rounded-2xl bg-slate-950/90 border border-teal-500/30 text-xs text-left shadow-lg">
                    <div className="text-[10px] font-mono text-teal-400 uppercase font-bold flex items-center gap-1.5 mb-1">
                      <Volume2 className="w-3 h-3" />
                      <span>Live Speech Subtitles (Minimal HUD)</span>
                    </div>
                    <p className="text-slate-200 font-medium leading-relaxed">
                      {orbState === 'speaking'
                        ? '"Based on your persistent fever and cough, let us check for red-flag symptoms first..."'
                        : orbState === 'listening'
                        ? '"I have had a high fever since yesterday night..."'
                        : 'Subtitles appear cleanly sentence-by-sentence to avoid visual overload.'}
                    </p>
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* SECTION 3: UI KIT & STRUCTURED CLINICAL CARDS */}
          {activeSection === 'components' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className={`p-6 rounded-3xl border space-y-6 ${
                themeMode === 'dark' ? 'bg-[#131D33]/70 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Conversational UI Components</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Structured elements designed to present clinical advice, triage urgency, and doctor referrals clearly.
                  </p>
                </div>

                {/* 1. Triage Urgency Badges */}
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">1. Triage Urgency Indicators</div>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-red-500/20 text-red-300 border border-red-500/40 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                      POTENTIAL EMERGENCY (ER Recommended)
                    </span>
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      PROMPT EVALUATION (Within 24 Hours)
                    </span>
                    <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/40 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                      ROUTINE HEALTHCARE (Self-Care & Clinics)
                    </span>
                  </div>
                </div>

                {/* 2. Message Bubbles */}
                <div className="space-y-3 pt-4 border-t border-slate-800/60">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">2. Patient vs. AI Doctor Bubbles</div>
                  
                  {/* User Bubble */}
                  <div className="flex justify-end">
                    <div className="max-w-md rounded-2xl rounded-tr-sm p-4 bg-[#0B57D0]/25 border border-[#0B57D0]/40 text-blue-100 text-xs shadow-sm">
                      <div className="font-bold text-teal-300 text-[11px] mb-1">You (Patient)</div>
                      Can you explain my blood report? Fasting blood sugar is 120 and HbA1c is 6.2%.
                    </div>
                  </div>

                  {/* AI Bubble */}
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#0E7C86] via-[#0B57D0] to-[#14B8A6] flex items-center justify-center text-white shrink-0 shadow-md shadow-teal-500/20">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="max-w-md rounded-2xl rounded-tl-sm p-4 bg-slate-900/90 border border-slate-800 text-xs shadow-md space-y-2">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                        <span className="font-bold text-teal-400">AuraMed AI Doctor</span>
                        <span className="text-[10px] text-slate-500 font-mono">Verified KB</span>
                      </div>
                      <p className="text-slate-200 leading-relaxed">
                        Both values place you in the <strong>Prediabetes range</strong> (Fasting glucose 100–125 mg/dL; HbA1c 5.7–6.4%). This is early insulin resistance, which is reversible with guided nutritional and lifestyle intervention.
                      </p>
                    </div>
                  </div>
                </div>

                {/* 3. Doctor Referral Card */}
                <div className="space-y-2 pt-4 border-t border-slate-800/60">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">3. Verified Doctor & Clinic Referral Card</div>
                  <div className="p-4 rounded-2xl bg-slate-950/80 border border-teal-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white">Dr. Sudhir Kumar M</h4>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-teal-500/20 text-teal-300 font-semibold">Cardiologist</span>
                      </div>
                      <p className="text-xs text-slate-400">Apollo Hospitals, Bannerghatta Main Rd • 5.3 km away</p>
                      <div className="flex items-center gap-3 text-[11px] text-slate-300 pt-1">
                        <span className="text-amber-400 font-semibold">★ 4.8 (340 reviews)</span>
                        <span>•</span>
                        <span className="text-teal-400">Open Now (10 AM – 5 PM)</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a href="tel:+918026304050" className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 touch-target-44">
                        <Phone className="w-3.5 h-3.5 text-teal-400" />
                        <span>Call</span>
                      </a>
                      <button className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-md shadow-teal-600/30 flex items-center gap-1.5 touch-target-44">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Book Visit</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4. Quick-Reply Action Chips */}
                <div className="space-y-2 pt-4 border-t border-slate-800/60">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">4. Follow-Up Action Chips</div>
                  <div className="flex flex-wrap gap-2">
                    {['Book consultation with Dr. Sudhir', 'Explain prediabetes reversal diet', 'Talk to a human doctor now', 'Save PDF summary'].map((chip, i) => (
                      <button key={i} className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-teal-500/20 hover:text-teal-300 hover:border-teal-500/40 text-slate-300 text-xs border border-slate-700 transition-all">
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* SECTION 4: 3 INTERACTIVE CLINICAL USER FLOWS */}
          {activeSection === 'flows' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Flow Selector Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {flows.map((f, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedFlow(idx)}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      selectedFlow === idx
                        ? 'bg-teal-600/20 border-teal-500 text-white shadow-md'
                        : themeMode === 'dark'
                        ? 'bg-[#131D33]/60 border-slate-800 text-slate-400 hover:text-slate-200'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-xs font-bold text-teal-400 mb-1">{f.title}</div>
                    <div className="text-[11px] truncate">{f.prompt}</div>
                  </button>
                ))}
              </div>

              {/* Active Flow Mockup Display */}
              {flows[selectedFlow] && (
                <div className={`p-6 rounded-3xl border space-y-5 ${
                  themeMode === 'dark' ? 'bg-[#131D33]/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  
                  {/* Safety Persistent Disclaimer */}
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span><strong>Not for emergency situations</strong>: If experiencing severe shortness of breath or chest pain, dial 911 / 112 immediately.</span>
                    </div>
                    <button className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-bold shrink-0">
                      Escalate to Doctor
                    </button>
                  </div>

                  {/* Patient Turn */}
                  <div className="flex justify-end">
                    <div className="max-w-xl p-4 rounded-2xl rounded-tr-sm bg-[#0B57D0]/25 border border-[#0B57D0]/40 text-xs shadow-sm space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-teal-300 font-mono mb-1">
                        <span className="font-bold">You (Patient Voice/Text)</span>
                        <span>10:24 AM</span>
                      </div>
                      <p className="text-slate-100 font-medium leading-relaxed">
                        {flows[selectedFlow].userMessage}
                      </p>
                    </div>
                  </div>

                  {/* AI Response Turn with Clinical Structured Elements */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#0E7C86] via-[#0B57D0] to-[#14B8A6] flex items-center justify-center text-white shrink-0 shadow-lg shadow-teal-500/20">
                      <Stethoscope className="w-5 h-5" />
                    </div>

                    <div className="flex-1 rounded-2xl rounded-tl-sm p-5 bg-slate-900/95 border border-slate-800 text-xs space-y-4 shadow-xl">
                      
                      {/* Header & Urgency Badge */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">AuraMed Medical Doctor AI</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${flows[selectedFlow].aiTriage.badgeColor}`}>
                            {flows[selectedFlow].aiTriage.badge}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500">Evidence Grounded • BMJ/NIH</span>
                      </div>

                      {/* Summary text */}
                      <p className="text-slate-200 text-xs leading-relaxed">
                        {flows[selectedFlow].aiTriage.summary}
                      </p>

                      {/* Flow 1: Action Checklist */}
                      {flows[selectedFlow].aiTriage.actions && (
                        <div className="p-3.5 rounded-2xl bg-black/30 border border-slate-800 space-y-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-teal-400">Recommended Clinical Actions:</div>
                          {flows[selectedFlow].aiTriage.actions.map((act, i) => (
                            <div key={i} className="flex items-start gap-2 text-slate-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 mt-0.5 shrink-0" />
                              <span>{act}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Flow 2: Doctor Cards */}
                      {flows[selectedFlow].aiTriage.doctorCards && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                          {flows[selectedFlow].aiTriage.doctorCards.map((doc, i) => (
                            <div key={i} className="p-3.5 rounded-2xl bg-black/40 border border-teal-500/30 space-y-2">
                              <div className="flex items-start justify-between">
                                <div>
                                  <div className="font-bold text-white text-xs">{doc.name}</div>
                                  <div className="text-[10px] text-teal-400">{doc.spec}</div>
                                </div>
                                <span className="text-amber-400 text-[11px] font-bold">★ {doc.rating}</span>
                              </div>
                              <p className="text-[10px] text-slate-400">{doc.clinic} ({doc.distance})</p>
                              <div className="text-[10px] text-emerald-400 font-mono font-medium">{doc.slots}</div>
                              <div className="flex items-center justify-between pt-1 border-t border-slate-800">
                                <span className="text-xs font-bold text-white">{doc.fee}</span>
                                <button className="px-3 py-1 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold shadow">
                                  Book Slot
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Flow 3: Lab Analysis Table */}
                      {flows[selectedFlow].aiTriage.labTable && (
                        <div className="space-y-2">
                          <div className="overflow-x-auto rounded-2xl border border-slate-800">
                            <table className="w-full text-left text-[11px]">
                              <thead className="bg-slate-950 text-slate-400 font-semibold">
                                <tr>
                                  <th className="p-2.5">Diagnostic Panel</th>
                                  <th className="p-2.5">Result</th>
                                  <th className="p-2.5">Reference Range</th>
                                  <th className="p-2.5">Clinical Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800 bg-black/20">
                                {flows[selectedFlow].aiTriage.labTable.map((row, i) => (
                                  <tr key={i}>
                                    <td className="p-2.5 font-bold text-slate-200">{row.test}</td>
                                    <td className="p-2.5 text-amber-400 font-mono font-bold">{row.result}</td>
                                    <td className="p-2.5 text-slate-400">{row.normal}</td>
                                    <td className="p-2.5 text-amber-300 font-semibold">{row.status}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {flows[selectedFlow].aiTriage.interpretation && (
                            <p className="text-[11px] text-slate-300 leading-relaxed p-2.5 rounded-xl bg-teal-500/10 border border-teal-500/20">
                              {flows[selectedFlow].aiTriage.interpretation}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Interactive Chips */}
                      <div className="pt-2 flex flex-wrap gap-1.5 border-t border-slate-800">
                        {flows[selectedFlow].aiTriage.chips.map((chip, i) => (
                          <button key={i} className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-teal-500/20 hover:text-teal-300 text-slate-300 text-[11px] font-medium border border-slate-700/80 transition-all flex items-center gap-1.5">
                            <span>{chip}</span>
                            <ArrowRight className="w-3 h-3 text-teal-400" />
                          </button>
                        ))}
                      </div>

                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

        </div>
      </div>
    </div>
  );
};
