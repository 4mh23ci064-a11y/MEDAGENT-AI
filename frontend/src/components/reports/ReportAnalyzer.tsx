import React, { useState } from 'react';
import {
  FileText,
  Upload,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  HelpCircle,
  ArrowRight,
  ShieldAlert,
  FileCheck,
  Download,
  Printer
} from 'lucide-react';
import { api } from '../../lib/api';
import { useLanguage } from '../../hooks/useLanguage';
import { MedicalDisclaimer } from '../layout/MedicalDisclaimer';

interface ReportAnalyzerProps {
  onNavigateToChat?: (prompt: string) => void;
}

export const ReportAnalyzer: React.FC<ReportAnalyzerProps> = ({ onNavigateToChat }) => {
  const { t } = useLanguage();
  const [reportText, setReportText] = useState('');
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [processingStage, setProcessingStage] = useState<string | null>(null);
  const [lastFailedFile, setLastFailedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedSample, setSelectedSample] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleDownloadPdf = async () => {
    if (!analysis || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const blob = await api.downloadReportPdf(analysis);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `infiHeal_AI_${(analysis.filename || 'Report').replace(/[^a-zA-Z0-9._-]/g, '_')}_Analysis.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to download PDF report.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const samples = [
    {
      id: 'cbc',
      name: 'Complete Blood Count (CBC)',
      desc: 'Hemoglobin, WBC, Platelets, Hematocrit',
      content: `Patient Blood Panel (CBC with Diff)
Date: 2026-08-20
Hemoglobin: 10.8 g/dL (Normal: 12.0 - 15.5)
WBC: 6.9 x10^3/uL (Normal: 4.5 - 11.0)
Platelets: 240 x10^3/uL (Normal: 150 - 450)
Hematocrit: 33.2 % (Normal: 34.9 - 44.5)`
    },
    {
      id: 'metabolic',
      name: 'Metabolic & Lipid Panel',
      desc: 'Fasting Glucose, HbA1c, Cholesterol, Creatinine',
      content: `Comprehensive Metabolic & Lipid Panel
Date: 2026-08-18
Fasting Blood Glucose: 116 mg/dL (Normal: 70 - 99)
Hemoglobin A1c: 6.2 % (Normal: 4.0 - 5.6)
Total Cholesterol: 224 mg/dL (Normal: 125 - 200)
Serum Creatinine: 0.90 mg/dL (Normal: 0.59 - 1.04)`
    },
    {
      id: 'thyroid',
      name: 'Thyroid Function Panel',
      desc: 'TSH, Free T4',
      content: `Endocrine & Thyroid Function Panel
Date: 2026-08-10
Thyroid Stimulating Hormone (TSH): 5.8 mIU/L (Normal: 0.45 - 4.5)
Free Thyroxine (Free T4): 0.72 ng/dL (Normal: 0.8 - 1.8)`
    }
  ];

  const handleRunAnalysis = async (text: string) => {
    if (!text.trim() || isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);
    setLastFailedFile(null);
    setProcessingStage('Extracting parameters & analyzing report...');
    try {
      const res = await api.analyzeReportText(text);
      setAnalysis(res);
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to analyze report.');
    } finally {
      setIsLoading(false);
      setProcessingStage(null);
    }
  };

  const processUploadedFile = async (file: File) => {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMsg(null);
    setLastFailedFile(null);
    setSelectedSample(null);
    setProcessingStage(`Validating & extracting "${file.name}"...`);
    try {
      const res = await api.uploadReportFile(file);
      setAnalysis(res);
    } catch (err: any) {
      setLastFailedFile(file);
      setErrorMsg(err.message || 'Failed to process uploaded report.');
    } finally {
      setIsLoading(false);
      setProcessingStage(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleSelectSample = (sample: any) => {
    setSelectedSample(sample.id);
    setReportText(sample.content);
    handleRunAnalysis(sample.content);
  };

  const getStatusBadge = (status: string, flag: string) => {
    if (flag === 'critical') {
      return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">Critical {status}</span>;
    }
    if (status === 'Inconclusive' || status === 'Not determined') {
      return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-700/60 text-slate-300 border border-slate-600">Not determined</span>;
    }
    if (flag === 'warning' || status === 'High' || status === 'Low' || status === 'Abnormal') {
      return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">{status}</span>;
    }
    return <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Normal</span>;
  };

  return (
    <div className="max-w-4xl mx-auto w-full p-4 sm:p-6 space-y-6 animate-in fade-in duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-purple-500/10 text-purple-400">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">{t('analyzeReport')}</h1>
            <p className="text-xs text-slate-400">Automated lab range validation, plain-language insights, and doctor questions</p>
          </div>
        </div>
      </div>

      {/* Instant Sample Selectors */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Try Clinical Sample Reports
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {samples.map((s) => (
            <button
              key={s.id}
              onClick={() => handleSelectSample(s)}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                selectedSample === s.id
                  ? 'bg-purple-500/15 border-purple-500/40 text-purple-200'
                  : 'bg-slate-900/80 border-slate-800 hover:border-slate-700 text-slate-300'
              }`}
            >
              <div className="font-bold text-xs text-white">{s.name}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{s.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Manual Input or Upload Box */}
      <div className="p-5 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-3">
        <div className="text-xs font-semibold text-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span>Upload PDF/Image Report or Paste Medical Report Text:</span>
          <span className="text-[11px] text-slate-400 font-normal">Supports CBC, Lipid, LFT, KFT, Thyroid, Urine, ECG, Imaging & more</span>
        </div>

        {processingStage && (
          <div className="p-3 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-200 text-xs flex items-center gap-2">
            <Sparkles className="w-4 h-4 animate-spin shrink-0" />
            <span>{processingStage}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>{errorMsg}</span>
            {lastFailedFile && (
              <button
                type="button"
                onClick={() => processUploadedFile(lastFailedFile)}
                className="px-3 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold"
              >
                Retry Upload
              </button>
            )}
          </div>
        )}

        <textarea
          value={reportText}
          onChange={(e) => setReportText(e.target.value)}
          placeholder="e.g. Hemoglobin 10.4 g/dL, Fasting Glucose 118 mg/dL, TSH 5.8 mIU/L, or upload a PDF/JPG/PNG report below..."
          rows={5}
          className="w-full bg-slate-950/90 rounded-2xl border border-slate-800 p-4 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-purple-500/50 font-mono resize-none leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-purple-400" />
            <span>{isLoading ? 'Processing...' : 'Upload PDF / Image (JPG, PNG)'}</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv"
              onChange={handleFileUpload}
              disabled={isLoading}
              className="hidden"
            />
          </label>

          <button
            onClick={() => handleRunAnalysis(reportText)}
            disabled={!reportText.trim() || isLoading}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-40 text-white text-xs font-bold shadow-lg shadow-purple-600/20 transition-all hover:scale-105 active:scale-95"
          >
            {isLoading ? <Sparkles className="w-4 h-4 animate-spin" /> : <FileCheck className="w-4 h-4" />}
            <span>Analyze Laboratory Parameters</span>
          </button>
        </div>
      </div>

      {/* Analysis Results Card */}
      {analysis && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl space-y-6 animate-in fade-in duration-200">
          
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-emerald-400" />
              <h2 className="text-base font-bold text-white">Laboratory Findings Breakdown</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs font-mono">
                {analysis.results?.length} Tests Analyzed
              </span>
              {analysis.abnormal_count > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-semibold border border-amber-500/30">
                  {analysis.abnormal_count} Requiring Discussion
                </span>
              )}
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExportingPdf ? 'Generating PDF...' : 'Download Report as PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* A. Report Overview */}
          {analysis.structured_report?.overview && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-purple-300">
                  {analysis.structured_report.overview.report_type}
                  {analysis.filename ? ` • ${analysis.filename}` : ''}
                </span>
                <span className="text-[11px] text-slate-400">
                  Date: {analysis.structured_report.overview.test_date} • {analysis.structured_report.overview.readability_note}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {analysis.structured_report.overview.overall_summary}
              </p>
            </div>
          )}

          {/* G. Important Warnings (if any) */}
          {analysis.structured_report?.important_warnings?.length > 0 && (
            <div className="p-4 rounded-2xl bg-red-500/15 border border-red-500/40 space-y-1.5">
              <div className="text-xs font-bold text-red-300 uppercase tracking-wider flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                <span>Important Warnings</span>
              </div>
              <ul className="list-disc list-inside text-xs text-red-200 space-y-1">
                {analysis.structured_report.important_warnings.map((w: string, i: number) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* B. Structured Table */}
          {analysis.results?.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                    <th className="py-2.5 px-3">Test Parameter</th>
                    <th className="py-2.5 px-3">Observed Value</th>
                    <th className="py-2.5 px-3">Reference Range</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-200 font-mono">
                  {analysis.results.map((res: any, idx: number) => (
                    <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-3 font-semibold font-sans text-white">{res.test_name}</td>
                      <td className="py-3 px-3 font-bold text-slate-100">{res.value} {res.unit}</td>
                      <td className="py-3 px-3 text-slate-400">{res.reference_range}</td>
                      <td className="py-3 px-3">{getStatusBadge(res.status, res.flag)}</td>
                      <td className="py-3 px-3 font-sans text-[11px] text-slate-300">{res.explanation || res.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* C & D. Abnormal Findings & Medical Interpretation */}
          {analysis.structured_report?.abnormal_findings?.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
              <div className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Abnormal Findings</span>
              </div>
              <ul className="list-disc list-inside text-xs text-slate-200 space-y-1">
                {analysis.structured_report.abnormal_findings.map((f: string, i: number) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {/* D & E. Medical Interpretation & Health Insights */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Medical Interpretation & Health Insights</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {analysis.structured_report?.medical_interpretation || analysis.summary}
            </p>
            {analysis.structured_report?.health_insights?.length > 0 && (
              <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 pt-1">
                {analysis.structured_report.health_insights.map((ins: string, i: number) => (
                  <li key={i}>{ins}</li>
                ))}
              </ul>
            )}
          </div>

          {/* F. Recommendations */}
          {analysis.structured_report?.recommendations?.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-emerald-500/20 space-y-1.5">
              <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">Recommendations</div>
              <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                {analysis.structured_report.recommendations.map((rec: string, i: number) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}

          {/* H. Medical References */}
          {analysis.structured_report?.medical_references?.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300">Medical References</span>
                <span className="text-[10px] text-slate-500">
                  {analysis.structured_report.realtime_status === 'retrieved' ? 'Live Search Grounded' : 'Validated Clinical References'}
                </span>
              </div>
              <ul className="space-y-1">
                {analysis.structured_report.medical_references.map((ref: any, i: number) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <a href={ref.url} target="_blank" rel="noopener noreferrer" className="text-purple-300 hover:underline truncate">
                      {ref.name}
                    </a>
                    <span className="text-[10px] text-slate-500 shrink-0">{ref.type}</span>
                  </li>
                ))}
              </ul>
              {analysis.structured_report.realtime_disclosure && (
                <div className="text-[10px] text-slate-500">{analysis.structured_report.realtime_disclosure}</div>
              )}
            </div>
          )}

          {/* Questions to Ask Doctor */}
          {analysis.doctor_questions && (
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-purple-500/20 space-y-2">
              <div className="text-xs font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Suggested Questions for Your Physician</span>
              </div>
              <ul className="space-y-1 text-xs text-slate-300">
                {analysis.doctor_questions.map((q: string, i: number) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Ask in Chat Action */}
          {onNavigateToChat && (
            <div className="flex justify-end pt-2">
              <button
                onClick={() => onNavigateToChat(`Can you explain these blood test results in more detail? ${analysis.summary}`)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md transition-colors"
              >
                <span>Discuss Lab Report with Cheeku AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

        </div>
      )}

      {/* Clinical Disclaimer */}
      <MedicalDisclaimer />

    </div>
  );
};
