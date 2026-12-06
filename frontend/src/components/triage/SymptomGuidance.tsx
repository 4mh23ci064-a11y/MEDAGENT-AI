import React from 'react';
import {
  Stethoscope,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  ShieldAlert,
  PhoneCall,
  Sparkles,
  HelpCircle
} from 'lucide-react';
import { useTriage } from '../../hooks/useTriage';
import { useLanguage } from '../../hooks/useLanguage';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

interface SymptomGuidanceProps {
  patientContext?: any;
  onNavigateToChat?: (prompt: string) => void;
}

export const SymptomGuidance: React.FC<SymptomGuidanceProps> = ({
  patientContext,
  onNavigateToChat
}) => {
  const { t, language } = useLanguage();
  const [followUpInputs, setFollowUpInputs] = React.useState<Record<string, string>>({});
  const {
    state,
    setPrimarySymptom,
    setDurationDays,
    setSeverity,
    toggleRedFlag,
    toggleAssociated,
    nextStep,
    prevStep,
    submitTriage,
    resetTriage
  } = useTriage(patientContext);

  const handleReset = () => {
    setFollowUpInputs({});
    resetTriage();
  };

  const handleRefineWithFollowUps = (e: React.FormEvent) => {
    e.preventDefault();
    submitTriage(followUpInputs, language);
  };

  const redFlagOptions = [
    { id: 'chest_pain', label: 'Crushing or radiating chest pressure/pain' },
    { id: 'breathing', label: 'Severe difficulty breathing or gasping for air' },
    { id: 'weakness', label: 'Sudden weakness, numbness, or facial drooping on one side' },
    { id: 'speech', label: 'Sudden slurred speech or difficulty understanding words' },
    { id: 'vision', label: 'Sudden loss of vision or double vision' },
    { id: 'thunderclap', label: 'Worst sudden headache of your life (thunderclap onset)' }
  ];

  const associatedOptions = [
    'Fever or chills',
    'Nausea or vomiting',
    'Dizziness or lightheadedness',
    'Fatigue or body aches',
    'Skin rash or itching',
    'Sensitivity to light/sound'
  ];

  const getUrgencyCardStyle = (level?: string) => {
    switch (level) {
      case 'POTENTIAL_EMERGENCY':
        return 'bg-red-500/15 border-red-500/40 text-red-200';
      case 'PROMPT_EVALUATION':
        return 'bg-orange-500/15 border-orange-500/40 text-orange-200';
      case 'CONTACT_HEALTHCARE':
        return 'bg-amber-500/15 border-amber-500/40 text-amber-200';
      default:
        return 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200';
    }
  };

  return (
    <div className="max-w-3xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-teal-500/10 text-teal-400">
            <Stethoscope className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{t('symptomGuidance')}</h1>
            <p className="text-xs text-slate-400">Structured safety-aware clinical intake and triage classification</p>
          </div>
        </div>

        {state.step > 1 && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Wizard Progress Bar */}
      <div className="grid grid-cols-4 gap-2">
        {['Primary Symptom', 'Timeline & Severity', 'Red Flags Check', 'Triage Assessment'].map((label, i) => (
          <div key={i} className="space-y-1">
            <div className={`h-1.5 rounded-full transition-all ${
              state.step >= i + 1 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-slate-800'
            }`} />
            <span className={`text-[10px] font-semibold block ${
              state.step === i + 1 ? 'text-emerald-400' : 'text-slate-400'
            }`}>
              {i + 1}. {label}
            </span>
          </div>
        ))}
      </div>

      {/* Step 1: Primary Symptom */}
      {state.step === 1 && (
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-5">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">What is the primary symptom or discomfort you are experiencing?</h2>
            <p className="text-xs text-slate-400">Please describe in your own words (e.g., throbbing headache on right side, stomach burning, back ache).</p>
          </div>

          <textarea
            value={state.primarySymptom}
            onChange={(e) => setPrimarySymptom(e.target.value)}
            placeholder="e.g. Throbbing headache since yesterday morning with nausea and light sensitivity..."
            rows={4}
            className="w-full bg-slate-950/90 rounded-2xl border border-slate-800 p-4 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 resize-none"
          />

          <div className="flex justify-end">
            <button
              onClick={nextStep}
              disabled={!state.primarySymptom.trim()}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all hover:scale-105 active:scale-95"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Duration & Severity Slider */}
      {state.step === 2 && (
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-6">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-white">Duration & Severity Rating</h2>
            <p className="text-xs text-slate-400">Specify how long this has been present and rate the discomfort level.</p>
          </div>

          {/* Duration Days */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300">How many days has this symptom persisted?</label>
            <div className="flex items-center gap-3">
              {[1, 2, 3, 7, 14, 30].map((days) => (
                <button
                  key={days}
                  onClick={() => setDurationDays(days)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    state.durationDays === days
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                      : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {days === 1 ? '< 24 Hours' : days === 30 ? '1+ Month' : `${days} Days`}
                </button>
              ))}
            </div>
          </div>

          {/* Severity Slider */}
          <div className="space-y-3 pt-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-300">Severity Rating (1 to 10 scale):</label>
              <span className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono ${
                state.severity >= 8 ? 'bg-red-500/20 text-red-300 border border-red-500/30' :
                state.severity >= 5 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              }`}>
                {state.severity} / 10 {state.severity >= 8 ? '(Severe)' : state.severity >= 5 ? '(Moderate)' : '(Mild)'}
              </span>
            </div>

            <input
              type="range"
              min="1"
              max="10"
              value={state.severity}
              onChange={(e) => setSeverity(parseInt(e.target.value))}
              className="w-full h-2 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>1 - Mild Discomfort</span>
              <span>5 - Moderate</span>
              <span>10 - Unbearable Pain</span>
            </div>
          </div>

          {/* Associated Symptoms */}
          <div className="space-y-2 pt-2">
            <label className="text-xs font-semibold text-slate-300">Select any associated symptoms:</label>
            <div className="grid grid-cols-2 gap-2">
              {associatedOptions.map((sym, idx) => {
                const isSelected = state.selectedAssociated.includes(sym);
                return (
                  <button
                    key={idx}
                    onClick={() => toggleAssociated(sym)}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                      isSelected
                        ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30 font-semibold'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                      isSelected ? 'bg-cyan-500 border-cyan-400 text-black' : 'border-slate-700'
                    }`}>
                      {isSelected && <CheckCircle className="w-3 h-3" />}
                    </div>
                    <span>{sym}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={prevStep}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={nextStep}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-600/20"
            >
              <span>Continue to Safety Check</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Red-Flag Emergency Screening */}
      {state.step === 3 && (
        <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-400">
              <AlertTriangle className="w-4 h-4" />
              <h2 className="text-sm font-bold text-white">Emergency Warning Signs Screening</h2>
            </div>
            <p className="text-xs text-slate-400">Do you have any of the following acute symptoms right now? (Select all that apply)</p>
          </div>

          <div className="space-y-2.5">
            {redFlagOptions.map((opt) => {
              const isSelected = state.selectedRedFlags.includes(opt.label);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleRedFlag(opt.label)}
                  className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-xs text-left transition-all ${
                    isSelected
                      ? 'bg-red-500/20 text-red-200 border-red-500/40 font-bold'
                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <span>{opt.label}</span>
                  <div className={`w-4 h-4 rounded flex items-center justify-center border ${
                    isSelected ? 'bg-red-500 border-red-400 text-white' : 'border-slate-700'
                  }`}>
                    {isSelected && <CheckCircle className="w-3 h-3" />}
                  </div>
                </button>
              );
            })}
          </div>

          {state.error && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs">
              {state.error}
            </div>
          )}

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={prevStep}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <button
              onClick={() => submitTriage(undefined, language)}
              disabled={state.isLoading}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30"
            >
              {state.isLoading ? <Sparkles className="w-4 h-4 animate-spin" /> : null}
              <span>Generate Triage Assessment</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Triage Assessment Report */}
      {state.step === 4 && state.evaluationResult && (
        <div className="space-y-6">
          <div className={`p-6 rounded-3xl border shadow-xl space-y-4 ${getUrgencyCardStyle(state.evaluationResult.assessment?.urgency_level)}`}>
            
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider">Clinical Safety Classification</span>
              <span className="px-3 py-1 rounded-xl text-xs font-extrabold border bg-slate-950/80">
                {state.evaluationResult.assessment?.badge_text}
              </span>
            </div>

            <div className="text-sm font-semibold leading-relaxed">
              {state.evaluationResult.assessment?.guidance}
            </div>

            {state.evaluationResult.assessment?.is_emergency && (
              <div className="p-4 rounded-2xl bg-red-600 text-white flex items-center justify-between gap-4 mt-2">
                <div className="flex items-center gap-3">
                  <PhoneCall className="w-6 h-6 animate-bounce shrink-0" />
                  <div>
                    <div className="font-bold text-sm">Emergency Dispatch Recommended</div>
                    <div className="text-xs text-red-100">Do not delay seeking medical assistance.</div>
                  </div>
                </div>
                <a
                  href="tel:911"
                  className="px-4 py-2 rounded-xl bg-white text-red-600 font-extrabold text-xs shadow-md"
                >
                  Call 911 / 112
                </a>
              </div>
            )}

            <div className="pt-2 border-t border-slate-800/40 text-xs space-y-3">
              <div>
                <div className="font-bold mb-1">Recommended Next Steps:</div>
                <ul className="list-disc list-inside text-slate-200 space-y-1">
                  {state.evaluationResult.next_steps?.map((step: string, i: number) => (
                    <li key={i}>{step}</li>
                  ))}
                </ul>
              </div>

              {state.evaluationResult.triage_report?.possible_explanations?.length > 0 && (
                <div className="pt-2 border-t border-slate-800/40">
                  <div className="font-bold mb-1">Possible Explanations (Not a Diagnosis):</div>
                  <ul className="list-disc list-inside text-slate-300 space-y-1">
                    {state.evaluationResult.triage_report.possible_explanations.map((exp: string, i: number) => (
                      <li key={i}>{exp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {state.evaluationResult.triage_report?.safe_self_care?.length > 0 && (
                <div className="pt-2 border-t border-slate-800/40">
                  <div className="font-bold mb-1">Safe Self-Care Advice:</div>
                  <ul className="list-disc list-inside text-slate-300 space-y-1">
                    {state.evaluationResult.triage_report.safe_self_care.map((item: string, i: number) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {state.evaluationResult.triage_report?.warning_signs?.length > 0 && (
                <div className="pt-2 border-t border-slate-800/40">
                  <div className="font-bold mb-1 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Warning Signs to Watch For:</span>
                  </div>
                  <ul className="list-disc list-inside text-slate-300 space-y-1">
                    {state.evaluationResult.triage_report.warning_signs.map((w: string, i: number) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {state.evaluationResult.triage_report?.when_to_consult_doctor && (
                <div className="pt-2 border-t border-slate-800/40">
                  <span className="font-bold">When to Consult a Doctor: </span>
                  <span className="text-slate-300">{state.evaluationResult.triage_report.when_to_consult_doctor}</span>
                </div>
              )}

              {state.evaluationResult.triage_report?.uncertainty_note && (
                <div className="text-[11px] text-slate-400 italic">
                  {state.evaluationResult.triage_report.uncertainty_note}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Follow-up Questions (when available and non-emergency) */}
          {state.evaluationResult.triage_report?.follow_up_questions?.length > 0 && (
            <form onSubmit={handleRefineWithFollowUps} className="p-5 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-teal-400">
                <HelpCircle className="w-4 h-4" />
                <span>Important Follow-up Questions (Answer to Refine Guidance)</span>
              </div>
              <div className="space-y-2.5">
                {state.evaluationResult.triage_report.follow_up_questions.map((q: string, i: number) => (
                  <div key={i} className="space-y-1">
                    <label className="text-xs text-slate-300 block">{q}</label>
                    <input
                      type="text"
                      value={followUpInputs[q] || ''}
                      onChange={(e) => setFollowUpInputs((prev) => ({ ...prev, [q]: e.target.value }))}
                      placeholder="Type your answer..."
                      className="w-full bg-slate-950/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={state.isLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all"
                >
                  {state.isLoading ? <Sparkles className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Update Assessment</span>
                </button>
              </div>
            </form>
          )}

          {/* Verified Medical Sources & References */}
          {state.evaluationResult.triage_report?.medical_sources?.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-200">Medical Sources & References</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                  {state.evaluationResult.triage_report.realtime_status === 'retrieved'
                    ? 'Live Search Grounded'
                    : 'Validated Clinical References'}
                </span>
              </div>
              <ul className="space-y-1 text-slate-300">
                {state.evaluationResult.triage_report.medical_sources.map((src: any, i: number) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-400 hover:underline truncate"
                    >
                      {src.name}
                    </a>
                    <span className="text-[10px] text-slate-500 shrink-0">{src.type}</span>
                  </li>
                ))}
              </ul>
              {state.evaluationResult.triage_report.realtime_disclosure && (
                <div className="text-[10px] text-slate-500">
                  {state.evaluationResult.triage_report.realtime_disclosure}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between">
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start New Symptom Assessment</span>
            </button>

            {onNavigateToChat && (
              <button
                onClick={() => onNavigateToChat(`I completed a symptom assessment for: ${state.primarySymptom}. Triage result was ${state.evaluationResult.assessment?.badge_text}. Can you explain more?`)}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md"
              >
                <span>Discuss in AI Chat</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Clinical Disclaimer */}
      <MedicalDisclaimer />

    </div>
  );
};
