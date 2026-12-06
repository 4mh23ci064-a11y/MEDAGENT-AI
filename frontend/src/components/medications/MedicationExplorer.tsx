import React, { useState, useEffect } from 'react';
import {
  Pill,
  Search,
  AlertTriangle,
  ShieldCheck,
  BookOpen,
  CheckCircle,
  Sparkles,
  Upload,
  Clock,
  ChevronDown,
  ChevronUp,
  Layers,
  MessageCircleQuestion
} from 'lucide-react';
import { api } from '../../lib/api';
import { useLanguage } from '../../hooks/useLanguage';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

interface MedicationExplorerProps {
  onNavigateToChat?: (prompt: string) => void;
}

const SUGGESTIONS = ['Dolo 650', 'Pan 40', 'Cetirizine', 'Augmentin', 'Metformin', 'Ibuprofen', 'Atorvastatin'];

export const MedicationExplorer: React.FC<MedicationExplorerProps> = ({ onNavigateToChat }) => {
  const { t } = useLanguage();
  const [activeMode, setActiveMode] = useState<'lookup' | 'interactions' | 'upload'>('lookup');

  const [searchTerm, setSearchTerm] = useState('');
  const [medications, setMedications] = useState<any[]>([]);
  const [selectedMed, setSelectedMed] = useState<any | null>(null);
  const [unverifiedNotice, setUnverifiedNotice] = useState<any | null>(null);
  const [showFullMonograph, setShowFullMonograph] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Q&A state
  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<any | null>(null);
  const [qaLoading, setQaLoading] = useState(false);

  // Interaction checker state
  const [interInput, setInterInput] = useState('Dolo 650, Combiflam, Pantoprazole');
  const [interResult, setInterResult] = useState<any | null>(null);
  const [interLoading, setInterLoading] = useState(false);

  // Prescription / Strip Upload state
  const [rxResult, setRxResult] = useState<any | null>(null);
  const [rxLoading, setRxLoading] = useState(false);
  const [rxError, setRxError] = useState('');

  useEffect(() => {
    api.listAllMedications()
      .then((res) => {
        setMedications(res.medications || []);
        if (res.medications && res.medications.length > 0 && !selectedMed) {
          setSelectedMed(res.medications[0]);
        }
      })
      .catch((e) => console.error(e));
  }, []);

  const runSearch = async (term: string) => {
    if (!term.trim()) return;
    setIsLoading(true);
    setUnverifiedNotice(null);
    setQaResult(null);
    try {
      const res = await api.searchMedications(term);
      if (res.results && res.results.length > 0) {
        setSelectedMed(res.results[0]);
      } else if (res.unverified && res.unverified.length > 0) {
        setUnverifiedNotice(res.unverified[0]);
        setSelectedMed(null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(searchTerm);
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetMed = searchTerm.trim() || selectedMed?.medicine_name || selectedMed?.name;
    if (!targetMed || !question.trim()) return;
    setQaLoading(true);
    try {
      const res = await api.askMedicationQuestion(targetMed, question);
      setQaResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setQaLoading(false);
    }
  };

  const handleCheckInteractions = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = interInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (list.length < 2) return;
    setInterLoading(true);
    try {
      const res = await api.checkInteractions(list);
      setInterResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setInterLoading(false);
    }
  };

  const handleRxUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRxLoading(true);
    setRxError('');
    setRxResult(null);
    try {
      const res = await api.recognizeMedicineImage(file);
      setRxResult(res);
    } catch (err: any) {
      setRxError(err?.message || 'Failed to recognize medicine image.');
    } finally {
      setRxLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-400">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{t('medicineInfo')}</h1>
            <p className="text-xs text-slate-400">Verified pharmacology profiles, live FDA/RxNav references, interaction checker & prescription recognition</p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveMode('lookup')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${activeMode === 'lookup' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Medicine Lookup
          </button>
          <button
            onClick={() => setActiveMode('interactions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${activeMode === 'interactions' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Interactions
          </button>
          <button
            onClick={() => setActiveMode('upload')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${activeMode === 'upload' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            Scan Strip / Rx
          </button>
        </div>
      </div>

      {/* MODE 1: LOOKUP & AI Q&A */}
      {activeMode === 'lookup' && (
        <>
          <form onSubmit={handleSearch} className="relative">
            <div className="relative flex items-center rounded-2xl bg-slate-900 border border-slate-800 shadow-lg focus-within:border-amber-500/50">
              <Search className="w-5 h-5 text-slate-500 ml-4 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search brand or generic medicine (e.g., Dolo 650, Pan 40, Cetirizine, Metformin)..."
                className="w-full bg-transparent px-3 py-3.5 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="mr-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-md transition-colors"
              >
                {isLoading ? 'Verifying...' : 'Search'}
              </button>
            </div>
          </form>

          {/* Search Suggestions */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 font-semibold mr-1">Quick Verify:</span>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setSearchTerm(s);
                  runSearch(s);
                }}
                className="px-2.5 py-1 rounded-lg text-xs bg-slate-900 text-slate-300 border border-slate-800 hover:border-amber-500/40"
              >
                {s}
              </button>
            ))}
            {medications.slice(0, 4).map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setSelectedMed(m);
                  setUnverifiedNotice(null);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs border transition-all ${
                  selectedMed?.id === m.id
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>

          {unverifiedNotice && (
            <div className="p-5 rounded-2xl bg-amber-950/30 border border-amber-500/30 space-y-2 text-xs text-amber-200">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Medicine Not Reliably Verified</span>
              </div>
              <p>{unverifiedNotice.message}</p>
              {unverifiedNotice.similar_matches?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="text-slate-400">Did you mean:</span>
                  {unverifiedNotice.similar_matches.map((m: string) => (
                    <button
                      key={m}
                      onClick={() => {
                        setSearchTerm(m);
                        runSearch(m);
                      }}
                      className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {selectedMed && (
            <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl space-y-5 animate-in fade-in duration-200">
              {/* Title & Verification Badge */}
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-white">{selectedMed.medicine_name || selectedMed.name}</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-xs font-semibold border border-amber-500/30">
                      {selectedMed.generic_name}
                    </span>
                    {selectedMed.is_live_verified ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Live Source Verified
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[11px]">
                        General Reference
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Active Ingredient(s): {(selectedMed.active_ingredients || [selectedMed.generic_name]).join(', ')} · Strength: {selectedMed.strength || 'Check packaging'}
                  </div>
                </div>
                {selectedMed.last_checked && (
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Checked: {selectedMed.last_checked}</span>
                  </div>
                )}
              </div>

              {/* Concise Summary Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                  <div className="font-bold text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4" /> What It Is Used For
                  </div>
                  <p className="text-slate-300 leading-relaxed">{selectedMed.used_for || selectedMed.indications}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                  <div className="font-bold text-cyan-400 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" /> General Timing & Food Guidance
                  </div>
                  <p className="text-slate-300 leading-relaxed">{selectedMed.food_instructions || selectedMed.how_generally_taken}</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                  <div className="font-bold text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Common Side Effects
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {selectedMed.side_effects_summary || (selectedMed.common_side_effects || []).join(', ')}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/20 space-y-1.5">
                  <div className="font-bold text-rose-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Important Warnings & Precautions
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {selectedMed.important_warnings || (selectedMed.serious_warning_signs || []).join(' ')}
                  </p>
                </div>
              </div>

              {/* Expandable Full Details */}
              <button
                onClick={() => setShowFullMonograph(!showFullMonograph)}
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
              >
                {showFullMonograph ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                <span>{showFullMonograph ? 'Hide Detailed Pharmacology & Label Info' : 'Show Full Pharmacology, Contraindications, Missed Dose & Storage'}</span>
              </button>

              {showFullMonograph && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-800">
                  <div>
                    <div className="font-semibold text-slate-200 mb-1">How It Works</div>
                    <p className="text-slate-400">{selectedMed.how_it_works || selectedMed.mechanism || 'Refer to prescribing monograph.'}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200 mb-1">Contraindications</div>
                    <p className="text-slate-400">{selectedMed.contraindications || 'Do not take if allergic to any ingredient.'}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200 mb-1">Missed-Dose Guidance</div>
                    <p className="text-slate-400">{selectedMed.missed_dose_guidance || 'Take when remembered unless close to next dose. Never double-dose.'}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-200 mb-1">Pregnancy, Breastfeeding & Storage</div>
                    <p className="text-slate-400">{selectedMed.pregnancy_breastfeeding} {selectedMed.storage_instructions}</p>
                  </div>
                </div>
              )}

              {/* Sources */}
              {selectedMed.sources?.length > 0 && (
                <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-2 text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-300">Sources:</span>
                  {selectedMed.sources.map((src: any, idx: number) => (
                    <span key={idx} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800">
                      {src.source_name} ({src.is_live ? 'Live' : 'Reference'})
                    </span>
                  ))}
                </div>
              )}

              {/* Ask Medication AI Q&A */}
              <div className="pt-4 border-t border-slate-800 space-y-3">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <MessageCircleQuestion className="w-4 h-4 text-cyan-400" />
                  <span>Ask Medication AI about {selectedMed.medicine_name || selectedMed.name}</span>
                </div>
                <form onSubmit={handleAskQuestion} className="flex gap-2">
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g., Should I take this before or after food? What if I miss a dose?"
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-cyan-500/50"
                  />
                  <button
                    type="submit"
                    disabled={qaLoading}
                    className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
                  >
                    {qaLoading ? 'Checking...' : 'Ask AI'}
                  </button>
                </form>
                {qaResult && (
                  <div className="p-4 rounded-2xl bg-slate-950/80 border border-cyan-500/20 text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {qaResult.answer}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* MODE 2: MULTI-MEDICINE INTERACTION CHECKER */}
      {activeMode === 'interactions' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Layers className="w-4 h-4 text-amber-400" />
            <span>Multiple Medicine & Interaction Checker</span>
          </div>
          <form onSubmit={handleCheckInteractions} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={interInput}
              onChange={(e) => setInterInput(e.target.value)}
              placeholder="Enter 2 or more medicines separated by commas (e.g., Dolo 650, Combiflam, Pantoprazole)"
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200"
            />
            <button
              type="submit"
              disabled={interLoading}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
            >
              {interLoading ? 'Checking...' : 'Check Interactions'}
            </button>
          </form>

          {interResult && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(interResult.identified_medicines || []).map((m: any, idx: number) => (
                  <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-white">{m.input_name}</div>
                    <div className="text-amber-300">{m.generic_name}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Ingredients: {(m.active_ingredients || []).join(', ') || 'Unverified'}
                    </div>
                  </div>
                ))}
              </div>

              {(interResult.duplicate_ingredients || []).map((dup: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/40 text-rose-200">
                  <div className="font-bold">Duplicate Active Ingredient: {dup.ingredient}</div>
                  <p className="mt-1">{dup.warning} (Found in: {dup.medicines.join(', ')})</p>
                </div>
              ))}

              {(interResult.interactions || []).map((inter: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-amber-100 space-y-1">
                  <div className="font-bold">{inter.drug_1} + {inter.drug_2} — {inter.severity}</div>
                  <p>{inter.why_it_matters || inter.description}</p>
                  {inter.warning_symptoms && <p className="text-amber-300">Watch for: {inter.warning_symptoms}</p>}
                  {inter.recommended_next_step && <p className="text-emerald-300">Next step: {inter.recommended_next_step}</p>}
                  <div className="text-[10px] text-slate-400">Source: {inter.source}</div>
                </div>
              ))}

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
                <span className="font-semibold">Completeness ({interResult.completeness_status}): </span>
                {interResult.advice}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 3: PRESCRIPTION / STRIP RECOGNITION */}
      {activeMode === 'upload' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Upload className="w-4 h-4 text-cyan-400" />
            <span>Medicine Strip, Box & Prescription Recognition</span>
          </div>
          <p className="text-xs text-slate-400">
            Upload a clear photo (PNG/JPG) or PDF of a medicine strip, box, or prescription. Extracted names must be confirmed by you before checking interactions.
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{rxLoading ? 'Extracting & Verifying...' : 'Upload Strip Photo / Prescription'}</span>
            <input type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={handleRxUpload} className="hidden" />
          </label>

          {rxError && <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-300">{rxError}</div>}

          {rxResult && (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-200">
                {rxResult.safety_notice}
              </div>
              {(rxResult.extracted_medicines || []).map((m: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex justify-between">
                    <span className="font-bold text-white">{m.extracted_name} {m.extracted_strength}</span>
                    <span className="text-[11px] text-cyan-300">Confidence: {m.confidence}</span>
                  </div>
                  {m.packaging_info && <div className="text-slate-400">Packaging: {m.packaging_info}</div>}
                  {m.prescribed_instructions && <div className="text-emerald-300">Prescribed Instructions: {m.prescribed_instructions}</div>}
                  <button
                    onClick={() => {
                      setSearchTerm(m.extracted_name);
                      setActiveMode('lookup');
                      runSearch(m.extracted_name);
                    }}
                    className="mt-2 px-3 py-1 rounded-lg bg-amber-600/20 text-amber-300 border border-amber-500/30 text-[11px] font-semibold"
                  >
                    Confirm & View Verified Profile
                  </button>
                </div>
              ))}
              {rxResult.unclear_text?.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/30 text-rose-200">
                  Unclear / Illegible Text (confirm with pharmacist): {rxResult.unclear_text.join(', ')}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {onNavigateToChat && (
        <div className="flex justify-end">
          <button
            onClick={() => onNavigateToChat(`Tell me more about ${selectedMed?.medicine_name || selectedMed?.name || 'my medications'}`)}
            className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Continue in AI Health Chat</span>
          </button>
        </div>
      )}

      <MedicalDisclaimer />
    </div>
  );
};
