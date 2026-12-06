import React from 'react';
import { Activity, Brain, FileSearch, Mic } from 'lucide-react';

/**
 * Illustrative 3D-styled Neural Brain & Orbiting Clinical Nodes
 */
export const NeuralBrain3DVisual: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      aria-label="Illustrative 3D medical AI neural network visualization"
    >
      {/* Ambient Cyan & Violet Glow */}
      <div className="absolute w-56 h-56 rounded-full bg-[#20D9E8]/20 blur-3xl pointer-events-none" />
      <div className="absolute w-40 h-40 rounded-full bg-[#8875FF]/20 blur-2xl translate-x-6 -translate-y-4 pointer-events-none" />

      {/* Outer Orbit Ring */}
      <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center animate-float-3d">
        <div className="absolute inset-0 rounded-full border border-[#20D9E8]/30 animate-neural-orbit">
          <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#20D9E8] shadow-[0_0_12px_#20D9E8]" />
          <span className="absolute bottom-3 right-4 w-2.5 h-2.5 rounded-full bg-[#18C6B4] shadow-[0_0_10px_#18C6B4]" />
        </div>

        {/* Inner Counter Ring */}
        <div className="absolute inset-5 rounded-full border border-dashed border-[#8875FF]/40" />

        {/* Central 3D Neural Brain SVG */}
        <div className="relative z-10 w-36 h-36 rounded-full bg-gradient-to-br from-[#101F33] via-[#071426] to-[#1a2744] dark:from-[#101F33] dark:to-[#071426] border border-[#20D9E8]/40 shadow-[0_0_35px_rgba(32,217,232,0.28)] flex items-center justify-center">
          <svg viewBox="0 0 120 120" className="w-24 h-24">
            <defs>
              <linearGradient id="brainGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#20D9E8" />
                <stop offset="50%" stopColor="#18C6B4" />
                <stop offset="100%" stopColor="#8875FF" />
              </linearGradient>
            </defs>
            {/* Stylized left/right hemispheres */}
            <path
              d="M58 26 C40 24, 26 36, 26 52 C22 58, 22 70, 30 78 C32 88, 44 94, 58 92 Z"
              fill="none"
              stroke="url(#brainGrad)"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M62 26 C80 24, 94 36, 94 52 C98 58, 98 70, 90 78 C88 88, 76 94, 62 92 Z"
              fill="none"
              stroke="url(#brainGrad)"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Neural Synapses */}
            <line x1="40" y1="45" x2="56" y2="55" stroke="#20D9E8" strokeWidth="1.5" opacity="0.8" />
            <line x1="36" y1="65" x2="56" y2="55" stroke="#18C6B4" strokeWidth="1.5" opacity="0.8" />
            <line x1="80" y1="45" x2="64" y2="55" stroke="#8875FF" strokeWidth="1.5" opacity="0.8" />
            <line x1="82" y1="68" x2="64" y2="55" stroke="#20D9E8" strokeWidth="1.5" opacity="0.8" />
            <circle cx="40" cy="45" r="3" fill="#20D9E8" />
            <circle cx="36" cy="65" r="3" fill="#A4F2D0" />
            <circle cx="80" cy="45" r="3" fill="#8875FF" />
            <circle cx="82" cy="68" r="3" fill="#20D9E8" />
            <circle cx="60" cy="55" r="4" fill="#18C6B4" />
          </svg>
        </div>
      </div>
    </div>
  );
};

/**
 * Animated Heartbeat ECG Waveform (Illustrative)
 */
export const EcgWaveformStrip: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 320 48"
    className={`w-full h-10 overflow-visible ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="ecgLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#18C6B4" stopOpacity="0.2" />
        <stop offset="50%" stopColor="#20D9E8" stopOpacity="1" />
        <stop offset="100%" stopColor="#8875FF" stopOpacity="0.4" />
      </linearGradient>
    </defs>
    <path
      d="M0 26 L55 26 L68 26 L75 18 L82 32 L92 6 L102 42 L110 26 L130 26 L185 26 L198 26 L205 18 L212 32 L222 8 L232 40 L240 26 L320 26"
      fill="none"
      stroke="url(#ecgLineGrad)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="animate-ecg-trace"
    />
  </svg>
);

/**
 * Context-Aware Medical Loading Indicators
 */
export const MedicalLoader: React.FC<{
  variant?: 'heartbeat' | 'brain' | 'scan' | 'voice';
  label?: string;
}> = ({ variant = 'heartbeat', label = 'Processing...' }) => {
  return (
    <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#101F33]/80 border border-[#20D9E8]/30 text-xs text-slate-200">
      {variant === 'brain' && <Brain className="w-4 h-4 text-[#20D9E8] animate-pulse" />}
      {variant === 'scan' && <FileSearch className="w-4 h-4 text-[#8875FF] animate-pulse" />}
      {variant === 'voice' && <Mic className="w-4 h-4 text-[#18C6B4] animate-pulse" />}
      {variant === 'heartbeat' && <Activity className="w-4 h-4 text-[#20D9E8] animate-pulse" />}
      <span className="font-medium">{label}</span>
    </div>
  );
};
