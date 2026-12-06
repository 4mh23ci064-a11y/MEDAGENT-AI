import React from 'react';
import {
  PhoneCall,
  X,
  AlertTriangle,
  ShieldAlert,
  MapPin,
  HeartPulse
} from 'lucide-react';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EmergencyModal: React.FC<EmergencyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-2xl animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-3xl bg-slate-900 border border-red-500/40 shadow-2xl p-6 sm:p-8 space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 text-red-400">
            <div className="p-2 rounded-xl bg-red-500/20">
              <ShieldAlert className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Emergency Medical Assistance</h2>
              <p className="text-xs text-red-300">If you are in immediate danger, call emergency services</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Emergency Dispatch Speed-Dial Grid */}
        <div className="space-y-3">
          <a
            href="tel:911"
            className="flex items-center justify-between p-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold text-sm shadow-lg shadow-red-600/30 transition-all hover:scale-105 active:scale-95"
          >
            <div className="flex items-center gap-3">
              <PhoneCall className="w-5 h-5 animate-bounce" />
              <div>
                <div className="text-base font-extrabold">Dial 911</div>
                <div className="text-xs text-red-100 font-normal">United States & Canada Emergency Dispatch</div>
              </div>
            </div>
            <span className="text-xs uppercase tracking-wider px-2 py-1 rounded bg-black/20">Call Now</span>
          </a>

          <a
            href="tel:112"
            className="flex items-center justify-between p-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 transition-all hover:scale-105 active:scale-95"
          >
            <div className="flex items-center gap-3">
              <PhoneCall className="w-5 h-5 text-red-400" />
              <div>
                <div className="text-base font-extrabold">Dial 112</div>
                <div className="text-xs text-slate-400 font-normal">European Union & International Emergency Dispatch</div>
              </div>
            </div>
            <span className="text-xs uppercase tracking-wider px-2 py-1 rounded bg-slate-900 text-slate-300">Call</span>
          </a>

          <a
            href="tel:108"
            className="flex items-center justify-between p-4 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm border border-slate-700 transition-all hover:scale-105 active:scale-95"
          >
            <div className="flex items-center gap-3">
              <HeartPulse className="w-5 h-5 text-red-400" />
              <div>
                <div className="text-base font-extrabold">Dial 108 / 102</div>
                <div className="text-xs text-slate-400 font-normal">National Ambulance Service (India)</div>
              </div>
            </div>
            <span className="text-xs uppercase tracking-wider px-2 py-1 rounded bg-slate-900 text-slate-300">Call</span>
          </a>
        </div>

        {/* Life-Saving Protocol */}
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1.5">
          <div className="font-bold text-white flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>While Awaiting First Responders:</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-slate-400">
            <li>Remain calm and sit upright in a comfortable position.</li>
            <li>Unlock your front door so paramedics can enter immediately.</li>
            <li>Do not ingest solid food or drive yourself to the emergency department.</li>
          </ul>
        </div>

      </div>
    </div>
  );
};
