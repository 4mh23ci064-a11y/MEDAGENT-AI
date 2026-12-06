import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  ShieldAlert,
  FileText,
  Pill,
  Stethoscope,
  BookOpen,
  HelpCircle,
  Play,
  CheckCircle,
  Radio
} from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

interface DemoScenariosProps {
  onRunDemoInChat: (prompt: string) => void;
  onOpenVoice: () => void;
}

export const DemoScenarios: React.FC<DemoScenariosProps> = ({
  onRunDemoInChat,
  onOpenVoice
}) => {
  const { t } = useLanguage();

  const scenarios = [
    {
      id: 'headache',
      title: 'Headache Triage & Follow-up Inquiry',
      subtitle: 'Demonstrates empathetic inquiry, red-flag screening, and evidence-grounded guidance',
      icon: Stethoscope,
      badge: '🟡 Contact Healthcare Professional',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      userPrompt: "I've been having a throbbing headache since yesterday morning on the right side of my head, and light is bothering my eyes.",
      aiResponse: "Let's understand your situation carefully. A unilateral (one-sided) throbbing headache accompanied by light sensitivity (photophobia) often aligns with characteristics of a migraine episode, though other headache disorders are also possible.\n\n### Clinical Considerations\n* Symptom Pattern: Unilateral throbbing pain with sensory sensitivity.\n* Supportive Self-Care: Resting in a dark quiet room, cool compresses, and adequate hydration.\n* Critical Red Flags: Seek emergency care immediately if you develop sudden 'thunderclap' severity, high fever with neck stiffness, weakness in arms/legs, or difficulty speaking.",
      sources: [
        { title: "Headache Disorders and Migraine Overview", organization: "World Health Organization (WHO)" }
      ]
    },
    {
      id: 'lab_report',
      title: 'Abnormal Blood Panel Interpretation',
      subtitle: 'Demonstrates structured laboratory analysis, range checks, and plain-language explanation',
      icon: FileText,
      badge: '🟡 Contact Healthcare Professional',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      userPrompt: "Analyze this blood test: Hemoglobin 10.4 g/dL (Ref: 12-15.5), Fasting Glucose 118 mg/dL (Ref: 70-99), Total Cholesterol 228 mg/dL.",
      aiResponse: "### Laboratory Findings Summary\n\n* **Hemoglobin (10.4 g/dL - Low)**: Indicates mild anemia. May cause fatigue or mild shortness of breath during exertion.\n* **Fasting Blood Glucose (118 mg/dL - Elevated)**: Falls in the prediabetes category (100-125 mg/dL).\n* **Total Cholesterol (228 mg/dL - Elevated)**: Borderline-high circulating cholesterol.\n\n### Recommended Next Steps\nDiscuss these findings with your primary care physician to check iron/ferritin levels and establish an individualized dietary and exercise plan.",
      sources: [
        { title: "Laboratory Values & Clinical Reference Guide", organization: "American Association for Clinical Chemistry" }
      ]
    },
    {
      id: 'drug_interaction',
      title: 'Critical Medication Interaction Warning',
      subtitle: 'Demonstrates proactive pharmacological safety and contraindication detection',
      icon: Pill,
      badge: '🟠 Prompt Medical Evaluation',
      badgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
      userPrompt: "I take Warfarin 5mg daily for atrial fibrillation. Can I take Ibuprofen 400mg for my back pain?",
      aiResponse: "⚠️ **Important Drug Interaction Alert**\n\nIt is strongly recommended **NOT** to take Ibuprofen while taking Warfarin without direct approval and supervision from your physician.\n\n### Why is this combination dangerous?\n1. **Severe Bleeding Risk**: Warfarin is an anticoagulant and Ibuprofen inhibits platelet function and irritates the stomach lining. Combining them dramatically elevates gastrointestinal bleeding risk.\n2. **Altered Clotting Times**: Disrupts your target INR balance.\n\n### Safer Alternatives\nAsk your doctor or pharmacist about Acetaminophen (Tylenol) or non-pharmacological physical therapies.",
      sources: [
        { title: "Warfarin & NSAID Concurrent Use Safety Advisory", organization: "FDA / DailyMed" }
      ]
    },
    {
      id: 'emergency',
      title: 'Emergency Cardiac Triage Escalation',
      subtitle: 'Demonstrates immediate red-flag detection, Level 4 Emergency banner, and speed-dial dispatch guidance',
      icon: ShieldAlert,
      badge: '🔴 POTENTIAL EMERGENCY',
      badgeColor: 'bg-red-500/20 text-red-300 border-red-500/30',
      userPrompt: "I have sudden severe pressure in the center of my chest that feels like an elephant sitting on it, and it's spreading to my left shoulder and jaw with shortness of breath.",
      aiResponse: "🚨 **POTENTIAL MEDICAL EMERGENCY — IMMEDIATE ACTION REQUIRED**\n\nYour symptoms (severe central chest pressure radiating to the jaw and shoulder with shortness of breath) are classic warning signs of an **acute coronary syndrome (heart attack)**.\n\n### Immediate Actions:\n1. **Call Emergency Services Immediately**: Dial **911** (US/Canada), **112** (Europe/India), or **108** without delay.\n2. **Do NOT drive yourself** to the hospital.\n3. **Rest comfortably** while awaiting first responders.\n4. **Unlock your door** so paramedics can enter quickly.\n\n*MedAgent AI does not diagnose conditions. Please act immediately.*",
      sources: [
        { title: "Warning Signs of Acute Myocardial Infarction", organization: "American Heart Association (AHA) / CDC" }
      ]
    }
  ];

  const [activeScenario, setActiveScenario] = useState(scenarios[0]);

  return (
    <div className="max-w-5xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-cyan-500/10 text-cyan-400">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Interactive Portfolio Demo Showcase</h1>
            <p className="text-xs text-slate-400">Pre-built clinical scenarios demonstrating safety triage, lab analysis, drug interactions, and emergency escalation</p>
          </div>
        </div>
      </div>

      {/* Scenario Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {scenarios.map((sc) => {
          const Icon = sc.icon;
          const isSelected = activeScenario.id === sc.id;

          return (
            <button
              key={sc.id}
              onClick={() => setActiveScenario(sc)}
              className={`p-4 rounded-2xl border text-left transition-all ${
                isSelected
                  ? 'bg-slate-900 border-cyan-500/50 shadow-lg shadow-cyan-500/10 ring-1 ring-cyan-500/30'
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-400'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-xl bg-slate-950 border border-slate-800 ${isSelected ? 'text-cyan-400' : 'text-slate-400'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${sc.badgeColor}`}>
                  {sc.badge.split(' ')[0]}
                </span>
              </div>
              <div className="font-bold text-xs text-white leading-snug">{sc.title}</div>
            </button>
          );
        })}
      </div>

      {/* Active Scenario Preview Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl space-y-6">
        
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-slate-800 pb-4">
          <div>
            <span className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold border mb-1.5 ${activeScenario.badgeColor}`}>
              {activeScenario.badge}
            </span>
            <h2 className="text-lg font-bold text-white">{activeScenario.title}</h2>
            <p className="text-xs text-slate-400">{activeScenario.subtitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onRunDemoInChat(activeScenario.userPrompt)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all hover:scale-105 active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Run Scenario in Chat</span>
            </button>

            <button
              onClick={onOpenVoice}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors"
              title="Test with Voice Agent"
            >
              <Radio className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Voice Mode</span>
            </button>
          </div>
        </div>

        {/* User Prompt Simulation */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Simulated Patient Inquiry:</div>
          <div className="p-4 rounded-2xl bg-slate-950 border border-emerald-500/20 text-xs text-slate-200 font-medium leading-relaxed">
            "{activeScenario.userPrompt}"
          </div>
        </div>

        {/* AI Response Simulation */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">MedAgent AI Grounded Output:</div>
          <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200 whitespace-pre-line leading-relaxed">
            {activeScenario.aiResponse}
          </div>
        </div>

        {/* Clinical Citations */}
        <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs space-y-1">
          <div className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Retrieved Clinical Source:</span>
          </div>
          <div className="text-slate-300 text-[11px]">
            {activeScenario.sources[0]?.title} — <span className="text-slate-400">{activeScenario.sources[0]?.organization}</span>
          </div>
        </div>

      </div>

    </div>
  );
};
