import React from 'react';
import { ShieldAlert, AlertTriangle } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';

interface MedicalDisclaimerProps {
  compact?: boolean;
}

export const MedicalDisclaimer: React.FC<MedicalDisclaimerProps> = ({ compact }) => {
  const { t } = useLanguage();

  if (compact) {
    return (
      <div className="flex items-center gap-2 py-1.5 px-3 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400">
        <ShieldAlert className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>{t('disclaimerText')}</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-slate-900/60 border border-slate-800/80 p-3.5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0 mt-0.5">
          <ShieldAlert className="w-4 h-4" />
        </div>
        <div className="text-xs text-slate-300 leading-relaxed">
          <p className="font-semibold text-slate-200 mb-0.5 flex items-center gap-1.5">
            <span>Medical Information Disclaimer</span>
          </p>
          <p className="text-slate-400">{t('disclaimerText')}</p>
        </div>
      </div>
    </div>
  );
};
