import React, { useEffect, useState } from 'react';
import {
  CheckCircle,
  ClipboardList,
  Download,
  FileText,
  History,
  Printer,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { api, HealthcarePlace, PatientProfileData } from '../../lib/api';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

interface DoctorHandoffDashboardProps {
  patientContext: PatientProfileData | null;
}

export const DoctorHandoffDashboard: React.FC<DoctorHandoffDashboardProps> = ({
  patientContext,
}) => {
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [durationDays, setDurationDays] = useState<number>(2);
  const [severity, setSeverity] = useState<number>(5);
  const [reportFindings, setReportFindings] = useState('');
  const [specialty, setSpecialty] = useState('General Medicine');
  const [doctorName, setDoctorName] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [reason, setReason] = useState('');
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [nearbyDoctors, setNearbyDoctors] = useState<HealthcarePlace[]>([]);
  const [preview, setPreview] = useState<any | null>(null);
  const [handoffs, setHandoffs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    api.getDoctorHandoffs()
      .then((res) => setHandoffs(res.handoffs || []))
      .catch(() => {});

    api.searchHealthcarePlaces({ type: 'doctor', limit: 8 })
      .then((res) => setNearbyDoctors(res.places || []))
      .catch(() => {});
  }, []);

  const handleSelectDoctor = (placeId: string) => {
    const doc = nearbyDoctors.find((d) => d.id === placeId);
    if (doc) {
      setDoctorName(doc.name);
      setFacilityName(doc.hospital_name || doc.address || '');
      if (doc.specialty) setSpecialty(doc.specialty);
    }
  };

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const data = await api.generateDoctorSummary([], patientContext || {}, undefined, {
        chief_complaint: chiefComplaint || 'General clinical consultation',
        duration_days: durationDays,
        severity,
        report_findings: reportFindings,
        doctor_info: {
          doctor_name: doctorName,
          specialty,
          facility_name: facilityName,
          reason,
        },
      });
      setPreview(data);
    } catch (err: any) {
      setError(err.message || 'Could not generate handoff preview.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmHandoff = async () => {
    if (!consentConfirmed) {
      setError('Please confirm patient consent before saving/sharing the handoff summary.');
      return;
    }
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await api.createDoctorHandoff({
        patient_context: patientContext || {},
        chief_complaint: chiefComplaint || 'General clinical consultation',
        duration_days: durationDays,
        severity,
        report_findings: reportFindings,
        doctor_name: doctorName || 'Selected Clinician',
        specialty,
        facility_name: facilityName || 'Not specified',
        reason,
        consent_confirmed: consentConfirmed,
      });
      setPreview(res.handoff);
      setSuccessMsg(res.message);
      const listRes = await api.getDoctorHandoffs();
      setHandoffs(listRes.handoffs || []);
    } catch (err: any) {
      setError(err.message || 'Failed to create handoff.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadTxt = () => {
    if (!preview) return;
    const sec = preview.handoff_sections || {};
    const text = [
      `INFIHEAL AI - CLINICAL HANDOFF SUMMARY (${preview.summary_id})`,
      `Generated: ${preview.generated_at}`,
      `NOTICE: ${preview.disclaimer}`,
      '',
      `A. PATIENT OVERVIEW (${sec.A_patient_overview?.source || ''})`,
      `Name: ${sec.A_patient_overview?.name} | Age: ${sec.A_patient_overview?.age} | Sex: ${sec.A_patient_overview?.biological_sex}`,
      '',
      `B. CHIEF COMPLAINT: ${sec.B_chief_complaint?.complaint}`,
      `C. SYMPTOMS & DURATION: ${sec.C_symptoms_and_duration?.reported_symptoms} (Duration: ${sec.C_symptoms_and_duration?.duration}, Severity: ${sec.C_symptoms_and_duration?.severity})`,
      `D. MEDICAL HISTORY: Conditions=${sec.D_relevant_medical_history?.chronic_conditions} | Meds=${sec.D_relevant_medical_history?.current_medications} | Allergies=${sec.D_relevant_medical_history?.known_allergies}`,
      `E. AVAILABLE MEDICAL REPORTS: ${sec.E_available_medical_reports?.findings}`,
      `F. IMPORTANT FINDINGS: ${(sec.F_important_findings?.highlights || []).join('; ')}`,
      `G. AI TRIAGE ASSESSMENT: ${sec.G_ai_triage_assessment?.urgency} - ${sec.G_ai_triage_assessment?.triage_notes}`,
      `H. WARNING SIGNS: ${(sec.H_urgency_and_warning_signs?.warning_signs || []).join('; ')}`,
      `I. QUESTIONS FOR DOCTOR:\n- ${(sec.I_questions_for_doctor || []).join('\n- ')}`,
      `J. TARGET CLINICIAN: ${sec.J_timestamp_and_source?.target_doctor} (${sec.J_timestamp_and_source?.target_specialty}) @ ${sec.J_timestamp_and_source?.target_facility}`,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${preview.summary_id || 'medagent_handoff'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sec = preview?.handoff_sections;

  return (
    <div className="max-w-5xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-400">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Doctor Handoff Dashboard</h1>
            <p className="text-xs text-slate-400">
              Prepare an AI-synthesized clinical brief with explicit patient consent for your healthcare provider
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs">{error}</div>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Intake & Doctor Selection Form */}
      <form onSubmit={handlePreview} className="p-5 rounded-3xl bg-slate-900/85 border border-slate-800 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Chief Complaint / Main Concern *</label>
            <input
              type="text"
              required
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g. Persistent throbbing headache with mild fever"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Select Nearby Verified Doctor (Optional)</label>
            <select
              onChange={(e) => handleSelectDoctor(e.target.value)}
              defaultValue=""
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="">Choose from directory or enter manually below</option>
              {nearbyDoctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.specialty})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Duration (Days)</label>
              <input
                type="number"
                min={0}
                max={365}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Severity (1-10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={severity}
                onChange={(e) => setSeverity(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Doctor Name</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                placeholder="Dr. Name"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Specialty</label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Hospital / Clinic</label>
            <input
              type="text"
              value={facilityName}
              onChange={(e) => setFacilityName(e.target.value)}
              placeholder="Clinic or hospital name"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Reason for Consultation</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Diagnostic evaluation, medication review"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Relevant Medical Report Findings (Optional)</label>
          <textarea
            rows={2}
            value={reportFindings}
            onChange={(e) => setReportFindings(e.target.value)}
            placeholder="Paste any key lab values or report notes to include..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white resize-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={consentConfirmed}
              onChange={(e) => setConsentConfirmed(e.target.checked)}
              className="accent-emerald-500 rounded"
            />
            <span>I authorize infiHeal AI to prepare and store this handoff summary for my doctor visit.</span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
            >
              {loading ? <Sparkles className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              <span>Preview Summary</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmHandoff}
              disabled={loading || !consentConfirmed}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Confirm & Save Handoff</span>
            </button>
          </div>
        </div>
      </form>

      {/* 10-Section Structured Handoff Preview */}
      {preview && sec && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-sm font-bold text-emerald-400">
                10-Section Clinical Handoff Brief ({preview.summary_id})
              </div>
              <div className="text-[11px] text-slate-400">{sec.J_timestamp_and_source?.label}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .TXT</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / PDF</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-200 mb-1">A. Patient Overview ({sec.A_patient_overview?.source})</div>
              <div className="text-slate-300">Name: {sec.A_patient_overview?.name} • Age: {sec.A_patient_overview?.age} • Sex: {sec.A_patient_overview?.biological_sex}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-200 mb-1">B. Chief Complaint ({sec.B_chief_complaint?.source})</div>
              <div className="text-slate-300">{sec.B_chief_complaint?.complaint}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-200 mb-1">C. Symptoms & Duration</div>
              <div className="text-slate-300">{sec.C_symptoms_and_duration?.reported_symptoms} (Duration: {sec.C_symptoms_and_duration?.duration}, Severity: {sec.C_symptoms_and_duration?.severity})</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-200 mb-1">D. Relevant Medical History</div>
              <div className="text-slate-300">Conditions: {sec.D_relevant_medical_history?.chronic_conditions} • Meds: {sec.D_relevant_medical_history?.current_medications} • Allergies: {sec.D_relevant_medical_history?.known_allergies}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-200 mb-1">E. Available Medical Reports</div>
              <div className="text-slate-300">{sec.E_available_medical_reports?.findings}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="font-bold text-slate-200 mb-1">G. AI Triage Assessment</div>
              <div className="text-slate-300">{sec.G_ai_triage_assessment?.urgency} — {sec.G_ai_triage_assessment?.triage_notes}</div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="font-bold text-cyan-300">F. Important Findings (AI-Synthesized — Requires Clinician Verification)</div>
            <ul className="list-disc list-inside text-slate-300">
              {(sec.F_important_findings?.highlights || []).map((h: string, i: number) => <li key={i}>{h}</li>)}
            </ul>
          </div>

          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
            <div className="font-bold text-amber-300">H. Urgency & Warning Signs</div>
            <div className="text-slate-200">{sec.H_urgency_and_warning_signs?.emergency_guidance}</div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <div className="font-bold text-emerald-300">I. Questions for the Doctor</div>
            <ul className="list-disc list-inside text-slate-300">
              {(sec.I_questions_for_doctor || []).map((q: string, i: number) => <li key={i}>{q}</li>)}
            </ul>
          </div>

          <div className="text-[11px] text-slate-400">
            <strong>J. Timestamp & Target:</strong> {sec.J_timestamp_and_source?.generated_at} • {sec.J_timestamp_and_source?.target_doctor} ({sec.J_timestamp_and_source?.target_specialty}) @ {sec.J_timestamp_and_source?.target_facility}
          </div>
        </div>
      )}

      {/* Saved Handoff Status Tracking */}
      {handoffs.length > 0 && (
        <div className="p-5 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-200">
            <History className="w-4 h-4 text-emerald-400" />
            <span>Your Saved Doctor Handoffs ({handoffs.length})</span>
          </div>
          <div className="space-y-2">
            {handoffs.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <div className="font-semibold text-white">{h.chief_complaint}</div>
                  <div className="text-[11px] text-slate-400">{h.handoff_id} • {h.doctor_name} ({h.specialty})</div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                  {h.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <MedicalDisclaimer />
    </div>
  );
};
