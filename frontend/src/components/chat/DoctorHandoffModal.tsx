import React, { useState, useEffect } from 'react';
import {
  FileText,
  Printer,
  Download,
  X,
  ShieldCheck,
  CheckCircle,
  HelpCircle,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import { ChatMessage, api } from '../../lib/api';

interface DoctorHandoffModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  patientContext?: any;
}

export const DoctorHandoffModal: React.FC<DoctorHandoffModalProps> = ({
  isOpen,
  onClose,
  messages,
  patientContext
}) => {
  const [summary, setSummary] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      api.generateDoctorSummary(messages, patientContext || {})
        .then((data) => {
          setSummary(data);
          setLoading(false);
        })
        .catch(() => {
          setLoading(false);
        });
    }
  }, [isOpen, messages, patientContext]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xl animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 no-print">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Clinical Consultation Summary (SBAR Format)
              </h2>
              <p className="text-xs text-slate-400">
                AI-synthesized patient symptom briefing for your doctor's visit
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Summary Body */}
        <div id="printable-doctor-summary" className="p-6 sm:p-8 overflow-y-auto space-y-6 text-slate-100 bg-slate-900">
          
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <Sparkles className="w-8 h-8 text-emerald-400 animate-spin mb-3" />
              <p className="text-sm">Synthesizing clinical consultation summary...</p>
            </div>
          ) : summary ? (
            <>
              {/* Document Header */}
              <div className="flex justify-between items-start border-b border-slate-800 pb-4">
                <div>
                  <div className="text-lg font-bold text-emerald-400">infiHeal AI Clinical Intake Brief</div>
                  <div className="text-xs text-slate-400">Generated: {summary.generated_at} | ID: {summary.summary_id}</div>
                </div>
                <div className="px-3 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 font-mono">
                  SBAR Format
                </div>
              </div>

              {/* Patient Profile Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
                <div>
                  <div className="text-slate-400 text-[10px] uppercase font-semibold">Patient</div>
                  <div className="font-semibold text-slate-200">{summary.patient_header?.name}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[10px] uppercase font-semibold">Age</div>
                  <div className="font-semibold text-slate-200">{summary.patient_header?.age}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[10px] uppercase font-semibold">Allergies</div>
                  <div className="font-semibold text-red-300">{summary.patient_header?.allergies}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[10px] uppercase font-semibold">Active Meds</div>
                  <div className="font-semibold text-slate-200">{summary.patient_header?.current_medications}</div>
                </div>
              </div>

              {/* SBAR Section 1: Situation */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">S</span>
                  <span>Situation (Chief Complaint)</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-200">
                  <p className="font-medium text-slate-100">{summary.situation?.chief_complaint}</p>
                  <p className="text-slate-400 mt-1">Initial Safety Assessment: <strong className="text-slate-200">{summary.situation?.urgency_classification}</strong></p>
                </div>
              </div>

              {/* SBAR Section 2: Background */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">B</span>
                  <span>Background & Timeline</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300 space-y-1">
                  <p>{summary.background?.patient_reported_history}</p>
                  <p className="text-[11px] text-slate-400">Known Baseline Health: {summary.background?.known_conditions}</p>
                </div>
              </div>

              {/* SBAR Section 3: Assessment */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">A</span>
                  <span>Assessment & Symptoms Noted</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300">
                  <ul className="list-disc list-inside space-y-0.5">
                    {summary.assessment?.key_symptoms_noted?.map((sym: string, i: number) => (
                      <li key={i}>{sym}</li>
                    ))}
                  </ul>
                  <p className="text-slate-400 text-[11px] mt-2 italic">{summary.assessment?.safety_precautions}</p>
                </div>
              </div>

              {/* SBAR Section 4: Recommendation & Questions */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono">R</span>
                  <span>Suggested Discussion Points for Physician</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-300 space-y-2">
                  <div className="font-semibold text-slate-200">Recommended Questions to Ask Your Doctor:</div>
                  <ul className="space-y-1">
                    {summary.recommendation?.questions_for_doctor?.map((q: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                        <span>{q}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Legal Clinical Disclaimer */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[10px] text-slate-400 leading-relaxed">
                <strong>Medical Notice:</strong> {summary.disclaimer}
              </div>
            </>
          ) : (
            <div className="text-center py-8 text-slate-400 text-sm">
              Unable to generate summary. Please ensure a conversation exists.
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
